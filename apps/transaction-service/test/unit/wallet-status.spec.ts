import { QueryRunner } from 'typeorm';
import { WalletStatus } from '@fintech/shared-kernel';
import { WalletRegistryService } from '../../src/wallet/wallet-registry.service';
import {
  WalletInactiveException,
  WalletNotFoundException,
} from '../../src/domain/exceptions/domain.exceptions';

describe('WalletRegistryService', () => {
  let service: WalletRegistryService;
  let queryRunner: jest.Mocked<QueryRunner>;
  let manager: { findOne: jest.Mock };

  beforeEach(() => {
    service = new WalletRegistryService();
    manager = { findOne: jest.fn() };
    queryRunner = { manager } as unknown as jest.Mocked<QueryRunner>;
  });

  it('allows ACTIVE wallet operations', async () => {
    manager.findOne.mockResolvedValue({ walletId: 'wal_001', status: WalletStatus.ACTIVE });
    await expect(service.assertWalletActive(queryRunner, 'wal_001')).resolves.toBeUndefined();
  });

  it('rejects INACTIVE wallet with 422', async () => {
    manager.findOne.mockResolvedValue({ walletId: 'wal_001', status: WalletStatus.INACTIVE });
    await expect(service.assertWalletActive(queryRunner, 'wal_001')).rejects.toBeInstanceOf(
      WalletInactiveException,
    );
  });

  it('rejects BLOCKED wallet with 422', async () => {
    manager.findOne.mockResolvedValue({ walletId: 'wal_001', status: WalletStatus.BLOCKED });
    await expect(service.assertWalletActive(queryRunner, 'wal_001')).rejects.toBeInstanceOf(
      WalletInactiveException,
    );
  });

  it('throws 404 when wallet registry row is missing', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(service.assertWalletActive(queryRunner, 'wal_missing')).rejects.toBeInstanceOf(
      WalletNotFoundException,
    );
  });
});
