import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeOrmMigrationOptions } from '@fintech/shared-kernel';
import { ReconciliationRunEntity } from './entities/reconciliation-run.entity';
import { ReconciliationIssueEntity } from './entities/reconciliation-issue.entity';
import { ReplayRunEntity } from './entities/replay-run.entity';
import { DlqMessageEntity } from './entities/dlq-message.entity';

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
        entities: [
          ReconciliationRunEntity,
          ReconciliationIssueEntity,
          ReplayRunEntity,
          DlqMessageEntity,
        ],
        logging: config.get<string>('nodeEnv') === 'development',
        ...typeOrmMigrationOptions(__dirname, config.get<string>('database.schema')!),
      }),
    }),
    TypeOrmModule.forFeature([
      ReconciliationRunEntity,
      ReconciliationIssueEntity,
      ReplayRunEntity,
      DlqMessageEntity,
    ]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
