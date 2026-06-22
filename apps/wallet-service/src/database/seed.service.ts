import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WalletStatus } from '@fintech/shared-kernel';
import { WalletEntity } from './entities/wallet.entity';
import { WalletBalanceEntity } from './entities/wallet-balance.entity';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(WalletEntity)
    private readonly wallets: Repository<WalletEntity>,
    @InjectRepository(WalletBalanceEntity)
    private readonly balances: Repository<WalletBalanceEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    const seeds = [
      { id: 'wal_001', externalId: 'wal_001' },
      { id: 'wal_002', externalId: 'wal_002' },
    ];

    for (const seed of seeds) {
      const existing = await this.wallets.findOne({ where: { externalId: seed.externalId } });
      if (existing) {
        continue;
      }

      await this.wallets.save({
        id: seed.id,
        externalId: seed.externalId,
        status: WalletStatus.ACTIVE,
        ownerId: null,
      });

      for (const currency of ['PEN', 'USD']) {
        const initial =
          seed.externalId === 'wal_001' && currency === 'PEN'
            ? '1500.0000'
            : seed.externalId === 'wal_002' && currency === 'PEN'
              ? '500.0000'
              : seed.externalId === 'wal_001' && currency === 'USD'
                ? '200.0000'
                : seed.externalId === 'wal_002' && currency === 'USD'
                  ? '100.0000'
                  : '0';
        await this.balances.save({
          walletId: seed.id,
          currency,
          availableBalance: initial,
        });
      }

      this.logger.log(`Seeded wallet ${seed.externalId}`);
    }
  }
}
