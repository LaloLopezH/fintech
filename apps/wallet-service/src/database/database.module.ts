import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeOrmMigrationOptions } from '@fintech/shared-kernel';
import { WalletEntity } from './entities/wallet.entity';
import { WalletBalanceEntity } from './entities/wallet-balance.entity';
import { MovementProjectionEntity } from './entities/movement-projection.entity';
import { InboxEventEntity } from './entities/inbox-event.entity';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        schema: config.get<string>('database.schema'),
        entities: [WalletEntity, WalletBalanceEntity, MovementProjectionEntity, InboxEventEntity],
        logging: config.get<string>('nodeEnv') === 'development',
        ...typeOrmMigrationOptions(__dirname, config.get<string>('database.schema')!),
      }),
    }),
    TypeOrmModule.forFeature([
      WalletEntity,
      WalletBalanceEntity,
      MovementProjectionEntity,
      InboxEventEntity,
    ]),
  ],
  providers: [SeedService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
