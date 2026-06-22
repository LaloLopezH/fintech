import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeOrmMigrationOptions } from '@fintech/shared-kernel';
import { AuditLogEntity } from './entities/audit-log.entity';
import { AuditChainHeadEntity } from './entities/audit-chain-head.entity';
import { InboxEventEntity } from './entities/inbox-event.entity';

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
        entities: [AuditLogEntity, AuditChainHeadEntity, InboxEventEntity],
        logging: config.get<string>('nodeEnv') === 'development',
        ...typeOrmMigrationOptions(__dirname, config.get<string>('database.schema')!),
      }),
    }),
    TypeOrmModule.forFeature([AuditLogEntity, AuditChainHeadEntity, InboxEventEntity]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
