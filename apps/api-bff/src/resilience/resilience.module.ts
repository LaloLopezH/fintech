import { Global, Module } from '@nestjs/common';
import { CircuitBreakerService } from './circuit-breaker.service';
import { DownstreamClient } from './downstream.client';

@Global()
@Module({
  providers: [CircuitBreakerService, DownstreamClient],
  exports: [CircuitBreakerService, DownstreamClient],
})
export class ResilienceModule {}
