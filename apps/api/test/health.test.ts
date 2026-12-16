import 'reflect-metadata';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readinessReportSchema } from '@betaway/contracts';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { HealthModule } from '../src/health/health.module.js';
import { InfrastructureModule } from '../src/infrastructure/infrastructure.module.js';
import { ConfigModule } from '../src/config/config.module.js';
import { ENV } from '../src/config/env.js';
import { DatabaseService } from '../src/infrastructure/database/database.service.js';
import { RedisService } from '../src/infrastructure/redis/redis.service.js';

// The dependencies are faked here, so these tests need no running infrastructure.
const up = { ping: () => Promise.resolve() };
const down = { ping: () => Promise.reject(new Error('connection refused')) };

describe('health endpoints', () => {
  let app: INestApplication<Server>;

  async function start(database: typeof up, redis: typeof up) {
    const module = await Test.createTestingModule({
      imports: [ConfigModule, InfrastructureModule, HealthModule],
    })
      .overrideProvider(ENV)
      .useValue({})
      .overrideProvider(DatabaseService)
      .useValue(database)
      .overrideProvider(RedisService)
      .useValue(redis)
      .compile();
    app = module.createNestApplication<INestApplication<Server>>({ logger: false });
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(() => app.close());

  it('is ready when every dependency is up', async () => {
    const response = await (await start(up, up)).get('/health/ready').expect(200);
    expect(readinessReportSchema.parse(response.body)).toEqual({
      status: 'ready',
      dependencies: { database: 'up', redis: 'up' },
    });
  });

  it.each([
    ['database', down, up, { database: 'down', redis: 'up' }],
    ['redis', up, down, { database: 'up', redis: 'down' }],
  ])('returns 503 when %s is down', async (_name, database, redis, dependencies) => {
    const response = await (await start(database, redis)).get('/health/ready').expect(503);
    expect(readinessReportSchema.parse(response.body)).toEqual({
      status: 'unavailable',
      dependencies,
    });
  });

  it('stays live during a dependency outage', async () => {
    await (await start(down, down)).get('/health/live').expect(200, { status: 'ok' });
  });
});
