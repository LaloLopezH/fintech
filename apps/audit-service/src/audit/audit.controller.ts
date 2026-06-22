import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';

@Controller('internal/audit')
@UseGuards(InternalApiKeyGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('verify-chain')
  verifyChain() {
    return this.auditService.verifyChain();
  }
}
