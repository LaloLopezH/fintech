import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { WalletModule } from '../wallet/wallet.module';
import { WalletConsumerService } from './wallet-consumer.service';

@Module({
  imports: [DatabaseModule, WalletModule],
  providers: [WalletConsumerService],
})
export class MessagingModule {}
