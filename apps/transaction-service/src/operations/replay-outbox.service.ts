import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { OutboxStatus } from '@fintech/shared-kernel';
import { OutboxEventEntity } from '../database/entities/outbox-event.entity';
import { OutboxService } from '../outbox/outbox.service';
import { RabbitMqService } from '../messaging/rabbitmq.service';

export interface ReplayOutboxFilter {
  eventType?: string;
  eventIds?: string[];
  fromDate?: string;
  limit?: number;
}

@Injectable()
export class ReplayOutboxService {
  constructor(
    @InjectRepository(OutboxEventEntity)
    private readonly outboxRepository: Repository<OutboxEventEntity>,
    private readonly outboxService: OutboxService,
    private readonly rabbitMqService: RabbitMqService,
  ) {}

  async replay(filter?: ReplayOutboxFilter): Promise<{ replayed: number; eventIds: string[] }> {
    const limit = Math.min(filter?.limit ?? 100, 500);
    const qb = this.outboxRepository
      .createQueryBuilder('e')
      .where('e.status IN (:...statuses)', { statuses: [OutboxStatus.SENT, OutboxStatus.FAILED] })
      .orderBy('e.createdAt', 'ASC')
      .take(limit);

    if (filter?.eventType) {
      qb.andWhere('e.eventType = :eventType', { eventType: filter.eventType });
    }
    if (filter?.eventIds?.length) {
      qb.andWhere('e.id IN (:...ids)', { ids: filter.eventIds });
    }
    if (filter?.fromDate) {
      qb.andWhere('e.createdAt >= :fromDate', { fromDate: filter.fromDate });
    }

    const events = await qb.getMany();
    const eventIds: string[] = [];

    for (const event of events) {
      const integrationEvent = this.outboxService.buildIntegrationEvent(event);
      await this.rabbitMqService.publishEvent(integrationEvent);
      eventIds.push(event.id);
    }

    return { replayed: events.length, eventIds };
  }

  async getByIds(ids: string[]): Promise<OutboxEventEntity[]> {
    if (!ids.length) {
      return [];
    }
    return this.outboxRepository.find({ where: { id: In(ids) } });
  }
}
