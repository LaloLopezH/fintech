import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { generateId } from '@fintech/shared-kernel';
import { UserEntity } from './entities/user.entity';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.users.findOne({ where: { username: 'senior.backend' } });
    if (existing) {
      return;
    }

    const rounds = this.config.get<number>('bcryptRounds', 12);
    const passwordHash = await bcrypt.hash('Password123', rounds);

    await this.users.save({
      id: generateId('usr'),
      username: 'senior.backend',
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      lockedUntil: null,
    });

    this.logger.log('Seeded default user senior.backend');
  }
}
