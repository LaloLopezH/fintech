import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutboxStatus } from '@fintech/shared-kernel';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { OutboxEventEntity } from '../database/entities/outbox-event.entity';
import { RabbitMqService } from '../messaging/rabbitmq.service';
import { OutboxService } from './outbox.service';
import { RetryService } from '../retry/retry.service';

@Injectable()
export class OutboxPublisherWorker implements OnModuleInit, OnModuleDestroy {
  private running = false;
  private intervalHandle: NodeJS.Timeout | null = null;
  private readonly pollIntervalMs = 1000;

  constructor(
    @InjectRepository(OutboxEventEntity)
    private readonly outboxRepository: Repository<OutboxEventEntity>,
    private readonly outboxService: OutboxService,
    private readonly rabbitMqService: RabbitMqService,
    private readonly retryService: RetryService,
    @InjectPinoLogger(OutboxPublisherWorker.name) private readonly logger: PinoLogger,
  ) {}

  onModuleInit(): void {
    if (process.env.ENABLE_OUTBOX_PUBLISHER !== 'true') {
      return;
    }
    this.start();
  }

  onModuleDestroy(): void {
    this.stop();
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.intervalHandle = setInterval(() => {
      void this.poll().catch((error) => {
        this.logger.error({ error }, 'Outbox poll failed');
      });
    }, this.pollIntervalMs);
    this.logger.info('Outbox publisher worker started');
  }

  stop(): void {
    this.running = false;
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async poll(): Promise<void> {
    if (!this.running) {
      return;
    }

    const queryRunner = this.outboxRepository.manager.connection.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const events = await queryRunner.manager
        .createQueryBuilder(OutboxEventEntity, 'e')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .where('e.status = :status', { status: OutboxStatus.PENDING })
        .andWhere('(e.nextRetryAt IS NULL OR e.nextRetryAt <= :now)', { now: new Date() })
        .orderBy('e.createdAt', 'ASC')
        .limit(10)
        .getMany();

      for (const event of events) {
        try {
          const integrationEvent = this.outboxService.buildIntegrationEvent(event);
          await this.rabbitMqService.publishEvent(integrationEvent);
          await queryRunner.manager.update(OutboxEventEntity, event.id, {
            status: OutboxStatus.SENT,
            sentAt: new Date(),
            lastError: null,
          });
        } catch (error) {
          const retryCount = event.retryCount + 1;
          const maxAttempts = this.retryService.getMaxAttempts();
          const message = error instanceof Error ? error.message : String(error);

          if (retryCount >= maxAttempts) {
            await queryRunner.manager.update(OutboxEventEntity, event.id, {
              status: OutboxStatus.FAILED,
              retryCount,
              lastError: message,
            });
          } else {
            const backoffMs = this.retryService.getBackoffMs(retryCount);
            await queryRunner.manager.update(OutboxEventEntity, event.id, {
              retryCount,
              nextRetryAt: new Date(Date.now() + backoffMs),
              lastError: message,
            });
          }
        }
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
