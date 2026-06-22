import { LedgerBalanceService } from '../../src/wallet/ledger-balance.service';
import { WalletNotFoundException } from '../../src/domain/exceptions/domain.exceptions';

describe('LedgerBalanceService', () => {
  it('throws 404 when wallet is not registered', async () => {
    const wallets = { findOne: jest.fn().mockResolvedValue(null) };
    const balances = { findOne: jest.fn() };
    const service = new LedgerBalanceService(wallets as never, balances as never);

    await expect(service.getBalance('wal_missing', 'PEN')).rejects.toBeInstanceOf(
      WalletNotFoundException,
    );
  });
});
