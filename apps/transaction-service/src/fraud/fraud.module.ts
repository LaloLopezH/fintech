import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { VelocityCheckService } from './velocity-check.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransactionEntity])],
  providers: [VelocityCheckService],
  exports: [VelocityCheckService],
})
export class FraudModule {}
