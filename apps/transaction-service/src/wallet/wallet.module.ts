import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WalletRegistryEntity } from '../database/entities/wallet-registry.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { WalletRegistryService } from './wallet-registry.service';
import { LedgerBalanceController } from './ledger-balance.controller';
import { LedgerBalanceService } from './ledger-balance.service';
import { InternalApiGuard } from '../common/internal-api.guard';

@Module({
  imports: [TypeOrmModule.forFeature([WalletRegistryEntity, WalletBalanceEntity])],
  controllers: [LedgerBalanceController],
  providers: [WalletRegistryService, LedgerBalanceService, InternalApiGuard],
  exports: [WalletRegistryService, LedgerBalanceService],
})
export class WalletModule {}
