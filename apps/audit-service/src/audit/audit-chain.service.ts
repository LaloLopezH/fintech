import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { IntegrationEvent } from '@fintech/shared-kernel';

@Injectable()
export class AuditChainService {
  constructor(private readonly config: ConfigService) {}

  computeRowHash(prevHash: string, event: IntegrationEvent, chainSeq: bigint): string {
    const secret = this.config.get<string>('audit.hmacSecret')!;
    const canonical = JSON.stringify({
      prevHash,
      chainSeq: chainSeq.toString(),
      eventId: event.eventId,
      eventType: event.eventType,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      payload: event.payload,
      occurredAt: event.occurredAt,
    });

    return createHmac('sha256', secret).update(canonical).digest('hex');
  }

  verifyRowHash(
    prevHash: string,
    rowHash: string,
    event: {
      eventId: string;
      eventType: string;
      aggregateType: string;
      aggregateId: string;
      payload: Record<string, unknown>;
      occurredAt?: string;
    },
    chainSeq: string,
  ): boolean {
    const secret = this.config.get<string>('audit.hmacSecret')!;
    const canonical = JSON.stringify({
      prevHash,
      chainSeq,
      eventId: event.eventId,
      eventType: event.eventType,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      payload: event.payload,
      occurredAt: event.occurredAt,
    });

    const expected = createHmac('sha256', secret).update(canonical).digest('hex');
    return expected === rowHash;
  }
}
