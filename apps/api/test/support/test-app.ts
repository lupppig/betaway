import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { EsportsFeed } from '../../src/modules/esports/application/esports-feed.js';
import type { FeedEvent } from '../../src/modules/esports/domain/event.js';
import { CryptoProvider } from '../../src/modules/crypto/application/crypto-provider.js';
import { SimulatedCryptoProvider } from '../../src/modules/crypto/infrastructure/simulated-crypto-provider.js';
import { PaymentProvider } from '../../src/modules/payments/application/payment-provider.js';
import { MockPaymentProvider } from '../../src/modules/payments/infrastructure/mock-payment-provider.js';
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

/** Reports only the events that a test gives it, and only when the test polls. */
export class FakeFeed extends EsportsFeed {
  events: FeedEvent[] = [];

  read(): Promise<FeedEvent[]> {
    return Promise.resolve(this.events);
  }
}

/**
 * The whole application on real PostgreSQL, Redis and LiveKit. Email and the feed are faked, and
 * payments and crypto deposits are simulated unless a test brings its own provider, whatever `.env` says.
 */
export async function startTestApp({
  payments = new MockPaymentProvider(),
  crypto = new SimulatedCryptoProvider(),
}: { payments?: PaymentProvider; crypto?: CryptoProvider } = {}) {
  const mailer = new FakeMailer();
  const feed = new FakeFeed();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .overrideProvider(EsportsFeed)
    .useValue(feed)
    .overrideProvider(PaymentProvider)
    .useValue(payments)
    .overrideProvider(CryptoProvider)
    .useValue(crypto)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
    rawBody: true,
  });
  configureApp(app);
  // One listening server for the whole file, so simultaneous requests really overlap.
  await app.listen(0, '127.0.0.1');

  const database = app.get(DatabaseService).client;
  const redis = app.get(RedisService).client;
  if (redis.status !== 'ready') await new Promise((resolve) => redis.once('ready', resolve));

  return {
    database,
    mailer,
    feed,
    redis,
    get: app.get.bind(app),
    http: () => request(app.getHttpServer()),
    url: () => app.getUrl(),
    close: () => app.close(),
    async reset() {
      mailer.sent.length = 0;
      feed.events = [];
      await database.betFill.deleteMany();
      await database.betOrder.deleteMany();
      await database.market.deleteMany();
      await database.esportsEvent.deleteMany();
      await database.room.deleteMany();
      await database.user.deleteMany();
      await database.report.deleteMany();
      await database.payment.deleteMany();
      await database.cryptoDeposit.deleteMany();
      await database.cryptoAddress.deleteMany();
      await database.ledgerEntry.deleteMany();
      await database.ledgerTransaction.deleteMany();
      await database.ledgerAccount.deleteMany();
      await redis.flushdb();
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
