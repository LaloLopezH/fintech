import { DataSource, QueryRunner } from 'typeorm';
import { buildRequestFingerprint, IdempotencyStatus } from '@fintech/shared-kernel';
import { IdempotencyService } from '../../src/idempotency/idempotency.service';
import { IdempotencyRecordEntity } from '../../src/database/entities/idempotency-record.entity';
import { IdempotencyConflictException } from '../../src/domain/exceptions/domain.exceptions';

describe('IdempotencyService', () => {
  let service: IdempotencyService;
  let queryRunner: jest.Mocked<QueryRunner>;
  let manager: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    findOneByOrFail: jest.Mock;
  };

  beforeEach(() => {
    service = new IdempotencyService();
    manager = {
      findOne: jest.fn(),
      create: jest.fn((_, data) => data),
      save: jest.fn(async (entity) => entity),
      update: jest.fn(),
      findOneByOrFail: jest.fn(),
    };
    queryRunner = { manager } as unknown as jest.Mocked<QueryRunner>;
  });

  it('replays completed request with same body', async () => {
    const payload = { walletId: 'wal_001', amount: '10.00' };
    const stored = {
      id: 'idem_1',
      idempotencyKey: 'key-1',
      scope: 'create-transaction',
      requestHash: buildRequestFingerprint(payload),
      status: IdempotencyStatus.COMPLETED,
      responseBody: { transaction: { id: 'txn_1' } },
      responseStatus: 201,
    } as unknown as IdempotencyRecordEntity;

    manager.findOne.mockResolvedValue(stored);

    const result = await service.begin(queryRunner, 'key-1', 'create-transaction', payload);

    expect(result.isReplay).toBe(true);
    expect(result.record.responseBody).toEqual(stored.responseBody);
  });

  it('throws 409 when same key has different body', async () => {
    manager.findOne.mockResolvedValue({
      id: 'idem_1',
      requestHash: 'hash-a',
      status: IdempotencyStatus.COMPLETED,
    } as IdempotencyRecordEntity);

    await expect(
      service.begin(queryRunner, 'key-1', 'create-transaction', { amount: '99.00' }),
    ).rejects.toBeInstanceOf(IdempotencyConflictException);
  });

  it('throws 409 when request is IN_PROGRESS', async () => {
    const payload = { amount: '10.00' };
    const hash = buildRequestFingerprint(payload);
    manager.findOne.mockResolvedValue({
      id: 'idem_1',
      requestHash: hash,
      status: IdempotencyStatus.IN_PROGRESS,
    } as IdempotencyRecordEntity);

    await expect(
      service.begin(queryRunner, 'key-1', 'create-transaction', payload),
    ).rejects.toBeInstanceOf(IdempotencyConflictException);
  });

  it('persists completed response for replay', async () => {
    const record = { id: 'idem_2', status: IdempotencyStatus.IN_PROGRESS } as IdempotencyRecordEntity;
    manager.findOneByOrFail.mockResolvedValue(record);

    await service.complete(queryRunner, 'idem_2', 201, { transaction: { id: 'txn_2' } });

    expect(record.status).toBe(IdempotencyStatus.COMPLETED);
    expect(record.responseStatus).toBe(201);
    expect(manager.save).toHaveBeenCalledWith(record);
  });
});
