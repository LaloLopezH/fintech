import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeOrmMigrationOptions } from '@fintech/shared-kernel';
import configuration from '../config/configuration';
import * as entities from './entities';
import { SeedService } from './seed.service';

@Module({
  imports: [
    ConfigModule.forRoot({ load: [configuration], isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.username'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.name'),
        schema: configService.get<string>('database.schema'),
        entities: Object.values(entities),
        logging: configService.get<string>('nodeEnv') === 'development',
        extra: {
          options: '-c search_path=transaction,public',
        },
        ...typeOrmMigrationOptions(__dirname, configService.get<string>('database.schema')!),
      }),
    }),
    TypeOrmModule.forFeature(Object.values(entities)),
  ],
  providers: [SeedService],
  exports: [TypeOrmModule, SeedService],
})
export class DatabaseModule {}
