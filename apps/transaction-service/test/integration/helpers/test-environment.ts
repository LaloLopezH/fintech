import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { join } from 'path';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { WalletStatus } from '@fintech/shared-kernel';
import { AppModule } from '../../../src/app.module';
import { Rfc7807ExceptionFilter } from '../../../src/filters/rfc7807-exception.filter';
import { SeedService } from '../../../src/database/seed.service';
import { WalletRegistryEntity } from '../../../src/database/entities/wallet-registry.entity';
import { SETTLEMENT_ACCOUNT_CODE } from '../../../src/ledger/ledger-domain.service';

export const INTERNAL_API_KEY = 'test-internal-api-key';
export const API_HEADERS = {
  'X-Internal-Api-Key': INTERNAL_API_KEY,
  'Content-Type': 'application/json',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pgContainer: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let redisContainer: any;
let infrastructureReady = false;

async function ensureSchema(host: string, port: number): Promise<void> {
  const client = new Client({
    host,
    port,
    user: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    database: process.env.DATABASE_NAME ?? 'fintech',
  });
  await client.connect();
  for (const schema of ['auth', 'wallet', 'transaction', 'audit', 'admin']) {
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
  }
  await client.end();
}

async function ensureMigrations(): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    database: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'transaction',
    migrations: [join(__dirname, '../../../src/database/migrations/*.{ts,js}')],
    migrationsTableName: 'transaction_migrations',
  });

  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}

export async function startTestInfrastructure(): Promise<void> {
  if (infrastructureReady) {
    return;
  }

  process.env.NODE_ENV = 'test';
  process.env.INTERNAL_API_KEY = INTERNAL_API_KEY;
  process.env.RABBITMQ_ENABLED = 'false';
  process.env.WORKERS_ENABLED = 'false';
  process.env.VELOCITY_LIMIT_PER_MINUTE = '1000';

  const useTestcontainers = process.env.USE_TESTCONTAINERS === 'true';

  if (useTestcontainers) {
    process.env.TESTCONTAINERS_RYUK_DISABLED = 'true';
    const { PostgreSqlContainer } = await import('@testcontainers/postgresql');
    const { GenericContainer } = await import('testcontainers');

    pgContainer = await new PostgreSqlContainer('postgres:16-alpine')
      .withDatabase('fintech')
      .withUsername('fintech')
      .withPassword('fintech_secret')
      .start();

    redisContainer = await new GenericContainer('redis:7-alpine')
      .withExposedPorts(6379)
      .start();

    process.env.DATABASE_HOST = pgContainer.getHost();
    process.env.DATABASE_PORT = pgContainer.getMappedPort(5432).toString();
    process.env.REDIS_HOST = redisContainer.getHost();
    process.env.REDIS_PORT = redisContainer.getMappedPort(6379).toString();
  } else {
    process.env.DATABASE_HOST = process.env.DATABASE_HOST ?? 'localhost';
    process.env.DATABASE_PORT = process.env.DATABASE_PORT ?? '5432';
    process.env.DATABASE_USER = process.env.DATABASE_USER ?? 'fintech';
    process.env.DATABASE_PASSWORD = process.env.DATABASE_PASSWORD ?? 'fintech_secret';
    process.env.DATABASE_NAME = process.env.DATABASE_NAME ?? 'fintech';
    process.env.REDIS_HOST = process.env.REDIS_HOST ?? 'localhost';
    process.env.REDIS_PORT = process.env.REDIS_PORT ?? '6379';
  }

  const dbHost = process.env.DATABASE_HOST ?? 'localhost';
  const dbPort = parseInt(process.env.DATABASE_PORT ?? '5432', 10);
  await ensureSchema(dbHost, dbPort);
  await ensureMigrations();
  infrastructureReady = true;
}
export async function stopTestInfrastructure(): Promise<void> {
  await redisContainer?.stop();
  await pgContainer?.stop();
}

export async function resetTestData(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.query(`
    TRUNCATE TABLE
      transaction.idempotency_records,
      transaction.ledger_entries,
      transaction.transactions,
      transaction.transfers,
      transaction.transaction_reversals,
      transaction.outbox_events,
      transaction.inbox_events
    RESTART IDENTITY CASCADE
  `);

  await dataSource.query(`
    UPDATE transaction.wallet_balances
    SET available_balance = CASE
      WHEN wallet_id = 'wal_001' AND currency = 'PEN' THEN '1500.0000'
      WHEN wallet_id = 'wal_002' AND currency = 'PEN' THEN '500.0000'
      WHEN wallet_id = 'wal_001' AND currency = 'USD' THEN '200.0000'
      WHEN wallet_id = 'wal_002' AND currency = 'USD' THEN '100.0000'
      ELSE available_balance
    END,
    version = version + 1
  `);

  await dataSource.query(`
    UPDATE transaction.system_accounts
    SET balance = '100000.0000'
    WHERE code = $1
  `, [SETTLEMENT_ACCOUNT_CODE]);

  await dataSource.getRepository(WalletRegistryEntity).update(
    { walletId: 'wal_001' },
    { status: WalletStatus.ACTIVE },
  );
  await dataSource.getRepository(WalletRegistryEntity).update(
    { walletId: 'wal_002' },
    { status: WalletStatus.ACTIVE },
  );
}

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new Rfc7807ExceptionFilter());
  await app.init();

  await resetTestData(app);
  const seed = app.get(SeedService);
  await seed.onModuleInit();

  return app;
}

export function http(app: INestApplication) {
  return request(app.getHttpServer());
}

export async function setWalletStatus(
  app: INestApplication,
  walletId: string,
  status: WalletStatus,
): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.getRepository(WalletRegistryEntity).update({ walletId }, { status });
}

export async function getLedgerBalance(
  app: INestApplication,
  walletId: string,
  currency = 'PEN',
): Promise<string> {
  const response = await http(app)
    .get(`/internal/ledger/wallets/${walletId}/balance`)
    .query({ currency })
    .set(API_HEADERS)
    .expect(200);

  return response.body.availableBalance as string;
}

export async function countOutboxEvents(
  app: INestApplication,
  routingKey: string,
): Promise<number> {
  const dataSource = app.get(DataSource);
  const rows = await dataSource.query(
    `SELECT COUNT(*)::int AS count FROM transaction.outbox_events WHERE routing_key = $1`,
    [routingKey],
  );
  return rows[0]?.count ?? 0;
}

export function idempotencyHeaders(key: string) {
  return { ...API_HEADERS, 'Idempotency-Key': key };
}
