import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import {
  buildRequestFingerprint,
  generateId,
  IdempotencyStatus,
} from '@fintech/shared-kernel';
import { IdempotencyRecordEntity } from '../database/entities/idempotency-record.entity';
import { IdempotencyConflictException } from '../domain/exceptions/domain.exceptions';

export interface IdempotencyBeginResult {
  isReplay: boolean;
  record: IdempotencyRecordEntity;
}

@Injectable()
export class IdempotencyService {
  async begin(
    queryRunner: QueryRunner,
    idempotencyKey: string,
    scope: string,
    payload: unknown,
  ): Promise<IdempotencyBeginResult> {
    const requestHash = buildRequestFingerprint(payload);
    const existing = await queryRunner.manager.findOne(IdempotencyRecordEntity, {
      where: { idempotencyKey, scope },
      lock: { mode: 'pessimistic_write' },
    });

    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new IdempotencyConflictException(
          'Idempotency key reused with different request payload',
        );
      }
      if (existing.status === IdempotencyStatus.COMPLETED) {
        return { isReplay: true, record: existing };
      }
      if (existing.status === IdempotencyStatus.IN_PROGRESS) {
        throw new IdempotencyConflictException(
          'Request with this idempotency key is already in progress',
        );
      }
    }

    if (existing) {
      await queryRunner.manager.update(IdempotencyRecordEntity, existing.id, {
        status: IdempotencyStatus.IN_PROGRESS,
        responseBody: null,
        responseStatus: null,
      });
      existing.status = IdempotencyStatus.IN_PROGRESS;
      return { isReplay: false, record: existing };
    }

    const record = queryRunner.manager.create(IdempotencyRecordEntity, {
      id: generateId('idem'),
      idempotencyKey,
      scope,
      requestHash,
      status: IdempotencyStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    const saved = await queryRunner.manager.save(record);
    return { isReplay: false, record: saved };
  }

  async complete(
    queryRunner: QueryRunner,
    recordId: string,
    responseStatus: number,
    responseBody: Record<string, unknown>,
  ): Promise<void> {
    const record = await queryRunner.manager.findOneByOrFail(IdempotencyRecordEntity, { id: recordId });
    record.status = IdempotencyStatus.COMPLETED;
    record.responseStatus = responseStatus;
    record.responseBody = responseBody;
    await queryRunner.manager.save(record);
  }

  async fail(queryRunner: QueryRunner, recordId: string): Promise<void> {
    await queryRunner.manager.update(IdempotencyRecordEntity, recordId, {
      status: IdempotencyStatus.FAILED,
    });
  }
}
