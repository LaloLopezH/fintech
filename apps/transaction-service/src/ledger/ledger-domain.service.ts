import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import {
  generateId,
  LedgerEntryType,
  Money,
  MoneyCurrencyMismatchError,
  TransactionType,
} from '@fintech/shared-kernel';
import {
  CurrencyMismatchException,
  InsufficientBalanceException,
  SettlementInsufficientException,
} from '../domain/exceptions/domain.exceptions';
import { LedgerEntryEntity } from '../database/entities/ledger-entry.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { SystemAccountEntity } from '../database/entities/system-account.entity';

export const SETTLEMENT_ACCOUNT_CODE = 'settlement';

export interface LedgerOperationContext {
  transactionId: string;
  walletId: string;
  amount: Money;
  description: string;
}

@Injectable()
export class LedgerDomainService {
  async postDebit(
    queryRunner: QueryRunner,
    ctx: LedgerOperationContext,
  ): Promise<LedgerEntryEntity[]> {
    const settlement = await this.getSettlementAccount(queryRunner, ctx.amount.currency);
    const walletBalance = await this.lockWalletBalance(
      queryRunner,
      ctx.walletId,
      ctx.amount.currency,
    );

    const current = Money.fromPersistence(walletBalance.availableBalance, ctx.amount.currency);
    if (!current.greaterThanOrEqual(ctx.amount)) {
      throw new InsufficientBalanceException(ctx.walletId, ctx.amount.currency);
    }

    walletBalance.availableBalance = current.subtract(ctx.amount).toString();
    await queryRunner.manager.save(walletBalance);

    settlement.balance = Money.fromPersistence(settlement.balance, ctx.amount.currency)
      .add(ctx.amount)
      .toString();
    await queryRunner.manager.save(settlement);

    return this.saveEntries(queryRunner, [
      {
        transactionId: ctx.transactionId,
        walletId: ctx.walletId,
        systemAccountId: null,
        entryType: LedgerEntryType.DEBIT,
        amount: ctx.amount.toString(),
        currency: ctx.amount.currency,
        description: ctx.description,
      },
      {
        transactionId: ctx.transactionId,
        walletId: null,
        systemAccountId: settlement.id,
        entryType: LedgerEntryType.CREDIT,
        amount: ctx.amount.toString(),
        currency: ctx.amount.currency,
        description: `Settlement credit for ${ctx.description}`,
      },
    ]);
  }

  async postCredit(
    queryRunner: QueryRunner,
    ctx: LedgerOperationContext,
  ): Promise<LedgerEntryEntity[]> {
    const settlement = await this.getSettlementAccount(queryRunner, ctx.amount.currency);
    const walletBalance = await this.lockWalletBalance(
      queryRunner,
      ctx.walletId,
      ctx.amount.currency,
    );

    const settlementBalance = Money.fromPersistence(settlement.balance, ctx.amount.currency);
    if (!settlementBalance.greaterThanOrEqual(ctx.amount)) {
      throw new SettlementInsufficientException(ctx.amount.currency);
    }

    settlement.balance = settlementBalance.subtract(ctx.amount).toString();
    await queryRunner.manager.save(settlement);

    const current = Money.fromPersistence(walletBalance.availableBalance, ctx.amount.currency);
    walletBalance.availableBalance = current.add(ctx.amount).toString();
    await queryRunner.manager.save(walletBalance);

    return this.saveEntries(queryRunner, [
      {
        transactionId: ctx.transactionId,
        walletId: null,
        systemAccountId: settlement.id,
        entryType: LedgerEntryType.DEBIT,
        amount: ctx.amount.toString(),
        currency: ctx.amount.currency,
        description: `Settlement debit for ${ctx.description}`,
      },
      {
        transactionId: ctx.transactionId,
        walletId: ctx.walletId,
        systemAccountId: null,
        entryType: LedgerEntryType.CREDIT,
        amount: ctx.amount.toString(),
        currency: ctx.amount.currency,
        description: ctx.description,
      },
    ]);
  }

  async reverseDebit(
    queryRunner: QueryRunner,
    ctx: LedgerOperationContext,
  ): Promise<LedgerEntryEntity[]> {
    return this.postCredit(queryRunner, {
      ...ctx,
      description: `Reversal: ${ctx.description}`,
    });
  }

  async reverseCredit(
    queryRunner: QueryRunner,
    ctx: LedgerOperationContext,
  ): Promise<LedgerEntryEntity[]> {
    return this.postDebit(queryRunner, {
      ...ctx,
      description: `Reversal: ${ctx.description}`,
    });
  }

  resolveReversalType(originalType: TransactionType): TransactionType {
    return originalType === TransactionType.DEBIT
      ? TransactionType.CREDIT
      : TransactionType.DEBIT;
  }

  private async lockWalletBalance(
    queryRunner: QueryRunner,
    walletId: string,
    currency: string,
  ): Promise<WalletBalanceEntity> {
    const balance = await queryRunner.manager
      .createQueryBuilder(WalletBalanceEntity, 'wb')
      .setLock('pessimistic_write')
      .where('wb.walletId = :walletId AND wb.currency = :currency', { walletId, currency })
      .getOne();

    if (!balance) {
      throw new CurrencyMismatchException(
        `Wallet ${walletId} has no balance for currency ${currency}`,
        { walletId, currency },
      );
    }
    return balance;
  }

  private async getSettlementAccount(
    queryRunner: QueryRunner,
    currency: string,
  ): Promise<SystemAccountEntity> {
    const account = await queryRunner.manager
      .createQueryBuilder(SystemAccountEntity, 'sa')
      .setLock('pessimistic_write')
      .where('sa.code = :code AND sa.currency = :currency', {
        code: SETTLEMENT_ACCOUNT_CODE,
        currency,
      })
      .getOne();

    if (!account) {
      throw new CurrencyMismatchException(`Settlement account not found for currency ${currency}`, {
        currency,
      });
    }
    return account;
  }

  private async saveEntries(
    queryRunner: QueryRunner,
    entries: Array<Omit<LedgerEntryEntity, 'id' | 'createdAt'>>,
  ): Promise<LedgerEntryEntity[]> {
    const entities = entries.map((entry) =>
      queryRunner.manager.create(LedgerEntryEntity, {
        id: generateId('led'),
        ...entry,
      }),
    );
    return queryRunner.manager.save(entities);
  }

  wrapMoneyError(error: unknown): never {
    if (error instanceof MoneyCurrencyMismatchError) {
      throw new CurrencyMismatchException(error.message);
    }
    throw error;
  }
}
