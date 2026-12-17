import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { DatabaseService } from '../../src/infrastructure/database/database.service.js';
import { Mailer, type Mail } from '../../src/infrastructure/mail/mailer.js';
import { RedisService } from '../../src/infrastructure/redis/redis.service.js';

class FakeMailer extends Mailer {
  readonly sent: Mail[] = [];

  send(mail: Mail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }
}

/** The whole application on real PostgreSQL, Redis and LiveKit. Only email delivery is faked. */
export async function startTestApp() {
  const mailer = new FakeMailer();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  // One listening server for the whole file, so simultaneous requests really overlap.
  await app.listen(0, '127.0.0.1');

  const database = app.get(DatabaseService).client;
  const redis = app.get(RedisService).client;
  if (redis.status !== 'ready') await new Promise((resolve) => redis.once('ready', resolve));

  return {
    database,
    mailer,
    redis,
    get: app.get.bind(app),
    http: () => request(app.getHttpServer()),
    url: () => app.getUrl(),
    close: () => app.close(),
    async reset() {
      mailer.sent.length = 0;
      await database.room.deleteMany();
      await database.user.deleteMany();
      await database.payment.deleteMany();
      await database.ledgerEntry.deleteMany();
      await database.ledgerTransaction.deleteMany();
      await database.ledgerAccount.deleteMany();
      await redis.flushdb();
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
