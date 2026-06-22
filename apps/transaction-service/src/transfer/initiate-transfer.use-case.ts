import { BadRequestException, Injectable } from '@nestjs/common';
import {
  generateId,
  Money,
  MoneyCurrencyMismatchError,
  ROUTING_KEYS,
  SagaState,
  TransferStatus,
} from '@fintech/shared-kernel';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { OutboxService } from '../outbox/outbox.service';
import { WalletRegistryService } from '../wallet/wallet-registry.service';
import { TransferEntity } from '../database/entities/transfer.entity';
import { CurrencyMismatchException } from '../domain/exceptions/domain.exceptions';

export interface InitiateTransferInput {
  sourceWalletId: string;
  targetWalletId: string;
  amount: string;
  currency: string;
  reference?: string;
  idempotencyKey: string;
  correlationId?: string;
}

export interface InitiateTransferResult {
  transfer: Record<string, unknown>;
  replay: boolean;
  statusCode: number;
}

@Injectable()
export class InitiateTransferUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWorkService,
    private readonly idempotencyService: IdempotencyService,
    private readonly outboxService: OutboxService,
    private readonly walletRegistryService: WalletRegistryService,
  ) {}

  async execute(input: InitiateTransferInput): Promise<InitiateTransferResult> {
    if (input.sourceWalletId === input.targetWalletId) {
      throw new BadRequestException('Source and target wallets must differ');
    }

    let money: ReturnType<typeof Money.create>;
    try {
      money = Money.create(input.amount, input.currency);
    } catch (error) {
      if (error instanceof MoneyCurrencyMismatchError) {
        throw new CurrencyMismatchException(error.message);
      }
      throw error;
    }

    return this.unitOfWork.runInTransaction(async (queryRunner) => {
      const { isReplay, record } = await this.idempotencyService.begin(
        queryRunner,
        input.idempotencyKey,
        'initiate-transfer',
        input,
      );

      if (isReplay && record.responseBody) {
        return {
          transfer: record.responseBody.transfer as Record<string, unknown>,
          replay: true,
          statusCode: record.responseStatus ?? 202,
        };
      }

      await this.walletRegistryService.assertWalletsActive(queryRunner, [
        input.sourceWalletId,
        input.targetWalletId,
      ]);
      await this.walletRegistryService.assertWalletCurrency(
        queryRunner,
        input.sourceWalletId,
        money.currency,
      );
      await this.walletRegistryService.assertWalletCurrency(
        queryRunner,
        input.targetWalletId,
        money.currency,
      );

      const transferId = generateId('trf');
      const transfer = queryRunner.manager.create(TransferEntity, {
        id: transferId,
        sourceWalletId: input.sourceWalletId,
        targetWalletId: input.targetWalletId,
        amount: money.toString(),
        currency: money.currency,
        status: TransferStatus.PENDING,
        sagaState: SagaState.REQUESTED,
        idempotencyKey: input.idempotencyKey,
        reference: input.reference ?? null,
        correlationId: input.correlationId ?? transferId,
      });
      await queryRunner.manager.save(transfer);

      await this.outboxService.save(queryRunner, {
        aggregateType: 'Transfer',
        aggregateId: transferId,
        eventType: ROUTING_KEYS.TRANSFER_REQUESTED,
        routingKey: ROUTING_KEYS.TRANSFER_REQUESTED,
        correlationId: transfer.correlationId ?? transferId,
        payload: {
          transferId,
          sourceWalletId: input.sourceWalletId,
          targetWalletId: input.targetWalletId,
          amount: money.toString(),
          currency: money.currency,
          sagaState: SagaState.REQUESTED,
        },
      });

      const responseBody = { transfer: this.toResponse(transfer) };
      await this.idempotencyService.complete(queryRunner, record.id, 202, responseBody);

      return { transfer: responseBody.transfer, replay: false, statusCode: 202 };
    });
  }

  private toResponse(transfer: TransferEntity): Record<string, unknown> {
    return {
      id: transfer.id,
      sourceWalletId: transfer.sourceWalletId,
      targetWalletId: transfer.targetWalletId,
      amount: transfer.amount,
      currency: transfer.currency,
      status: transfer.status,
      sagaState: transfer.sagaState,
      correlationId: transfer.correlationId,
      createdAt: transfer.createdAt,
    };
  }
}
