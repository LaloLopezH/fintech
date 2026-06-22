import { HttpException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../../src/auth/auth.service';
import { UserEntity } from '../../src/database/entities/user.entity';

jest.mock('bcrypt');

describe('AuthService', () => {
  const users = {
    findOne: jest.fn(),
    save: jest.fn(),
  };
  const loginAttempts = {
    save: jest.fn(),
    count: jest.fn(),
  };
  const jwtService = {
    sign: jest.fn().mockReturnValue('signed-jwt'),
  } as unknown as JwtService;
  const config = {
    get: jest.fn((key: string, defaultValue?: unknown) => {
      const values: Record<string, unknown> = {
        'lockout.maxAttempts': 5,
        'lockout.lockDurationMinutes': 15,
        'jwt.expiresIn': 3600,
      };
      return values[key] ?? defaultValue;
    }),
  } as unknown as ConfigService;

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      users as never,
      loginAttempts as never,
      jwtService,
      config,
    );
  });

  it('returns a token for valid credentials', async () => {
    const user = {
      id: 'usr_1',
      username: 'senior.backend',
      passwordHash: 'hash',
      role: 'USER',
      isActive: true,
      lockedUntil: null,
    } as UserEntity;

    users.findOne.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await service.login({ username: 'senior.backend', password: 'Password123' });

    expect(result).toEqual({ token: 'signed-jwt', expiresIn: 3600 });
    expect(loginAttempts.save).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'senior.backend', success: true }),
    );
  });

  it('rejects invalid credentials', async () => {
    users.findOne.mockResolvedValue(null);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.login({ username: 'bad', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects locked accounts', async () => {
    users.findOne.mockResolvedValue({
      id: 'usr_1',
      username: 'locked.user',
      passwordHash: 'hash',
      isActive: true,
      lockedUntil: new Date(Date.now() + 60_000),
    });

    await expect(
      service.login({ username: 'locked.user', password: 'Password123' }),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
