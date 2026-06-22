import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import { WalletStatus } from '@fintech/shared-kernel';
import { WalletRegistryEntity } from '../database/entities/wallet-registry.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import {
  CurrencyMismatchException,
  WalletInactiveException,
  WalletNotFoundException,
} from '../domain/exceptions/domain.exceptions';

@Injectable()
export class WalletRegistryService {
  async assertWalletActive(queryRunner: QueryRunner, walletId: string): Promise<void> {
    const wallet = await queryRunner.manager.findOne(WalletRegistryEntity, {
      where: { walletId },
      lock: { mode: 'pessimistic_read' },
    });

    if (!wallet) {
      throw new WalletNotFoundException(walletId);
    }

    if (wallet.status !== WalletStatus.ACTIVE) {
      throw new WalletInactiveException(walletId, wallet.status);
    }
  }

  async assertWalletCurrency(
    queryRunner: QueryRunner,
    walletId: string,
    currency: string,
  ): Promise<void> {
    const balance = await queryRunner.manager.findOne(WalletBalanceEntity, {
      where: { walletId, currency: currency.toUpperCase() },
    });
    if (!balance) {
      throw new CurrencyMismatchException(
        `Wallet ${walletId} does not support currency ${currency}`,
        { walletId, currency },
      );
    }
  }

  async assertWalletsActive(
    queryRunner: QueryRunner,
    walletIds: string[],
  ): Promise<void> {
    for (const walletId of walletIds) {
      await this.assertWalletActive(queryRunner, walletId);
    }
  }
}
