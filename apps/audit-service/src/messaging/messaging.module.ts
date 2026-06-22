import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuditConsumerService } from './audit-consumer.service';

@Module({
  imports: [AuditModule],
  providers: [AuditConsumerService],
})
export class MessagingModule {}
