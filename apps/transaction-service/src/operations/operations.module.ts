import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { SystemAccountEntity } from '../database/entities/system-account.entity';
import { OutboxEventEntity } from '../database/entities/outbox-event.entity';
import { OutboxModule } from '../outbox/outbox.module';
import { ReconcileService } from './reconcile.service';
import { ReplayOutboxService } from './replay-outbox.service';
import { OperationsController } from './operations.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([WalletBalanceEntity, SystemAccountEntity, OutboxEventEntity]),
    OutboxModule,
  ],
  controllers: [OperationsController],
  providers: [ReconcileService, ReplayOutboxService],
  exports: [ReconcileService, ReplayOutboxService],
})
export class OperationsModule {}
