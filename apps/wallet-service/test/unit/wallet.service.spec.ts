import { NotFoundException } from '@nestjs/common';
import { WalletService } from '../../src/wallet/wallet.service';
import { WalletEntity } from '../../src/database/entities/wallet.entity';
import { MovementProjectionEntity } from '../../src/database/entities/movement-projection.entity';

describe('WalletService.getMovements', () => {
  const wallet: WalletEntity = {
    id: 'wal_internal_001',
    externalId: 'wal_001',
    status: 'ACTIVE' as never,
    ownerId: null,
    createdAt: new Date(),
  };

  const movements = [
    {
      transactionId: 'txn_1',
      amount: '10.0000',
      currency: 'PEN',
      type: 'DEBIT',
      status: 'COMPLETED',
    },
  ] as MovementProjectionEntity[];

  const wallets = { findOne: jest.fn().mockResolvedValue(wallet) };
  const balances = { findOne: jest.fn() };
  const redis = {
    movementsKey: jest.fn().mockReturnValue('wallet:movements:test'),
    balanceKey: jest.fn(),
    client: {
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn(),
      del: jest.fn(),
      keys: jest.fn().mockResolvedValue([]),
    },
  };
  const config = { get: jest.fn().mockReturnValue(30) };
  const ledgerBalanceClient = { getBalance: jest.fn().mockResolvedValue(null) };

  let service: WalletService;
  let qb: {
    where: jest.Mock;
    andWhere: jest.Mock;
    skip: jest.Mock;
    take: jest.Mock;
    getManyAndCount: jest.Mock;
    orderBy: jest.Mock;
  };

  beforeEach(() => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([movements, 1]),
    };

    const movementRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };

    service = new WalletService(
      wallets as never,
      balances as never,
      movementRepo as never,
      redis as never,
      config as never,
      ledgerBalanceClient as never,
    );
  });

  it('returns pagination metadata', async () => {
    const result = await service.getMovements('wal_001', { page: 2, pageSize: 10 });

    expect(result).toEqual({
      walletId: 'wal_001',
      page: 2,
      pageSize: 10,
      total: 1,
      movements: [
        {
          transactionId: 'txn_1',
          amount: '10.00',
          type: 'DEBIT',
          status: 'COMPLETED',
        },
      ],
    });
    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(qb.take).toHaveBeenCalledWith(10);
  });

  it('throws when wallet is not found', async () => {
    wallets.findOne.mockResolvedValueOnce(null);
    await expect(service.getMovements('missing', {})).rejects.toBeInstanceOf(NotFoundException);
  });
});
