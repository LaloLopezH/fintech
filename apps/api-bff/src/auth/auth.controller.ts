import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { DownstreamClient } from '../resilience/downstream.client';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    private readonly downstream: DownstreamClient,
    private readonly config: ConfigService,
  ) {}

  @Post('auth/login')
  @ApiOperation({ summary: 'Authenticate user' })
  async login(@Body() dto: LoginDto) {
    return this.proxyLogin(dto);
  }

  @Post('api/v1/auth/login')
  @ApiOperation({ summary: 'Authenticate user (v1)' })
  async loginV1(@Body() dto: LoginDto) {
    return this.proxyLogin(dto);
  }

  private async proxyLogin(dto: LoginDto) {
    const authUrl = this.config.get<string>('services.auth');
    const response = await this.downstream.request<{ token: string; expiresIn: number }>(
      'auth',
      {
        method: 'POST',
        url: `${authUrl}/internal/auth/login`,
        data: dto,
      },
    );
    return response.data;
  }
}
