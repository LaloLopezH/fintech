import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import {
  generateId,
  Money,
  ROUTING_KEYS,
  TransactionStatus,
  TransactionType,
} from '@fintech/shared-kernel';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { LedgerDomainService } from '../ledger/ledger-domain.service';
import { OutboxService } from '../outbox/outbox.service';
import { RedisLockService } from '../redis/redis-lock.service';
import { WalletRegistryService } from '../wallet/wallet-registry.service';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { TransactionReversalEntity } from '../database/entities/transaction-reversal.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import {
  TransactionAlreadyReversedException,
  TransactionNotFoundException,
} from '../domain/exceptions/domain.exceptions';

export interface ReverseTransactionInput {
  transactionId: string;
  reason?: string;
  idempotencyKey: string;
  correlationId?: string;
}

export interface ReverseTransactionResult {
  reversal: Record<string, unknown>;
  reversalTransaction: Record<string, unknown>;
  replay: boolean;
  statusCode: number;
}

@Injectable()
export class ReverseTransactionUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWorkService,
    private readonly idempotencyService: IdempotencyService,
    private readonly ledgerDomainService: LedgerDomainService,
    private readonly outboxService: OutboxService,
    private readonly redisLockService: RedisLockService,
    private readonly walletRegistryService: WalletRegistryService,
  ) {}

  async execute(input: ReverseTransactionInput): Promise<ReverseTransactionResult> {
    const lockKey = `lock:transfer:reversal:${input.transactionId}`;
    const lockToken = await this.redisLockService.acquireLock(lockKey);
    if (!lockToken) {
      throw new BadRequestException('Could not acquire reversal lock');
    }

    try {
      return await this.unitOfWork.runInTransaction(async (queryRunner) => {
        const { isReplay, record } = await this.idempotencyService.begin(
          queryRunner,
          input.idempotencyKey,
          'reverse-transaction',
          input,
        );

        if (isReplay && record.responseBody) {
          return {
            reversal: record.responseBody.reversal as Record<string, unknown>,
            reversalTransaction: record.responseBody.reversalTransaction as Record<string, unknown>,
            replay: true,
            statusCode: record.responseStatus ?? 201,
          };
        }

        const original = await queryRunner.manager.findOne(TransactionEntity, {
          where: { id: input.transactionId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!original) {
          throw new TransactionNotFoundException(input.transactionId);
        }

        if (original.status === TransactionStatus.REVERSED) {
          throw new TransactionAlreadyReversedException(input.transactionId);
        }

        if (original.status !== TransactionStatus.COMPLETED) {
          throw new BadRequestException('Only completed transactions can be reversed');
        }

        const existingReversal = await queryRunner.manager.findOne(TransactionReversalEntity, {
          where: { originalTransactionId: input.transactionId },
        });
        if (existingReversal) {
          throw new TransactionAlreadyReversedException(input.transactionId);
        }

        await this.walletRegistryService.assertWalletActive(queryRunner, original.walletId);

        const money = Money.fromPersistence(original.amount, original.currency);
        const reversalTxnId = generateId('txn');
        const reversalType = this.ledgerDomainService.resolveReversalType(original.type);

        const reversalTransaction = queryRunner.manager.create(TransactionEntity, {
          id: reversalTxnId,
          walletId: original.walletId,
          type: reversalType,
          amount: money.toString(),
          currency: money.currency,
          status: TransactionStatus.PROCESSING,
          reference: `Reversal of ${original.id}`,
          idempotencyKey: `${input.idempotencyKey}:reversal-txn`,
          correlationId: input.correlationId ?? original.correlationId,
          metadata: { originalTransactionId: original.id, reason: input.reason ?? null },
        });
        await queryRunner.manager.save(reversalTransaction);

        const balanceBeforeRow = await queryRunner.manager.findOne(WalletBalanceEntity, {
          where: { walletId: original.walletId, currency: money.currency },
        });
        const balanceBefore = Money.fromPersistence(
          balanceBeforeRow?.availableBalance ?? '0',
          money.currency,
        ).toString();

        const description = `Reversal of ${original.id}`;
        if (original.type === TransactionType.DEBIT) {
          await this.ledgerDomainService.reverseDebit(queryRunner, {
            transactionId: reversalTxnId,
            walletId: original.walletId,
            amount: money,
            description,
          });
        } else {
          await this.ledgerDomainService.reverseCredit(queryRunner, {
            transactionId: reversalTxnId,
            walletId: original.walletId,
            amount: money,
            description,
          });
        }

        const balanceAfterRow = await queryRunner.manager.findOne(WalletBalanceEntity, {
          where: { walletId: original.walletId, currency: money.currency },
        });
        const balanceAfter = Money.fromPersistence(
          balanceAfterRow?.availableBalance ?? '0',
          money.currency,
        ).toString();

        const walletRoutingKey = reversalType === TransactionType.DEBIT
          ? ROUTING_KEYS.WALLET_DEBITED
          : ROUTING_KEYS.WALLET_CREDITED;

        await this.outboxService.save(queryRunner, {
          aggregateType: 'Transaction',
          aggregateId: reversalTxnId,
          eventType: walletRoutingKey,
          routingKey: walletRoutingKey,
          correlationId: input.correlationId ?? original.correlationId ?? reversalTxnId,
          payload: {
            transactionId: reversalTxnId,
            walletId: original.walletId,
            type: reversalType,
            amount: money.toString(),
            currency: money.currency,
            status: TransactionStatus.COMPLETED,
            balanceBefore,
            balanceAfter,
          },
        });

        reversalTransaction.status = TransactionStatus.COMPLETED;
        reversalTransaction.completedAt = new Date();
        await queryRunner.manager.save(reversalTransaction);

        original.status = TransactionStatus.REVERSED;
        await queryRunner.manager.save(original);

        const reversal = queryRunner.manager.create(TransactionReversalEntity, {
          id: generateId('rev'),
          originalTransactionId: original.id,
          reversalTransactionId: reversalTxnId,
          reason: input.reason ?? null,
          idempotencyKey: input.idempotencyKey,
        });
        await queryRunner.manager.save(reversal);

        await this.outboxService.save(queryRunner, {
          aggregateType: 'Transaction',
          aggregateId: original.id,
          eventType: ROUTING_KEYS.TRANSACTION_REVERSED,
          routingKey: ROUTING_KEYS.TRANSACTION_REVERSED,
          correlationId: input.correlationId ?? original.correlationId ?? original.id,
          payload: {
            originalTransactionId: original.id,
            reversalTransactionId: reversalTxnId,
            walletId: original.walletId,
            amount: money.toString(),
            currency: money.currency,
            reason: input.reason ?? null,
          },
        });

        const responseBody = {
          reversal: this.toReversalResponse(reversal),
          reversalTransaction: this.toTransactionResponse(reversalTransaction),
        };
        await this.idempotencyService.complete(queryRunner, record.id, 201, responseBody);

        return {
          reversal: responseBody.reversal,
          reversalTransaction: responseBody.reversalTransaction,
          replay: false,
          statusCode: 201,
        };
      });
    } finally {
      await this.redisLockService.releaseLock(lockKey, lockToken);
    }
  }

  private toReversalResponse(reversal: TransactionReversalEntity): Record<string, unknown> {
    return {
      id: reversal.id,
      originalTransactionId: reversal.originalTransactionId,
      reversalTransactionId: reversal.reversalTransactionId,
      reason: reversal.reason,
      createdAt: reversal.createdAt,
    };
  }

  private toTransactionResponse(transaction: TransactionEntity): Record<string, unknown> {
    return {
      id: transaction.id,
      walletId: transaction.walletId,
      type: transaction.type,
      amount: transaction.amount,
      currency: transaction.currency,
      status: transaction.status,
      completedAt: transaction.completedAt,
    };
  }
}
