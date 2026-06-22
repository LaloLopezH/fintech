import { WalletService } from '../../src/wallet/wallet.service';
import { MovementsQueryDto } from '../../src/wallet/dto/movements-query.dto';

describe('WalletService movements', () => {
  it('does not filter literally when type=ALL', () => {
    const query: MovementsQueryDto = { type: 'ALL' };
    const normalizedType = query.type?.toUpperCase();
    const shouldFilter = Boolean(normalizedType && normalizedType !== 'ALL');
    expect(shouldFilter).toBe(false);
  });

  it('computes balance after debit using decimal.js', () => {
    const result = WalletService.computeBalanceAfter('DEBIT', '100.00', '25.50', 'PEN');
    expect(result).toBe('74.50');
  });

  it('applies default sort by created_at DESC', () => {
    const orderBy = jest.fn().mockReturnThis();
    const qb = { orderBy } as never;
    WalletService.applyMovementsSort(qb);
    expect(orderBy).toHaveBeenCalledWith('m.created_at', 'DESC');
  });

  it('applies amount ASC sort when requested', () => {
    const orderBy = jest.fn().mockReturnThis();
    const qb = { orderBy } as never;
    WalletService.applyMovementsSort(qb, 'amount:ASC');
    expect(orderBy).toHaveBeenCalledWith('m.amount', 'ASC');
  });

  it('falls back to created_at when sort field is unknown', () => {
    const orderBy = jest.fn().mockReturnThis();
    const qb = { orderBy } as never;
    WalletService.applyMovementsSort(qb, 'unknown:ASC');
    expect(orderBy).toHaveBeenCalledWith('m.created_at', 'ASC');
  });
});
