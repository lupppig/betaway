// The API for the browser tests: the built application, with football from the test fixtures
// below instead of Sportmonks. It is test code, and is never part of the application. It uses
// its own database and Redis index, so the fixtures never reach the development data.
//
// Run with `pnpm --filter @betaway/api e2e:server`, which builds the API first.
import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
import { Test } from '@nestjs/testing';

const envFile = new URL('../../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const withPath = (value, path) => {
  if (!value) throw new Error('Copy .env.example to .env before running the browser tests.');
  const url = new URL(value);
  url.pathname = path;
  return url.toString();
};
process.env.DATABASE_URL = withPath(process.env.DATABASE_URL, '/betaway_e2e');
process.env.REDIS_URL = withPath(process.env.REDIS_URL, '/2');
// Creates the database if needed and applies the migrations.
execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  cwd: new URL('..', import.meta.url),
  stdio: 'inherit',
});

const { AppModule } = await import('../dist/app.module.js');
const { configureApp } = await import('../dist/configure-app.js');
const { ENV } = await import('../dist/config/env.js');
const { EsportsFeed } = await import('../dist/modules/esports/application/esports-feed.js');

const PREFIX = 'e2e:';
const bootedAt = Date.now();
/** Test fixtures: invented clubs, labelled as such, for the browser tests only. */
const CLUBS = [
  ['Test Fixture Rovers', 'Test Fixture City'],
  ['Test Fixture United', 'Test Fixture Athletic'],
  ['Test Fixture Wanderers', 'Test Fixture Town'],
  ['Test Fixture Albion', 'Test Fixture County'],
  ['Test Fixture Rangers', 'Test Fixture Villa'],
  ['Test Fixture Harriers', 'Test Fixture Borough'],
];

/**
 * Upcoming matches that start a day after the server, so that they stay open for betting
 * through every test. Each start of the server has new ones, so that no test finds offers
 * from a run before. The ones from before are cancelled, which returns their stakes.
 */
class FixtureFeed extends EsportsFeed {
  events = CLUBS.map(([home, away], index) => ({
    externalId: `${PREFIX}${bootedAt}:${index}`,
    game: 'FOOTBALL',
    tournament: 'Browser test fixtures',
    home,
    away,
    bestOf: 1,
    startsAt: new Date(bootedAt + 24 * 3_600_000 + index * 15 * 60_000),
    status: 'UPCOMING',
    maps: [],
    clock: null,
    suspended: false,
  }));

  read(_now, unfinished) {
    const current = new Set(this.events.map(({ externalId }) => externalId));
    const older = unfinished
      .filter(({ externalId }) => externalId.startsWith(PREFIX) && !current.has(externalId))
      .map((event) => ({
        externalId: event.externalId,
        game: event.game,
        tournament: event.tournament,
        home: event.home,
        away: event.away,
        bestOf: event.bestOf,
        startsAt: event.startsAt,
        status: 'CANCELLED',
        maps: event.maps,
        clock: event.clock,
        suspended: false,
      }));
    return Promise.resolve([...this.events, ...older]);
  }
}

const module = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(EsportsFeed)
  .useValue(new FixtureFeed())
  .compile();
// Paystack signs the exact body of a webhook, so the unparsed body is kept too.
const app = module.createNestApplication({ rawBody: true });
configureApp(app);
app.enableShutdownHooks();
await app.listen(app.get(ENV).API_PORT);
