import { TransactionStatus, TransactionType } from '@fintech/shared-kernel';
import { ReverseTransactionUseCase } from '../../src/reversal/reverse-transaction.use-case';
import { TransactionAlreadyReversedException } from '../../src/domain/exceptions/domain.exceptions';

describe('ReverseTransactionUseCase', () => {
  const unitOfWork = {
    runInTransaction: jest.fn(),
  };
  const idempotencyService = {
    begin: jest.fn(),
    complete: jest.fn(),
  };
  const ledgerDomainService = {
    resolveReversalType: jest.fn().mockReturnValue(TransactionType.CREDIT),
    reverseDebit: jest.fn(),
    reverseCredit: jest.fn(),
  };
  const outboxService = { save: jest.fn() };
  const redisLockService = {
    acquireLock: jest.fn().mockResolvedValue('token'),
    releaseLock: jest.fn(),
  };
  const walletRegistryService = {
    assertWalletActive: jest.fn(),
  };

  let useCase: ReverseTransactionUseCase;
  let manager: Record<string, jest.Mock>;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ReverseTransactionUseCase(
      unitOfWork as never,
      idempotencyService as never,
      ledgerDomainService as never,
      outboxService as never,
      redisLockService as never,
      walletRegistryService as never,
    );

    manager = {
      findOne: jest.fn(),
      create: jest.fn((_, data) => data),
      save: jest.fn(async (entity) => entity),
    };

    unitOfWork.runInTransaction.mockImplementation(async (fn) =>
      fn({ manager } as never),
    );

    idempotencyService.begin.mockResolvedValue({
      isReplay: false,
      record: { id: 'idem_1' },
    });
  });

  it('returns 409 when transaction already reversed', async () => {
    manager.findOne.mockResolvedValueOnce({
      id: 'txn_1',
      status: TransactionStatus.REVERSED,
      walletId: 'wal_001',
      amount: '10.00',
      currency: 'PEN',
      type: TransactionType.DEBIT,
    });

    await expect(
      useCase.execute({ transactionId: 'txn_1', idempotencyKey: 'rev-key' }),
    ).rejects.toBeInstanceOf(TransactionAlreadyReversedException);
  });
});
