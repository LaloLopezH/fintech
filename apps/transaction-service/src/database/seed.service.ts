import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { WalletBalanceEntity } from './entities/wallet-balance.entity';
import { SystemAccountEntity } from './entities/system-account.entity';
import { ExchangeRateEntity } from './entities/exchange-rate.entity';
import { WalletRegistryEntity } from './entities/wallet-registry.entity';
import { WalletStatus } from '@fintech/shared-kernel';
import { SETTLEMENT_ACCOUNT_CODE } from '../ledger/ledger-domain.service';

@Injectable()
export class SeedService implements OnModuleInit {
  constructor(
    @InjectRepository(WalletBalanceEntity)
    private readonly walletBalanceRepository: Repository<WalletBalanceEntity>,
    @InjectRepository(SystemAccountEntity)
    private readonly systemAccountRepository: Repository<SystemAccountEntity>,
    @InjectRepository(ExchangeRateEntity)
    private readonly exchangeRateRepository: Repository<ExchangeRateEntity>,
    @InjectRepository(WalletRegistryEntity)
    private readonly walletRegistryRepository: Repository<WalletRegistryEntity>,
    @InjectPinoLogger(SeedService.name) private readonly logger: PinoLogger,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedSystemAccounts();
    await this.seedWalletRegistry();
    await this.seedWalletBalances();
    await this.seedExchangeRates();
    this.logger.info('Transaction schema seed completed');
  }

  private async seedSystemAccounts(): Promise<void> {
    const accounts = [
      {
        id: 'sys_settlement_pen',
        name: 'Settlement PEN',
        code: SETTLEMENT_ACCOUNT_CODE,
        currency: 'PEN',
        balance: '100000.0000',
      },
      {
        id: 'sys_settlement_usd',
        name: 'Settlement USD',
        code: SETTLEMENT_ACCOUNT_CODE,
        currency: 'USD',
        balance: '100000.0000',
      },
      {
        id: 'sys_fees_pen',
        name: 'Fees PEN',
        code: 'fees',
        currency: 'PEN',
        balance: '0.0000',
      },
    ];

    for (const account of accounts) {
      const existing = await this.systemAccountRepository.findOne({ where: { id: account.id } });
      if (!existing) {
        await this.systemAccountRepository.save(this.systemAccountRepository.create(account));
      }
    }
  }

  private async seedWalletRegistry(): Promise<void> {
    const wallets = [
      { walletId: 'wal_001', status: WalletStatus.ACTIVE },
      { walletId: 'wal_002', status: WalletStatus.ACTIVE },
    ];

    for (const wallet of wallets) {
      const existing = await this.walletRegistryRepository.findOne({
        where: { walletId: wallet.walletId },
      });
      if (!existing) {
        await this.walletRegistryRepository.save(
          this.walletRegistryRepository.create(wallet),
        );
      }
    }
  }

  private async seedWalletBalances(): Promise<void> {
    const wallets = [
      { walletId: 'wal_001', currency: 'PEN', availableBalance: '1500.0000' },
      { walletId: 'wal_002', currency: 'PEN', availableBalance: '500.0000' },
      { walletId: 'wal_001', currency: 'USD', availableBalance: '200.0000' },
      { walletId: 'wal_002', currency: 'USD', availableBalance: '100.0000' },
    ];

    for (const wallet of wallets) {
      const existing = await this.walletBalanceRepository.findOne({
        where: { walletId: wallet.walletId, currency: wallet.currency },
      });
      if (!existing) {
        await this.walletBalanceRepository.save(this.walletBalanceRepository.create(wallet));
      } else if (
        existing.availableBalance !== wallet.availableBalance
      ) {
        existing.availableBalance = wallet.availableBalance;
        await this.walletBalanceRepository.save(existing);
      }
    }
  }

  private async seedExchangeRates(): Promise<void> {
    const rates = [
      { baseCurrency: 'PEN', quoteCurrency: 'USD', rate: '0.27000000' },
      { baseCurrency: 'USD', quoteCurrency: 'PEN', rate: '3.70000000' },
    ];

    for (const rate of rates) {
      const existing = await this.exchangeRateRepository.findOne({
        where: {
          baseCurrency: rate.baseCurrency,
          quoteCurrency: rate.quoteCurrency,
        },
      });
      if (!existing) {
        await this.exchangeRateRepository.save(this.exchangeRateRepository.create(rate));
      }
    }
  }
}
