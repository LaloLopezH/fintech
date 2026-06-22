import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeOrmMigrationOptions } from '@fintech/shared-kernel';
import { UserEntity } from './entities/user.entity';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { LoginAttemptEntity } from './entities/login-attempt.entity';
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
        entities: [UserEntity, RefreshTokenEntity, LoginAttemptEntity],
        logging: config.get<string>('nodeEnv') === 'development',
        ...typeOrmMigrationOptions(__dirname, config.get<string>('database.schema')!),
      }),
    }),
    TypeOrmModule.forFeature([UserEntity, RefreshTokenEntity, LoginAttemptEntity]),
  ],
  providers: [SeedService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
