import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import {
  createIntegrationEvent,
  generateId,
  IntegrationEvent,
  OutboxStatus,
} from '@fintech/shared-kernel';
import { OutboxEventEntity } from '../database/entities/outbox-event.entity';

export interface OutboxEventInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  routingKey: string;
  payload: Record<string, unknown>;
  correlationId?: string;
}

@Injectable()
export class OutboxService {
  async save(
    queryRunner: QueryRunner,
    input: OutboxEventInput,
  ): Promise<OutboxEventEntity> {
    const eventId = generateId('evt');
    const integrationEvent = createIntegrationEvent({
      eventId,
      eventType: input.eventType,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      correlationId: input.correlationId ?? input.aggregateId,
      producer: 'transaction-service',
      routingKey: input.routingKey,
      payload: input.payload,
    });

    const entity = queryRunner.manager.create(OutboxEventEntity, {
      id: eventId,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      eventType: input.eventType,
      routingKey: input.routingKey,
      payload: integrationEvent as unknown as Record<string, unknown>,
      status: OutboxStatus.PENDING,
      retryCount: 0,
    });

    return queryRunner.manager.save(entity);
  }

  buildIntegrationEvent(entity: OutboxEventEntity): IntegrationEvent {
    return entity.payload as unknown as IntegrationEvent;
  }
}
