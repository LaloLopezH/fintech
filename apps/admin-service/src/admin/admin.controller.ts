import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import { ReplayEventsDto, ReplayDlqDto } from './dto/admin.dto';

@Controller('internal/admin')
@UseGuards(InternalApiKeyGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('reconciliation/run')
  runReconciliation() {
    return this.adminService.runReconciliation();
  }

  @Post('replay/events')
  replayEvents(@Body() dto: ReplayEventsDto) {
    return this.adminService.replayEvents(dto.filter);
  }

  @Post('replay/dlq')
  replayDlq(@Body() dto: ReplayDlqDto) {
    return this.adminService.replayDlq(dto.messageIds);
  }

  @Get('metrics/summary')
  getMetricsSummary() {
    return this.adminService.getMetricsSummary();
  }
}
