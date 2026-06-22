import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { CORRELATION_ID_HEADER } from '@fintech/shared-kernel';
import { DomainException } from '../domain/exceptions/domain.exceptions';

@Catch()
export class Rfc7807ExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const correlationId =
      (request.headers[CORRELATION_ID_HEADER] as string | undefined)
      ?? (request as Request & { correlationId?: string }).correlationId;

    if (exception instanceof DomainException) {
      response.status(exception.httpStatus).json({
        type: exception.errorType,
        title: this.titleForStatus(exception.httpStatus),
        status: exception.httpStatus,
        detail: exception.message,
        instance: request.url,
        correlationId,
        ...exception.metadata,
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const detail =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as { message?: string | string[] })?.message ?? exception.message;

      response.status(status).json({
        type: this.typeForHttpException(status),
        title: this.titleForStatus(status),
        status,
        detail: Array.isArray(detail) ? detail.join('; ') : detail,
        instance: request.url,
        correlationId,
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      type: 'internal_server_error',
      title: 'Internal Server Error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'An unexpected error occurred',
      instance: request.url,
      correlationId,
    });
  }

  private titleForStatus(status: number): string {
    return HttpStatus[status] ?? 'Error';
  }

  private typeForHttpException(status: number): string {
    const map: Record<number, string> = {
      [HttpStatus.BAD_REQUEST]: 'bad_request',
      [HttpStatus.UNAUTHORIZED]: 'unauthorized',
      [HttpStatus.FORBIDDEN]: 'forbidden',
      [HttpStatus.NOT_FOUND]: 'not_found',
      [HttpStatus.CONFLICT]: 'idempotency_conflict',
      [HttpStatus.UNPROCESSABLE_ENTITY]: 'business_error',
      [HttpStatus.TOO_MANY_REQUESTS]: 'rate_limit_exceeded',
    };
    return map[status] ?? 'error';
  }
}
