import { QueryRunner } from 'typeorm';
import { Money } from '@fintech/shared-kernel';
import { LedgerDomainService } from '../../src/ledger/ledger-domain.service';
import { InsufficientBalanceException } from '../../src/domain/exceptions/domain.exceptions';
import { WalletBalanceEntity } from '../../src/database/entities/wallet-balance.entity';
import { SystemAccountEntity } from '../../src/database/entities/system-account.entity';

describe('LedgerDomainService insufficient balance', () => {
  let service: LedgerDomainService;
  let queryRunner: jest.Mocked<QueryRunner>;
  let manager: {
    createQueryBuilder: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
  };

  beforeEach(() => {
    service = new LedgerDomainService();
    const walletQb = {
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        walletId: 'wal_001',
        currency: 'PEN',
        availableBalance: '10.0000',
      } as WalletBalanceEntity),
    };
    const settlementQb = {
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'sys_settlement_pen',
        code: 'settlement',
        currency: 'PEN',
        balance: '100000.0000',
      } as SystemAccountEntity),
    };

    let call = 0;
    manager = {
      createQueryBuilder: jest.fn(() => {
        call += 1;
        return call === 1 ? settlementQb : walletQb;
      }),
      save: jest.fn(),
      create: jest.fn((_, data) => ({ id: 'led_1', ...data })),
    };
    queryRunner = { manager } as unknown as jest.Mocked<QueryRunner>;
  });

  it('throws 422 when debit exceeds available balance', async () => {
    await expect(
      service.postDebit(queryRunner, {
        transactionId: 'txn_1',
        walletId: 'wal_001',
        amount: Money.create('25.50', 'PEN'),
        description: 'test',
      }),
    ).rejects.toBeInstanceOf(InsufficientBalanceException);
  });
});
