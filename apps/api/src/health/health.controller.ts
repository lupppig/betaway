import { Controller, Get, HttpStatus, Inject, Logger, Res } from '@nestjs/common';
import type { DependencyStatus, ReadinessReport } from '@betaway/contracts';
import type { Response } from 'express';
import { DatabaseService } from '../infrastructure/database/database.service.js';
import { RedisService } from '../infrastructure/redis/redis.service.js';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(RedisService) private readonly redis: RedisService,
  ) {}

  /** The process is running. Checks no dependencies, so an outage does not cause restarts. */
  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  /** This instance can serve traffic. Load balancers should use this one. */
  @Get('ready')
  async ready(@Res({ passthrough: true }) response: Response): Promise<ReadinessReport> {
    const [database, redis] = await Promise.all([
      this.check('database', () => this.database.ping()),
      this.check('redis', () => this.redis.ping()),
    ]);
    const ready = database === 'up' && redis === 'up';
    if (!ready) response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: ready ? 'ready' : 'unavailable', dependencies: { database, redis } };
  }

  private async check(name: string, ping: () => Promise<void>): Promise<DependencyStatus> {
    try {
      await ping();
      return 'up';
    } catch (error) {
      this.logger.warn(`${name} is down: ${error instanceof Error ? error.message : 'unknown'}`);
      return 'down';
    }
  }
}
