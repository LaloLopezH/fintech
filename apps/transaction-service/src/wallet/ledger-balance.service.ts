import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { formatMoneyDisplay, Money } from '@fintech/shared-kernel';
import { WalletNotFoundException } from '../domain/exceptions/domain.exceptions';
import { WalletRegistryEntity } from '../database/entities/wallet-registry.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';

export interface LedgerBalanceResult {
  walletId: string;
  currency: string;
  availableBalance: string;
  version: number;
  lastSyncedAt: string;
  source: 'ledger';
}

@Injectable()
export class LedgerBalanceService {
  constructor(
    @InjectRepository(WalletRegistryEntity)
    private readonly wallets: Repository<WalletRegistryEntity>,
    @InjectRepository(WalletBalanceEntity)
    private readonly balances: Repository<WalletBalanceEntity>,
  ) {}

  async getBalance(walletId: string, currency: string): Promise<LedgerBalanceResult> {
    const wallet = await this.wallets.findOne({ where: { walletId } });
    if (!wallet) {
      throw new WalletNotFoundException(walletId);
    }

    const normalizedCurrency = currency.toUpperCase();
    const balance = await this.balances.findOne({
      where: { walletId, currency: normalizedCurrency },
    });

    const amount = balance?.availableBalance ?? '0';
    return {
      walletId,
      currency: normalizedCurrency,
      availableBalance: formatMoneyDisplay(amount, normalizedCurrency),
      version: balance?.version ?? 0,
      lastSyncedAt: (balance?.updatedAt ?? new Date()).toISOString(),
      source: 'ledger',
    };
  }
}
