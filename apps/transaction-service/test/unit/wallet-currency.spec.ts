import { QueryRunner } from 'typeorm';
import { WalletRegistryService } from '../../src/wallet/wallet-registry.service';
import { CurrencyMismatchException } from '../../src/domain/exceptions/domain.exceptions';

describe('WalletRegistryService currency', () => {
  let service: WalletRegistryService;
  let queryRunner: jest.Mocked<QueryRunner>;
  let manager: { findOne: jest.Mock };

  beforeEach(() => {
    service = new WalletRegistryService();
    manager = { findOne: jest.fn() };
    queryRunner = { manager } as unknown as jest.Mocked<QueryRunner>;
  });

  it('throws 422 when wallet has no balance for currency', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(
      service.assertWalletCurrency(queryRunner, 'wal_001', 'EUR'),
    ).rejects.toBeInstanceOf(CurrencyMismatchException);
  });
});
