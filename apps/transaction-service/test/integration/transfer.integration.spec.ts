import { INestApplication } from '@nestjs/common';
import { TransferSagaService } from '../../src/saga/transfer-saga.service';
import { Money, WalletStatus } from '@fintech/shared-kernel';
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

describe('Transfer integration', () => {
  let app: INestApplication;
  let saga: TransferSagaService;

  beforeAll(async () => {
    await startTestInfrastructure();
    app = await createTestApp();
    saga = app.get(TransferSagaService);
    await setWalletStatus(app, 'wal_001', WalletStatus.ACTIVE);
    await setWalletStatus(app, 'wal_002', WalletStatus.ACTIVE);
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await stopTestInfrastructure();
  });

  async function runTransfer(key: string, amount: string) {
    const init = await http(app)
      .post('/internal/transfers')
      .set(idempotencyHeaders(key))
      .send({
        sourceWalletId: 'wal_001',
        targetWalletId: 'wal_002',
        amount,
        currency: 'PEN',
        reference: 'Integration transfer',
      })
      .expect(202);

    const transferId = init.body.transferId as string;
    await saga.processTransfer(transferId);
    return transferId;
  }

  it('completes transfer debiting source and crediting target', async () => {
    const sourceBefore = await getLedgerBalance(app, 'wal_001', 'PEN');
    const targetBefore = await getLedgerBalance(app, 'wal_002', 'PEN');

    await runTransfer('transfer-ok-001', '100.00');

    const sourceAfter = await getLedgerBalance(app, 'wal_001', 'PEN');
    const targetAfter = await getLedgerBalance(app, 'wal_002', 'PEN');

    expect(Money.fromPersistence(sourceAfter, 'PEN').toString()).toBe(
      Money.fromPersistence(sourceBefore, 'PEN').subtract(Money.create('100.00', 'PEN')).toString(),
    );
    expect(Money.fromPersistence(targetAfter, 'PEN').toString()).toBe(
      Money.fromPersistence(targetBefore, 'PEN').add(Money.create('100.00', 'PEN')).toString(),
    );
  });

  it('rejects transfer with insufficient balance', async () => {
    const beforeSource = await getLedgerBalance(app, 'wal_001', 'PEN');
    const beforeTarget = await getLedgerBalance(app, 'wal_002', 'PEN');

    const init = await http(app)
      .post('/internal/transfers')
      .set(idempotencyHeaders('transfer-insufficient-001'))
      .send({
        sourceWalletId: 'wal_001',
        targetWalletId: 'wal_002',
        amount: '999999.00',
        currency: 'PEN',
      })
      .expect(202);

    await saga.processTransfer(init.body.transferId);

    const status = await http(app)
      .get(`/internal/transactions/${init.body.transferId}`)
      .set(API_HEADERS)
      .expect(200);

    expect(status.body.status).toBe('FAILED');

    expect(await getLedgerBalance(app, 'wal_001', 'PEN')).toBe(beforeSource);
    expect(await getLedgerBalance(app, 'wal_002', 'PEN')).toBe(beforeTarget);
  });

  it('rejects transfer when source wallet is inactive', async () => {
    await setWalletStatus(app, 'wal_001', WalletStatus.INACTIVE);

    const response = await http(app)
      .post('/internal/transfers')
      .set(idempotencyHeaders('transfer-inactive-001'))
      .send({
        sourceWalletId: 'wal_001',
        targetWalletId: 'wal_002',
        amount: '10.00',
        currency: 'PEN',
      })
      .expect(422);

    expect(response.body.type).toBe('wallet_inactive');

    await setWalletStatus(app, 'wal_001', WalletStatus.ACTIVE);
  });

  it('rejects transfer with unsupported currency', async () => {
    const response = await http(app)
      .post('/internal/transfers')
      .set(idempotencyHeaders('transfer-currency-001'))
      .send({
        sourceWalletId: 'wal_001',
        targetWalletId: 'wal_002',
        amount: '10.00',
        currency: 'EUR',
      })
      .expect(422);

    expect(response.body.type).toBe('currency_mismatch');
  });
});
