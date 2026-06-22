import { HttpStatus } from '@nestjs/common';

export abstract class DomainException extends Error {
  abstract readonly errorType: string;
  abstract readonly httpStatus: number;

  constructor(
    message: string,
    public readonly metadata: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class InsufficientBalanceException extends DomainException {
  readonly errorType = 'insufficient_balance';
  readonly httpStatus = HttpStatus.UNPROCESSABLE_ENTITY;

  constructor(walletId: string, currency?: string) {
    super(`Wallet ${walletId} does not have enough balance`, { walletId, currency });
  }
}

export class WalletInactiveException extends DomainException {
  readonly errorType = 'wallet_inactive';
  readonly httpStatus = HttpStatus.UNPROCESSABLE_ENTITY;

  constructor(walletId: string, status: string) {
    super(`Wallet ${walletId} is not active (status: ${status})`, { walletId, status });
  }
}

export class WalletNotFoundException extends DomainException {
  readonly errorType = 'wallet_not_found';
  readonly httpStatus = HttpStatus.NOT_FOUND;

  constructor(walletId: string) {
    super(`Wallet ${walletId} not found`, { walletId });
  }
}

export class CurrencyMismatchException extends DomainException {
  readonly errorType = 'currency_mismatch';
  readonly httpStatus = HttpStatus.UNPROCESSABLE_ENTITY;

  constructor(message: string, metadata: Record<string, unknown> = {}) {
    super(message, metadata);
  }
}

export class TransactionAlreadyReversedException extends DomainException {
  readonly errorType = 'transaction_already_reversed';
  readonly httpStatus = HttpStatus.CONFLICT;

  constructor(transactionId: string) {
    super(`Transaction ${transactionId} has already been reversed`, { transactionId });
  }
}

export class IdempotencyConflictException extends DomainException {
  readonly errorType = 'idempotency_conflict';
  readonly httpStatus = HttpStatus.CONFLICT;

  constructor(message: string) {
    super(message);
  }
}

export class DuplicateIdempotencyKeyException extends DomainException {
  readonly errorType = 'duplicate_idempotency_key';
  readonly httpStatus = HttpStatus.CONFLICT;

  constructor(message: string) {
    super(message);
  }
}

export class TransactionNotFoundException extends DomainException {
  readonly errorType = 'transaction_not_found';
  readonly httpStatus = HttpStatus.NOT_FOUND;

  constructor(transactionId: string) {
    super(`Transaction ${transactionId} not found`, { transactionId });
  }
}

export class SettlementInsufficientException extends DomainException {
  readonly errorType = 'settlement_insufficient';
  readonly httpStatus = HttpStatus.UNPROCESSABLE_ENTITY;

  constructor(currency: string) {
    super(`Insufficient settlement balance for currency ${currency}`, { currency });
  }
}
