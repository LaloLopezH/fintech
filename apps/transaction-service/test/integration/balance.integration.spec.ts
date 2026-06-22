import { INestApplication } from '@nestjs/common';
import { Money, TransactionType } from '@fintech/shared-kernel';
import { TransferSagaService } from '../../src/saga/transfer-saga.service';
import {
  createTestApp,
  getLedgerBalance,
  http,
  idempotencyHeaders,
  startTestInfrastructure,
  stopTestInfrastructure,
} from './helpers/test-environment';

describe('Balance integration (ledger SoT)', () => {
  let app: INestApplication;
  let saga: TransferSagaService;

  beforeAll(async () => {
    await startTestInfrastructure();
    app = await createTestApp();
    saga = app.get(TransferSagaService);
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await stopTestInfrastructure();
  });

  it('reflects balance immediately after credit', async () => {
    const before = await getLedgerBalance(app, 'wal_002', 'PEN');

    await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('balance-credit-001'))
      .send({
        walletId: 'wal_002',
        type: TransactionType.CREDIT,
        amount: '20.00',
        currency: 'PEN',
      })
      .expect(201);

    const after = await getLedgerBalance(app, 'wal_002', 'PEN');
    expect(after).toBe(addMoney(before, '20.00'));
  });

  it('reflects balance immediately after debit', async () => {
    const before = await getLedgerBalance(app, 'wal_002', 'PEN');

    await http(app)
      .post('/internal/transactions')
      .set(idempotencyHeaders('balance-debit-001'))
      .send({
        walletId: 'wal_002',
        type: TransactionType.DEBIT,
        amount: '5.00',
        currency: 'PEN',
      })
      .expect(201);

    const after = await getLedgerBalance(app, 'wal_002', 'PEN');
    expect(after).toBe(subtractMoney(before, '5.00'));
  });

  it('reflects balances immediately after transfer', async () => {
    const sourceBefore = await getLedgerBalance(app, 'wal_001', 'PEN');
    const targetBefore = await getLedgerBalance(app, 'wal_002', 'PEN');

    const init = await http(app)
      .post('/internal/transfers')
      .set(idempotencyHeaders('balance-transfer-001'))
      .send({
        sourceWalletId: 'wal_001',
        targetWalletId: 'wal_002',
        amount: '30.00',
        currency: 'PEN',
      })
      .expect(202);

    await saga.processTransfer(init.body.transferId);

    expect(await getLedgerBalance(app, 'wal_001', 'PEN')).toBe(subtractMoney(sourceBefore, '30.00'));
    expect(await getLedgerBalance(app, 'wal_002', 'PEN')).toBe(addMoney(targetBefore, '30.00'));
  });
});

function addMoney(base: string, amount: string): string {
  return Money.fromPersistence(base, 'PEN').add(Money.create(amount, 'PEN')).toString();
}

function subtractMoney(base: string, amount: string): string {
  return Money.fromPersistence(base, 'PEN').subtract(Money.create(amount, 'PEN')).toString();
}
