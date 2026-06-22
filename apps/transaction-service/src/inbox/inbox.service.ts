import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryRunner, Repository } from 'typeorm';
import { generateId } from '@fintech/shared-kernel';
import { InboxEventEntity } from '../database/entities/inbox-event.entity';

@Injectable()
export class InboxService {
  constructor(
    @InjectRepository(InboxEventEntity)
    private readonly inboxRepository: Repository<InboxEventEntity>,
  ) {}

  async register(
    queryRunner: QueryRunner,
    eventId: string,
    consumer: string,
    eventType: string,
    payload: Record<string, unknown>,
  ): Promise<{ isDuplicate: boolean; record: InboxEventEntity }> {
    const existing = await queryRunner.manager.findOne(InboxEventEntity, {
      where: { eventId, consumer },
    });

    if (existing) {
      return { isDuplicate: true, record: existing };
    }

    const record = queryRunner.manager.create(InboxEventEntity, {
      id: generateId('inb'),
      eventId,
      consumer,
      eventType,
      payload,
    });
    const saved = await queryRunner.manager.save(record);
    return { isDuplicate: false, record: saved };
  }

  async markProcessed(queryRunner: QueryRunner, recordId: string): Promise<void> {
    await queryRunner.manager.update(InboxEventEntity, recordId, {
      processedAt: new Date(),
    });
  }
}
