import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { LedgerBalanceClient } from './ledger-balance.client';

@Module({
  imports: [DatabaseModule],
  controllers: [WalletController],
  providers: [WalletService, LedgerBalanceClient],
  exports: [WalletService],
})
export class WalletModule {}
