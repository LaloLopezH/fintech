import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { InternalApiGuard } from '../common/internal-api.guard';
import { ReconcileService } from './reconcile.service';
import { ReplayOutboxFilter, ReplayOutboxService } from './replay-outbox.service';

@Controller('internal')
@UseGuards(InternalApiGuard)
export class OperationsController {
  constructor(
    private readonly reconcileService: ReconcileService,
    private readonly replayOutboxService: ReplayOutboxService,
  ) {}

  @Post('reconcile')
  reconcile() {
    return this.reconcileService.run();
  }

  @Post('replay/outbox')
  replayOutbox(@Body() filter?: ReplayOutboxFilter) {
    return this.replayOutboxService.replay(filter);
  }
}
