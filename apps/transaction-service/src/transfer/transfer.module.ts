import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransferEntity } from '../database/entities/transfer.entity';
import { OutboxModule } from '../outbox/outbox.module';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { WalletModule } from '../wallet/wallet.module';
import { UnitOfWorkService } from '../common/unit-of-work.service';
import { InitiateTransferUseCase } from './initiate-transfer.use-case';
import { TransfersController } from './transfers.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransferEntity]),
    OutboxModule,
    IdempotencyModule,
    WalletModule,
  ],
  controllers: [TransfersController],
  providers: [UnitOfWorkService, InitiateTransferUseCase],
  exports: [InitiateTransferUseCase],
})
export class TransferModule {}
