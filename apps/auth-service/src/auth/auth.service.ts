import {
  Injectable,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Repository, MoreThan } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { generateId } from '@fintech/shared-kernel';
import { UserEntity } from '../database/entities/user.entity';
import { LoginAttemptEntity } from '../database/entities/login-attempt.entity';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(LoginAttemptEntity)
    private readonly loginAttempts: Repository<LoginAttemptEntity>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string): Promise<{ token: string; expiresIn: number }> {
    const maxAttempts = this.config.get<number>('lockout.maxAttempts', 5);
    const lockMinutes = this.config.get<number>('lockout.lockDurationMinutes', 15);
    const expiresIn = this.config.get<number>('jwt.expiresIn', 3600);

    const user = await this.users.findOne({ where: { username: dto.username } });

    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpException(
        { message: 'Account locked due to too many failed login attempts' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const valid =
      user &&
      user.isActive &&
      (await bcrypt.compare(dto.password, user.passwordHash));

    await this.loginAttempts.save({
      id: generateId('lat'),
      username: dto.username,
      ipAddress: ipAddress ?? null,
      success: !!valid,
    });

    if (!valid || !user) {
      if (user) {
        const windowStart = new Date(Date.now() - lockMinutes * 60 * 1000);
        const recentFailures = await this.loginAttempts.count({
          where: {
            username: dto.username,
            success: false,
            attemptedAt: MoreThan(windowStart),
          },
        });

        if (recentFailures >= maxAttempts) {
          user.lockedUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
          await this.users.save(user);
          throw new HttpException(
            { message: 'Account locked due to too many failed login attempts' },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }

      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.lockedUntil && user.lockedUntil <= new Date()) {
      user.lockedUntil = null;
      await this.users.save(user);
    }

    const token = this.jwtService.sign(
      { sub: user.id, username: user.username, role: user.role },
      { algorithm: 'HS256', expiresIn },
    );

    return { token, expiresIn };
  }
}
