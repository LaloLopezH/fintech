export { Money, MoneyCurrencyMismatchError, InvalidMoneyAmountError } from './money';
export { formatMoneyDisplay } from './money-format';
export { typeOrmMigrationOptions } from './typeorm-migrations';

export enum TransactionType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
}

export enum TransferStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  DEBIT_COMPLETED = 'DEBIT_COMPLETED',
  CREDITING = 'CREDITING',
  COMPENSATING = 'COMPENSATING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum SagaState {
  REQUESTED = 'REQUESTED',
  RESERVING = 'RESERVING',
  DEBIT_COMPLETED = 'DEBIT_COMPLETED',
  CREDITING = 'CREDITING',
  COMPENSATING = 'COMPENSATING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum IdempotencyStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum OutboxStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

export enum WalletStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  BLOCKED = 'BLOCKED',
  SUSPENDED = 'SUSPENDED',
  CLOSED = 'CLOSED',
}

export const INACTIVE_WALLET_STATUSES: ReadonlySet<WalletStatus> = new Set([
  WalletStatus.INACTIVE,
  WalletStatus.BLOCKED,
  WalletStatus.SUSPENDED,
  WalletStatus.CLOSED,
]);

export enum LedgerEntryType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export const EXCHANGE_DOMAIN_EVENTS = 'domain.events';
export const ROUTING_KEYS = {
  TRANSACTION_CREATED: 'transaction.created',
  TRANSACTION_COMPLETED: 'transaction.completed',
  WALLET_DEBITED: 'wallet.debited',
  WALLET_CREDITED: 'wallet.credited',
  TRANSFER_REQUESTED: 'transfer.requested',
  TRANSFER_COMPLETED: 'transfer.completed',
  TRANSFER_FAILED: 'transfer.failed',
  LEDGER_ENTRY_POSTED: 'ledger.entry.posted',
  TRANSACTION_REVERSED: 'transaction.reversed',
} as const;

export const CORRELATION_ID_HEADER = 'x-correlation-id';

export interface IntegrationEvent<T = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  occurredAt: string;
  correlationId: string;
  causationId?: string;
  producer: string;
  schemaVersion: string;
  routingKey: string;
  payload: T;
}

export function createIntegrationEvent<T>(
  params: Omit<IntegrationEvent<T>, 'occurredAt' | 'schemaVersion'>,
): IntegrationEvent<T> {
  return {
    ...params,
    occurredAt: new Date().toISOString(),
    schemaVersion: '1.0',
  };
}

export function buildRequestFingerprint(payload: unknown): string {
  const { createHash } = require('crypto') as typeof import('crypto');
  const canonical = JSON.stringify(sortKeys(payload));
  return createHash('sha256').update(canonical).digest('hex');
}

function sortKeys(obj: unknown): unknown {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return obj;
  }
  return Object.keys(obj as Record<string, unknown>)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = sortKeys((obj as Record<string, unknown>)[key]);
      return acc;
    }, {});
}

export function generateId(prefix: string): string {
  const { v4: uuidv4 } = require('uuid') as typeof import('uuid');
  return `${prefix}_${uuidv4().replace(/-/g, '').slice(0, 12)}`;
}
