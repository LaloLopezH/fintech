import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { IntegrationEvent, generateId } from '@fintech/shared-kernel';
import { AuditLogEntity } from '../database/entities/audit-log.entity';
import { AuditChainHeadEntity } from '../database/entities/audit-chain-head.entity';
import { InboxEventEntity } from '../database/entities/inbox-event.entity';
import { AuditChainService } from './audit-chain.service';

@Injectable()
export class AuditService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly chainService: AuditChainService,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogs: Repository<AuditLogEntity>,
    @InjectRepository(AuditChainHeadEntity)
    private readonly chainHeads: Repository<AuditChainHeadEntity>,
    @InjectRepository(InboxEventEntity)
    private readonly inbox: Repository<InboxEventEntity>,
  ) {}

  async appendEvent(event: IntegrationEvent): Promise<void> {
    const existing = await this.inbox.findOne({ where: { eventId: event.eventId } });
    if (existing) {
      return;
    }

    const keyId = this.config.get<string>('audit.keyId', 'audit-v1');

    await this.dataSource.transaction(async (manager) => {
      await manager.save(InboxEventEntity, {
        id: generateId('ibx'),
        eventId: event.eventId,
        eventType: event.eventType,
        payload: event.payload as unknown as Record<string, unknown>,
      });

      let head = await manager.findOne(AuditChainHeadEntity, {
        where: { keyId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!head) {
        head = manager.create(AuditChainHeadEntity, {
          keyId,
          lastHash: 'GENESIS',
          lastSeq: '0',
        });
        await manager.save(head);
      }

      const chainSeq = BigInt(head.lastSeq) + 1n;
      const prevHash = head.lastHash;
      const rowHash = this.chainService.computeRowHash(prevHash, event, chainSeq);

      await manager.save(AuditLogEntity, {
        id: generateId('aud'),
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        payload: event.payload as unknown as Record<string, unknown>,
        prevHash,
        rowHash,
        chainSeq: chainSeq.toString(),
        keyId,
        correlationId: event.correlationId,
        occurredAt: new Date(event.occurredAt),
      });

      head.lastHash = rowHash;
      head.lastSeq = chainSeq.toString();
      await manager.save(head);
    });
  }

  async verifyChain(): Promise<{ valid: boolean; entriesChecked: number }> {
    const keyId = this.config.get<string>('audit.keyId', 'audit-v1');
    const logs = await this.auditLogs.find({
      where: { keyId },
      order: { chainSeq: 'ASC' },
    });

    let prevHash = 'GENESIS';
    let entriesChecked = 0;

    for (const log of logs) {
      if (log.prevHash !== prevHash) {
        return { valid: false, entriesChecked };
      }

      const valid = this.chainService.verifyRowHash(
        log.prevHash,
        log.rowHash,
        {
          eventId: log.eventId,
          eventType: log.eventType,
          aggregateType: log.aggregateType,
          aggregateId: log.aggregateId,
          payload: log.payload,
          occurredAt: log.occurredAt.toISOString(),
        },
        log.chainSeq,
      );

      if (!valid) {
        return { valid: false, entriesChecked };
      }

      prevHash = log.rowHash;
      entriesChecked += 1;
    }

    return { valid: true, entriesChecked };
  }
}
