import {
  Injectable,
  ServiceUnavailableException,
  HttpException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosRequestConfig, AxiosResponse, isAxiosError } from 'axios';
import { CircuitBreakerService } from './circuit-breaker.service';

@Injectable()
export class DownstreamClient {
  constructor(
    private readonly config: ConfigService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async request<T>(
    service: string,
    config: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    if (!this.circuitBreaker.canRequest(service)) {
      throw new ServiceUnavailableException(`Circuit breaker open for ${service}`);
    }

    const timeout = this.config.get<number>('circuitBreaker.requestTimeoutMs', 10000);
    const headers = {
      ...config.headers,
      'X-Internal-Api-Key': this.config.get<string>('internalApiKey'),
    };

    try {
      const response = await axios.request<T>({ ...config, headers, timeout });
      this.circuitBreaker.recordSuccess(service);
      return response;
    } catch (error) {
      this.circuitBreaker.recordFailure(service);

      if (isAxiosError(error) && error.response) {
        throw new HttpException(error.response.data as Record<string, unknown>, error.response.status);
      }

      throw error;
    }
  }
}
