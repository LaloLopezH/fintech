import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  generateId,
  Money,
  ROUTING_KEYS,
  SagaState,
  TransactionStatus,
  TransactionType,
  TransferStatus,
} from '@fintech/shared-kernel';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { LedgerDomainService } from '../ledger/ledger-domain.service';
import { OutboxService } from '../outbox/outbox.service';
import { RedisLockService } from '../redis/redis-lock.service';
import { WalletRegistryService } from '../wallet/wallet-registry.service';
import { TransferEntity } from '../database/entities/transfer.entity';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';

@Injectable()
export class TransferSagaService {
  constructor(
    @InjectRepository(TransferEntity)
    private readonly transferRepository: Repository<TransferEntity>,
    private readonly unitOfWork: UnitOfWorkService,
    private readonly ledgerDomainService: LedgerDomainService,
    private readonly outboxService: OutboxService,
    private readonly redisLockService: RedisLockService,
    private readonly walletRegistryService: WalletRegistryService,
    @InjectPinoLogger(TransferSagaService.name) private readonly logger: PinoLogger,
  ) {}

  async processTransfer(transferId: string): Promise<void> {
    const lockToken = await this.redisLockService.acquireTransferLock(transferId);
    if (!lockToken) {
      this.logger.warn({ transferId }, 'Could not acquire transfer lock');
      return;
    }

    const lockKey = `lock:transfer:${transferId}`;
    try {
      await this.unitOfWork.runInTransaction(async (queryRunner) => {
        const transfer = await queryRunner.manager.findOne(TransferEntity, {
          where: { id: transferId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!transfer) {
          this.logger.warn({ transferId }, 'Transfer not found for saga');
          return;
        }

        if (transfer.status === TransferStatus.COMPLETED || transfer.status === TransferStatus.FAILED) {
          return;
        }

        const money = Money.fromPersistence(transfer.amount, transfer.currency);

        await this.walletRegistryService.assertWalletsActive(queryRunner, [
          transfer.sourceWalletId,
          transfer.targetWalletId,
        ]);

        try {
          if (transfer.sagaState === SagaState.REQUESTED || transfer.sagaState === SagaState.RESERVING) {
            transfer.sagaState = SagaState.RESERVING;
            transfer.status = TransferStatus.PROCESSING;
            await queryRunner.manager.save(transfer);

            const debitTxnId = transfer.debitTransactionId ?? generateId('txn');
            const sourceBalanceBefore = await this.readBalance(
              queryRunner,
              transfer.sourceWalletId,
              money.currency,
            );
            if (!transfer.debitTransactionId) {
              const debitTxn = queryRunner.manager.create(TransactionEntity, {
                id: debitTxnId,
                walletId: transfer.sourceWalletId,
                type: TransactionType.DEBIT,
                amount: money.toString(),
                currency: money.currency,
                status: TransactionStatus.PROCESSING,
                reference: `Transfer reserve ${transfer.id}`,
                idempotencyKey: `${transfer.id}:debit`,
                correlationId: transfer.correlationId,
              });
              await queryRunner.manager.save(debitTxn);
              transfer.debitTransactionId = debitTxnId;
            }

            await this.ledgerDomainService.postDebit(queryRunner, {
              transactionId: debitTxnId,
              walletId: transfer.sourceWalletId,
              amount: money,
              description: `Transfer reserve ${transfer.id}`,
            });

            await queryRunner.manager.update(TransactionEntity, debitTxnId, {
              status: TransactionStatus.COMPLETED,
              completedAt: new Date(),
            });

            const sourceBalanceAfter = await this.readBalance(
              queryRunner,
              transfer.sourceWalletId,
              money.currency,
            );
            await this.emitWalletEvent(queryRunner, {
              transactionId: debitTxnId,
              walletId: transfer.sourceWalletId,
              type: TransactionType.DEBIT,
              amount: money,
              balanceBefore: sourceBalanceBefore,
              balanceAfter: sourceBalanceAfter,
              correlationId: transfer.correlationId ?? transfer.id,
            });

            transfer.sagaState = SagaState.DEBIT_COMPLETED;
            transfer.status = TransferStatus.DEBIT_COMPLETED;
            await queryRunner.manager.save(transfer);
          }

          if (
            transfer.sagaState === SagaState.DEBIT_COMPLETED
            || transfer.sagaState === SagaState.CREDITING
          ) {
            transfer.sagaState = SagaState.CREDITING;
            transfer.status = TransferStatus.CREDITING;
            await queryRunner.manager.save(transfer);

            const creditTxnId = transfer.creditTransactionId ?? generateId('txn');
            const targetBalanceBefore = await this.readBalance(
              queryRunner,
              transfer.targetWalletId,
              money.currency,
            );
            if (!transfer.creditTransactionId) {
              const creditTxn = queryRunner.manager.create(TransactionEntity, {
                id: creditTxnId,
                walletId: transfer.targetWalletId,
                type: TransactionType.CREDIT,
                amount: money.toString(),
                currency: money.currency,
                status: TransactionStatus.PROCESSING,
                reference: `Transfer credit ${transfer.id}`,
                idempotencyKey: `${transfer.id}:credit`,
                correlationId: transfer.correlationId,
              });
              await queryRunner.manager.save(creditTxn);
              transfer.creditTransactionId = creditTxnId;
            }

            await this.ledgerDomainService.postCredit(queryRunner, {
              transactionId: creditTxnId,
              walletId: transfer.targetWalletId,
              amount: money,
              description: `Transfer credit ${transfer.id}`,
            });

            await queryRunner.manager.update(TransactionEntity, creditTxnId, {
              status: TransactionStatus.COMPLETED,
              completedAt: new Date(),
            });

            const targetBalanceAfter = await this.readBalance(
              queryRunner,
              transfer.targetWalletId,
              money.currency,
            );
            await this.emitWalletEvent(queryRunner, {
              transactionId: creditTxnId,
              walletId: transfer.targetWalletId,
              type: TransactionType.CREDIT,
              amount: money,
              balanceBefore: targetBalanceBefore,
              balanceAfter: targetBalanceAfter,
              correlationId: transfer.correlationId ?? transfer.id,
            });

            transfer.sagaState = SagaState.COMPLETED;
            transfer.status = TransferStatus.COMPLETED;
            transfer.completedAt = new Date();
            await queryRunner.manager.save(transfer);

            await this.outboxService.save(queryRunner, {
              aggregateType: 'Transfer',
              aggregateId: transfer.id,
              eventType: ROUTING_KEYS.TRANSFER_COMPLETED,
              routingKey: ROUTING_KEYS.TRANSFER_COMPLETED,
              correlationId: transfer.correlationId ?? transfer.id,
              payload: {
                transferId: transfer.id,
                sourceWalletId: transfer.sourceWalletId,
                targetWalletId: transfer.targetWalletId,
                amount: money.toString(),
                currency: money.currency,
                debitTransactionId: transfer.debitTransactionId,
                creditTransactionId: transfer.creditTransactionId,
              },
            });
          }
        } catch (error) {
          await this.compensate(queryRunner, transfer, money, error);
        }
      });
    } finally {
      await this.redisLockService.releaseLock(lockKey, lockToken);
    }
  }

  private async compensate(
    queryRunner: import('typeorm').QueryRunner,
    transfer: TransferEntity,
    money: Money,
    error: unknown,
  ): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error({ transferId: transfer.id, error: message }, 'Transfer saga failed, compensating');

    transfer.sagaState = SagaState.COMPENSATING;
    transfer.status = TransferStatus.COMPENSATING;
    transfer.failureReason = message;
    await queryRunner.manager.save(transfer);

    if (transfer.debitTransactionId) {
      try {
        const reversalTxnId = generateId('txn');
        const reversalTxn = queryRunner.manager.create(TransactionEntity, {
          id: reversalTxnId,
          walletId: transfer.sourceWalletId,
          type: TransactionType.CREDIT,
          amount: money.toString(),
          currency: money.currency,
          status: TransactionStatus.PROCESSING,
          reference: `Compensate transfer ${transfer.id}`,
          idempotencyKey: `${transfer.id}:compensate`,
          correlationId: transfer.correlationId,
        });
        await queryRunner.manager.save(reversalTxn);

        await this.ledgerDomainService.reverseDebit(queryRunner, {
          transactionId: reversalTxnId,
          walletId: transfer.sourceWalletId,
          amount: money,
          description: `Compensate transfer ${transfer.id}`,
        });

        await queryRunner.manager.update(TransactionEntity, reversalTxnId, {
          status: TransactionStatus.COMPLETED,
          completedAt: new Date(),
        });
      } catch (compensateError) {
        this.logger.error({ transferId: transfer.id, compensateError }, 'Compensation failed');
      }
    }

    transfer.sagaState = SagaState.FAILED;
    transfer.status = TransferStatus.FAILED;
    await queryRunner.manager.save(transfer);

    await this.outboxService.save(queryRunner, {
      aggregateType: 'Transfer',
      aggregateId: transfer.id,
      eventType: ROUTING_KEYS.TRANSFER_FAILED,
      routingKey: ROUTING_KEYS.TRANSFER_FAILED,
      correlationId: transfer.correlationId ?? transfer.id,
      payload: {
        transferId: transfer.id,
        reason: message,
      },
    });
  }

  private async readBalance(
    queryRunner: import('typeorm').QueryRunner,
    walletId: string,
    currency: string,
  ): Promise<string> {
    const row = await queryRunner.manager.findOne(WalletBalanceEntity, {
      where: { walletId, currency },
    });
    return Money.fromPersistence(row?.availableBalance ?? '0', currency).toString();
  }

  private async emitWalletEvent(
    queryRunner: import('typeorm').QueryRunner,
    params: {
      transactionId: string;
      walletId: string;
      type: TransactionType;
      amount: Money;
      balanceBefore: string;
      balanceAfter: string;
      correlationId: string;
    },
  ): Promise<void> {
    const routingKey =
      params.type === TransactionType.DEBIT
        ? ROUTING_KEYS.WALLET_DEBITED
        : ROUTING_KEYS.WALLET_CREDITED;

    await this.outboxService.save(queryRunner, {
      aggregateType: 'Transaction',
      aggregateId: params.transactionId,
      eventType: routingKey,
      routingKey,
      correlationId: params.correlationId,
      payload: {
        transactionId: params.transactionId,
        walletId: params.walletId,
        type: params.type,
        amount: params.amount.toString(),
        currency: params.amount.currency,
        status: TransactionStatus.COMPLETED,
        balanceBefore: params.balanceBefore,
        balanceAfter: params.balanceAfter,
      },
    });
  }
}
