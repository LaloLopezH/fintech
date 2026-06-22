import {
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';

export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
export const IDEMPOTENCY_SCOPE_KEY = 'idempotencyScope';

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle();
  }
}

export function requireIdempotencyKey(idempotencyKey?: string): string {
  if (!idempotencyKey?.trim()) {
    throw new ConflictException('Idempotency-Key header is required');
  }
  return idempotencyKey.trim();
}
