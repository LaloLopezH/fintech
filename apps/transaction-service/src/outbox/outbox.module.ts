import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEventEntity } from '../database/entities/outbox-event.entity';
import { OutboxService } from './outbox.service';
import { OutboxPublisherWorker } from './outbox-publisher.worker';

@Module({
  imports: [TypeOrmModule.forFeature([OutboxEventEntity])],
  providers: [OutboxService, OutboxPublisherWorker],
  exports: [OutboxService, OutboxPublisherWorker],
})
export class OutboxModule {}
