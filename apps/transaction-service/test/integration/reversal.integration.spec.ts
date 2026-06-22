import { INestApplication } from '@nestjs/common';
import { Money, TransactionType } from '@fintech/shared-kernel';
import {
  countOutboxEvents,
  createTestApp,
  getLedgerBalance,
  http,
  idempotencyHeaders,
  startTestInfrastructure,
  stopTestInfrastructure,
} from './helpers/test-environment';

describe('Reversal integration', () => {
  let app: INestApplication;
  let debitTxnId: string;

  beforeAll(async () => {
    await startTestInfrastructure();
    app = await createTestApp();

    const debit = await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('reversal-setup-debit'))
      .send({
        walletId: 'wal_001',
        type: TransactionType.DEBIT,
        amount: '15.00',
        currency: 'PEN',
        externalReference: 'rev_setup',
      })
      .expect(201);

    debitTxnId = debit.body.transactionId as string;
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await stopTestInfrastructure();
  });

  it('reverses a completed debit and restores balance', async () => {
    const before = await getLedgerBalance(app, 'wal_001', 'PEN');

    const response = await http(app)
      .post('/internal/reversals')
      .set(idempotencyHeaders('reversal-ok-001'))
      .send({ transactionId: debitTxnId, reason: 'Merchant refund' })
      .expect(201);

    expect(response.body.reversal).toBeDefined();
    expect(response.body.reversalTransaction.status).toBe('COMPLETED');

    const after = await getLedgerBalance(app, 'wal_001', 'PEN');
    expect(Money.fromPersistence(after, 'PEN').greaterThan(Money.fromPersistence(before, 'PEN'))).toBe(true);

    const auditCount = await countOutboxEvents(app, 'transaction.reversed');
    expect(auditCount).toBeGreaterThan(0);

    const walletEventCount = await countOutboxEvents(app, 'wallet.credited');
    expect(walletEventCount).toBeGreaterThan(0);
  });

  it('returns 409 when reversing twice', async () => {
    const response = await http(app)
      .post('/internal/reversals')
      .set(idempotencyHeaders('reversal-double-second'))
      .send({ transactionId: debitTxnId, reason: 'Duplicate reversal' })
      .expect(409);

    expect(response.body.type).toBe('transaction_already_reversed');
  });
});
