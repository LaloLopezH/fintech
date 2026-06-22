import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import {
  Money,
  MoneyCurrencyMismatchError,
  generateId,
  ROUTING_KEYS,
  TransactionStatus,
  TransactionType,
} from '@fintech/shared-kernel';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { LedgerDomainService } from '../ledger/ledger-domain.service';
import { OutboxService } from '../outbox/outbox.service';
import { RedisLockService } from '../redis/redis-lock.service';
import { VelocityCheckService } from '../fraud/velocity-check.service';
import { WalletRegistryService } from '../wallet/wallet-registry.service';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { CurrencyMismatchException } from '../domain/exceptions/domain.exceptions';

export interface CreateTransactionInput {
  walletId: string;
  type: TransactionType;
  amount: string;
  currency: string;
  reference?: string;
  idempotencyKey: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateTransactionResult {
  transaction: Record<string, unknown>;
  replay: boolean;
  statusCode: number;
}

@Injectable()
export class CreateTransactionUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWorkService,
    private readonly idempotencyService: IdempotencyService,
    private readonly ledgerDomainService: LedgerDomainService,
    private readonly outboxService: OutboxService,
    private readonly redisLockService: RedisLockService,
    private readonly velocityCheckService: VelocityCheckService,
    private readonly walletRegistryService: WalletRegistryService,
  ) {}

  async execute(input: CreateTransactionInput): Promise<CreateTransactionResult> {
    if (input.type !== TransactionType.DEBIT && input.type !== TransactionType.CREDIT) {
      throw new BadRequestException('Only DEBIT and CREDIT types are supported');
    }

    await this.velocityCheckService.assertWithinLimit(input.walletId);

    const lockKey = `lock:wallet:${input.walletId}`;
    const lockToken = await this.redisLockService.acquireWalletLock(input.walletId);
    if (!lockToken) {
      throw new BadRequestException('Could not acquire wallet lock');
    }

    try {
      return await this.unitOfWork.runInTransaction(async (queryRunner) => {
        const { isReplay, record } = await this.idempotencyService.begin(
          queryRunner,
          input.idempotencyKey,
          'create-transaction',
          input,
        );

        if (isReplay && record.responseBody) {
          return {
            transaction: record.responseBody.transaction as Record<string, unknown>,
            replay: true,
            statusCode: record.responseStatus ?? 201,
          };
        }

        const money = Money.create(input.amount, input.currency);
        await this.walletRegistryService.assertWalletActive(queryRunner, input.walletId);

        const transactionId = generateId('txn');
        const transaction = queryRunner.manager.create(TransactionEntity, {
          id: transactionId,
          walletId: input.walletId,
          type: input.type,
          amount: money.toString(),
          currency: money.currency,
          status: TransactionStatus.PROCESSING,
          reference: input.reference ?? null,
          idempotencyKey: input.idempotencyKey,
          metadata: input.metadata ?? null,
          correlationId: input.correlationId ?? transactionId,
        });
        await queryRunner.manager.save(transaction);

        const description = input.reference ?? input.metadata?.description as string ?? `${input.type} ${transactionId}`;

        const balanceBeforeRow = await queryRunner.manager.findOne(WalletBalanceEntity, {
          where: { walletId: input.walletId, currency: money.currency },
        });
        const balanceBefore = Money.fromPersistence(
          balanceBeforeRow?.availableBalance ?? '0',
          money.currency,
        ).toString();

        if (input.type === TransactionType.DEBIT) {
          try {
            await this.ledgerDomainService.postDebit(queryRunner, {
              transactionId,
              walletId: input.walletId,
              amount: money,
              description,
            });
          } catch (error) {
            if (error instanceof MoneyCurrencyMismatchError) {
              throw new CurrencyMismatchException(error.message);
            }
            throw error;
          }
        } else {
          try {
            await this.ledgerDomainService.postCredit(queryRunner, {
              transactionId,
              walletId: input.walletId,
              amount: money,
              description,
            });
          } catch (error) {
            if (error instanceof MoneyCurrencyMismatchError) {
              throw new CurrencyMismatchException(error.message);
            }
            throw error;
          }
        }

        const balanceRow = await queryRunner.manager.findOne(WalletBalanceEntity, {
          where: { walletId: input.walletId, currency: money.currency },
        });
        const availableBalance = Money.fromPersistence(
          balanceRow?.availableBalance ?? '0',
          money.currency,
        ).toString();
        const balanceAfter = availableBalance;

        transaction.status = TransactionStatus.COMPLETED;
        transaction.completedAt = new Date();
        await queryRunner.manager.save(transaction);

        const routingKey = input.type === TransactionType.DEBIT
          ? ROUTING_KEYS.WALLET_DEBITED
          : ROUTING_KEYS.WALLET_CREDITED;

        await this.outboxService.save(queryRunner, {
          aggregateType: 'Transaction',
          aggregateId: transactionId,
          eventType: routingKey,
          routingKey,
          correlationId: transaction.correlationId ?? transactionId,
          payload: {
            transactionId,
            walletId: input.walletId,
            type: input.type,
            amount: money.toString(),
            currency: money.currency,
            status: TransactionStatus.COMPLETED,
            balanceBefore,
            balanceAfter,
          },
        });

        await this.outboxService.save(queryRunner, {
          aggregateType: 'Transaction',
          aggregateId: transactionId,
          eventType: ROUTING_KEYS.TRANSACTION_COMPLETED,
          routingKey: ROUTING_KEYS.TRANSACTION_COMPLETED,
          correlationId: transaction.correlationId ?? transactionId,
          payload: {
            transactionId,
            walletId: input.walletId,
            type: input.type,
            amount: money.toString(),
            currency: money.currency,
          },
        });

        const responseBody = {
          transaction: this.toResponse(transaction, availableBalance),
        };
        await this.idempotencyService.complete(queryRunner, record.id, 201, responseBody);

        return { transaction: responseBody.transaction, replay: false, statusCode: 201 };
      });
    } finally {
      await this.redisLockService.releaseLock(lockKey, lockToken);
    }
  }

  private toResponse(transaction: TransactionEntity, availableBalance?: string): Record<string, unknown> {
    return {
      id: transaction.id,
      walletId: transaction.walletId,
      type: transaction.type,
      amount: transaction.amount,
      currency: transaction.currency,
      status: transaction.status,
      reference: transaction.reference,
      correlationId: transaction.correlationId,
      createdAt: transaction.createdAt,
      completedAt: transaction.completedAt,
      availableBalance,
    };
  }
}
