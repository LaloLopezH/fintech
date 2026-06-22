import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LedgerEntryEntity } from '../database/entities/ledger-entry.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { SystemAccountEntity } from '../database/entities/system-account.entity';
import { LedgerDomainService } from './ledger-domain.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LedgerEntryEntity,
      WalletBalanceEntity,
      SystemAccountEntity,
    ]),
  ],
  providers: [LedgerDomainService],
  exports: [LedgerDomainService],
})
export class LedgerModule {}
