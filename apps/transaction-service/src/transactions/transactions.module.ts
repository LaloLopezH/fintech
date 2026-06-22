import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { TransferEntity } from '../database/entities/transfer.entity';
import { LedgerModule } from '../ledger/ledger.module';
import { OutboxModule } from '../outbox/outbox.module';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { FraudModule } from '../fraud/fraud.module';
import { WalletModule } from '../wallet/wallet.module';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { CreateTransactionUseCase } from './create-transaction.use-case';
import { GetTransactionUseCase } from './get-transaction.use-case';
import { TransactionsController } from './transactions.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionEntity, TransferEntity]),
    LedgerModule,
    OutboxModule,
    IdempotencyModule,
    FraudModule,
    WalletModule,
  ],
  controllers: [TransactionsController],
  providers: [UnitOfWorkService, CreateTransactionUseCase, GetTransactionUseCase],
  exports: [CreateTransactionUseCase],
})
export class TransactionsModule {}
