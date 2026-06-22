import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';

import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { ConfigService } from '@nestjs/config';

import { formatMoneyDisplay } from '@fintech/shared-kernel';
import { DownstreamClient } from '../resilience/downstream.client';

import { JwtAuthGuard } from '../guards/jwt-auth.guard';



@ApiTags('wallets')

@ApiBearerAuth()

@Controller()

@UseGuards(JwtAuthGuard)

export class WalletsController {

  constructor(

    private readonly downstream: DownstreamClient,

    private readonly config: ConfigService,

  ) {}



  @Get(['wallets/:id/balance', 'api/v1/wallets/:id/balance'])

  @ApiOperation({ summary: 'Get wallet balance' })

  @ApiQuery({ name: 'currency', required: false, example: 'PEN' })

  async getBalance(@Param('id') id: string, @Query('currency') currency = 'PEN') {

    const walletUrl = this.config.get<string>('services.wallet');

    const response = await this.downstream.request('wallet', {

      method: 'GET',

      url: `${walletUrl}/internal/wallets/${id}/balance`,

      params: { currency },

    });

    const data = response.data as { walletId: string; currency: string; availableBalance: string };

    return {

      walletId: data.walletId,

      currency: data.currency,

      availableBalance: formatMoneyDisplay(data.availableBalance, data.currency),

    };

  }



  @Get(['wallets/:id/movements', 'api/v1/wallets/:id/movements'])

  @ApiOperation({ summary: 'List wallet movements' })

  @ApiQuery({ name: 'type', required: false })

  @ApiQuery({ name: 'status', required: false })

  @ApiQuery({ name: 'page', required: false })

  @ApiQuery({ name: 'pageSize', required: false })

  @ApiQuery({ name: 'currency', required: false })

  @ApiQuery({ name: 'sort', required: false, example: 'createdAt:DESC' })

  async getMovements(

    @Param('id') id: string,

    @Query('type') type?: string,

    @Query('status') status?: string,

    @Query('page') page?: string,

    @Query('pageSize') pageSize?: string,

    @Query('currency') currency?: string,

    @Query('sort') sort?: string,

  ) {

    const walletUrl = this.config.get<string>('services.wallet');

    const response = await this.downstream.request('wallet', {

      method: 'GET',

      url: `${walletUrl}/internal/wallets/${id}/movements`,

      params: { type, status, page, pageSize, currency, sort },

    });

    const data = response.data as {

      walletId: string;

      page: number;

      pageSize: number;

      total: number;

      items: Array<Record<string, unknown>>;
      movements?: Array<Record<string, unknown>>;

    };

    return {

      walletId: data.walletId,

      page: data.page,

      pageSize: data.pageSize,

      total: data.total,

      movements: data.movements ?? data.items ?? [],

    };

  }

}

