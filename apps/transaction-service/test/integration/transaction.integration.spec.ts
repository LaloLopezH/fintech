import { INestApplication } from '@nestjs/common';
import { WalletStatus, TransactionType } from '@fintech/shared-kernel';
import {
  API_HEADERS,
  createTestApp,
  getLedgerBalance,
  http,
  idempotencyHeaders,
  setWalletStatus,
  startTestInfrastructure,
  stopTestInfrastructure,
} from './helpers/test-environment';

describe('Transaction integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    await startTestInfrastructure();
    app = await createTestApp();
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await stopTestInfrastructure();
  });

  it('creates credit and updates balance', async () => {
    const before = await getLedgerBalance(app, 'wal_001', 'PEN');

    const response = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('credit-int-001'))
      .send({
        walletId: 'wal_001',
        type: TransactionType.CREDIT,
        amount: '50.00',
        currency: 'PEN',
        description: 'Integration credit',
      })
      .expect(201);

    expect(response.body.status).toBe('COMPLETED');
    expect(response.body.availableBalance).toBe('1550.00');

    const after = await getLedgerBalance(app, 'wal_001', 'PEN');
    expect(after).toBe('1550.00');
    expect(after).not.toBe(before);
  });

  it('creates debit and updates balance', async () => {
    const response = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('debit-int-001'))
      .send({
        walletId: 'wal_001',
        type: TransactionType.DEBIT,
        amount: '25.50',
        currency: 'PEN',
        description: 'Integration debit',
        externalReference: 'qr_int_001',
      })
      .expect(201);

    expect(response.body.status).toBe('COMPLETED');
    expect(response.body.transactionId).toBeDefined();
    expect(response.body.externalReference).toBe('qr_int_001');

    const balance = await getLedgerBalance(app, 'wal_001', 'PEN');
    expect(balance).toBe('1524.50');
  });

  it('rolls back when debit exceeds balance', async () => {
    const before = await getLedgerBalance(app, 'wal_002', 'PEN');

    await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('debit-rollback-001'))
      .send({
        walletId: 'wal_002',
        type: TransactionType.DEBIT,
        amount: '99999.00',
        currency: 'PEN',
      })
      .expect(422);

    const after = await getLedgerBalance(app, 'wal_002', 'PEN');
    expect(after).toBe(before);
  });

  it('replays idempotent debit with same response', async () => {
    const key = 'debit-replay-001';
    const body = {
      walletId: 'wal_002',
      type: TransactionType.DEBIT,
      amount: '10.00',
      currency: 'PEN',
    };

    const first = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders(key))
      .send(body)
      .expect(201);

    const second = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders(key))
      .send(body)
      .expect(201);

    expect(second.body.transactionId).toBe(first.body.transactionId);
    expect(second.body.status).toBe(first.body.status);
  });

  it('rejects inactive wallet with 422', async () => {
    await setWalletStatus(app, 'wal_002', WalletStatus.INACTIVE);

    const response = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('inactive-wallet-001'))
      .send({
        walletId: 'wal_002',
        type: TransactionType.DEBIT,
        amount: '1.00',
        currency: 'PEN',
      })
      .expect(422);

    expect(response.body.type).toBe('wallet_inactive');
  });
});
