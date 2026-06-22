import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationEvent, ROUTING_KEYS } from '@fintech/shared-kernel';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { InboxService } from '../inbox/inbox.service';
import { QUEUES, RabbitMqService } from '../messaging/rabbitmq.service';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { TransferSagaService } from './transfer-saga.service';

@Injectable()
export class SagaConsumerWorker implements OnModuleInit {
  constructor(
    private readonly rabbitMqService: RabbitMqService,
    private readonly inboxService: InboxService,
    private readonly unitOfWork: UnitOfWorkService,
    private readonly transferSagaService: TransferSagaService,
    private readonly configService: ConfigService,
    @InjectPinoLogger(SagaConsumerWorker.name) private readonly logger: PinoLogger,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.configService.get<boolean>('workersEnabled', true)) {
      this.logger.info('Workers disabled — saga consumer not started');
      return;
    }
    await this.rabbitMqService.consume(QUEUES.TRANSACTION, async (msg) => {
      const event = JSON.parse(msg.content.toString()) as IntegrationEvent;
      if (event.routingKey !== ROUTING_KEYS.TRANSFER_REQUESTED) {
        return;
      }

      const consumer = this.configService.get<string>('workerId', 'txn-worker-1');
      const payload = event.payload as { transferId?: string };
      const transferId = payload.transferId;
      if (!transferId) {
        this.logger.warn({ eventId: event.eventId }, 'Transfer requested event missing transferId');
        return;
      }

      const shouldProcess = await this.unitOfWork.runInTransaction(async (queryRunner) => {
        const { isDuplicate } = await this.inboxService.register(
          queryRunner,
          event.eventId,
          consumer,
          event.eventType,
          event.payload as Record<string, unknown>,
        );
        return !isDuplicate;
      });

      if (!shouldProcess) {
        this.logger.debug({ eventId: event.eventId }, 'Duplicate inbox event skipped');
        return;
      }

      await this.transferSagaService.processTransfer(transferId);
    });

    this.logger.info('Saga consumer worker subscribed to transaction.queue');
  }
}
