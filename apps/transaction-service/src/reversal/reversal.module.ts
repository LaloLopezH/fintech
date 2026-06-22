import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { TransactionReversalEntity } from '../database/entities/transaction-reversal.entity';
import { LedgerModule } from '../ledger/ledger.module';
import { OutboxModule } from '../outbox/outbox.module';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { WalletModule } from '../wallet/wallet.module';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { ReverseTransactionUseCase } from './reverse-transaction.use-case';
import { ReversalsController } from './reversals.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionEntity, TransactionReversalEntity]),
    LedgerModule,
    OutboxModule,
    IdempotencyModule,
    WalletModule,
  ],
  controllers: [ReversalsController],
  providers: [UnitOfWorkService, ReverseTransactionUseCase],
  exports: [ReverseTransactionUseCase],
})
export class ReversalModule {}
