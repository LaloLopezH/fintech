import { ReconcileService } from '../../src/operations/reconcile.service';

describe('ReconcileService', () => {
  const walletBalances = {
    createQueryBuilder: jest.fn(),
    manager: { query: jest.fn() },
  };
  const systemAccounts = {
    find: jest.fn(),
  };

  let service: ReconcileService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ReconcileService(
      walletBalances as never,
      systemAccounts as never,
    );
  });

  it('reports valid when ledger balances and settlement are healthy', async () => {
    walletBalances.createQueryBuilder.mockReturnValue({
      select: () => ({
        addSelect: () => ({
          groupBy: () => ({
            getRawMany: async () => [{ currency: 'PEN', total: '2000' }],
          }),
        }),
      }),
    });
    systemAccounts.find.mockResolvedValue([{ currency: 'PEN', balance: '100000.0000' }]);
    walletBalances.manager.query.mockResolvedValue([]);

    const result = await service.run();

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('flags unbalanced ledger transactions', async () => {
    walletBalances.createQueryBuilder.mockReturnValue({
      select: () => ({
        addSelect: () => ({
          groupBy: () => ({
            getRawMany: async () => [],
          }),
        }),
      }),
    });
    systemAccounts.find.mockResolvedValue([]);
    walletBalances.manager.query.mockResolvedValue([{ transaction_id: 'txn_abc' }]);

    const result = await service.run();

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'UNBALANCED_LEDGER')).toBe(true);
  });
});
