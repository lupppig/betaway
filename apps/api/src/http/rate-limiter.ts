import { createHash } from 'node:crypto';
import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { RedisService } from '../infrastructure/redis/redis.service.js';
import { ApiException } from './api-exception.js';

export interface RateLimit {
  name: string;
  attempts: number;
  windowSeconds: number;
}

/** Counts attempts per key in Redis, so the limit holds across every API instance. */
@Injectable()
export class RateLimiter {
  private readonly logger = new Logger(RateLimiter.name);
  private readonly limiters = new Map<string, RateLimiterRedis>();

  constructor(@Inject(RedisService) private readonly redis: RedisService) {}

  /** Throws once the limit is passed. Refuses the request if Redis cannot answer. */
  async consume(limit: RateLimit, ...keyParts: string[]): Promise<void> {
    // Keys can contain email addresses, so Redis only ever sees a hash.
    const key = createHash('sha256').update(JSON.stringify(keyParts)).digest('base64url');
    try {
      await this.limiterFor(limit).consume(key);
    } catch (error) {
      if (error instanceof RateLimiterRes) {
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, {
          code: 'RATE_LIMITED',
          message: `Too many attempts. Try again in ${describeWait(error.msBeforeNext)}.`,
        });
      }
      this.logger.error(
        `Rate limiter failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new ServiceUnavailableException();
    }
  }

  private limiterFor(limit: RateLimit): RateLimiterRedis {
    let limiter = this.limiters.get(limit.name);
    if (!limiter) {
      limiter = new RateLimiterRedis({
        storeClient: this.redis.client,
        keyPrefix: `rate:${limit.name}`,
        points: limit.attempts,
        duration: limit.windowSeconds,
      });
      this.limiters.set(limit.name, limiter);
    }
    return limiter;
  }
}

function describeWait(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1_000);
  if (seconds < 60) return seconds === 1 ? '1 second' : `${seconds} seconds`;
  const minutes = Math.ceil(milliseconds / 60_000);
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}
