import { Injectable } from '@nestjs/common';
import { Money } from '@fintech/shared-kernel';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { SystemAccountEntity } from '../database/entities/system-account.entity';
import { SETTLEMENT_ACCOUNT_CODE } from '../ledger/ledger-domain.service';

export interface ReconciliationIssue {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

@Injectable()
export class ReconcileService {
  constructor(
    @InjectRepository(WalletBalanceEntity)
    private readonly walletBalances: Repository<WalletBalanceEntity>,
    @InjectRepository(SystemAccountEntity)
    private readonly systemAccounts: Repository<SystemAccountEntity>,
  ) {}

  async run(): Promise<{
    valid: boolean;
    issues: ReconciliationIssue[];
    walletTotals: Array<{ currency: string; total: string }>;
    settlementAccounts: Array<{ currency: string; balance: string }>;
    unbalancedLedgerTransactions: number;
    checkedAt: string;
  }> {
    const issues: ReconciliationIssue[] = [];

    const walletTotals = await this.walletBalances
      .createQueryBuilder('wb')
      .select('wb.currency', 'currency')
      .addSelect('SUM(wb.available_balance::numeric)', 'total')
      .groupBy('wb.currency')
      .getRawMany<{ currency: string; total: string }>();

    const settlements = await this.systemAccounts.find({
      where: { code: SETTLEMENT_ACCOUNT_CODE },
    });

    for (const settlement of settlements) {
      const balance = Money.fromPersistence(settlement.balance, settlement.currency);
      if (balance.isNegative()) {
        issues.push({
          code: 'NEGATIVE_SETTLEMENT',
          message: `Settlement account negative for ${settlement.currency}`,
          details: { currency: settlement.currency, balance: settlement.balance },
        });
      }
    }

    const unbalanced = (await this.walletBalances.manager.query(`
      SELECT transaction_id
      FROM transaction.ledger_entries
      GROUP BY transaction_id, currency
      HAVING SUM(CASE WHEN entry_type = 'DEBIT' THEN amount::numeric ELSE -amount::numeric END) <> 0
    `)) as Array<{ transaction_id: string }>;

    if (unbalanced.length > 0) {
      issues.push({
        code: 'UNBALANCED_LEDGER',
        message: 'One or more transactions have unbalanced ledger entries',
        details: { count: unbalanced.length, sample: unbalanced.slice(0, 5).map((r) => r.transaction_id) },
      });
    }

    return {
      valid: issues.length === 0,
      issues,
      walletTotals,
      settlementAccounts: settlements.map((s) => ({ currency: s.currency, balance: s.balance })),
      unbalancedLedgerTransactions: unbalanced.length,
      checkedAt: new Date().toISOString(),
    };
  }
}
