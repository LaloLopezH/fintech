import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { WalletsController } from '../../src/wallets/wallets.controller';
import { DownstreamClient } from '../../src/resilience/downstream.client';
import { JwtAuthGuard } from '../../src/guards/jwt-auth.guard';

describe('WalletsController', () => {
  let controller: WalletsController;
  const downstream = { request: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WalletsController],
      providers: [
        { provide: DownstreamClient, useValue: downstream },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('http://wallet-service') },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(WalletsController);
  });

  it('returns pagination metadata from wallet-service', async () => {
    downstream.request.mockResolvedValue({
      data: {
        walletId: 'wal_001',
        page: 2,
        pageSize: 5,
        total: 12,
        movements: [],
      },
    });

    const result = await controller.getMovements('wal_001', undefined, undefined, '2', '5', undefined, 'amount:ASC');

    expect(result).toEqual({
      walletId: 'wal_001',
      page: 2,
      pageSize: 5,
      total: 12,
      movements: [],
    });
    expect(downstream.request).toHaveBeenCalledWith('wallet', {
      method: 'GET',
      url: 'http://wallet-service/internal/wallets/wal_001/movements',
      params: {
        type: undefined,
        status: undefined,
        page: '2',
        pageSize: '5',
        currency: undefined,
        sort: 'amount:ASC',
      },
    });
  });
});
