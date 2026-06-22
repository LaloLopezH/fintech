import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransferEntity } from '../database/entities/transfer.entity';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { LedgerModule } from '../ledger/ledger.module';
import { WalletModule } from '../wallet/wallet.module';
import { OutboxModule } from '../outbox/outbox.module';
import { InboxModule } from '../inbox/inbox.module';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { TransferSagaService } from './transfer-saga.service';
import { SagaConsumerWorker } from './saga-consumer.worker';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransferEntity, TransactionEntity]),
    LedgerModule,
    OutboxModule,
    InboxModule,
    WalletModule,
  ],
  providers: [
    UnitOfWorkService,
    TransferSagaService,
    SagaConsumerWorker,
  ],
  exports: [TransferSagaService],
})
export class SagaModule {}
