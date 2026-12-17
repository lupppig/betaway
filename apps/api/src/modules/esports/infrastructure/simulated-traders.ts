import { randomUUID } from 'node:crypto';
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { MINOR_UNITS, OUTCOMES, SHARE_PAYOUT, type Outcome } from '@betaway/contracts';
import { ENV, type Env } from '../../../config/env.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import { BettingService } from '../application/betting.service.js';
import { EsportsRepository } from '../application/esports.repository.js';
import { EventsService } from '../application/events.service.js';
import { EsportsError } from '../domain/esports-error.js';
import type { EsportsEvent, Market } from '../domain/event.js';

const USERNAME = 'simulated_traders';
const INTERVAL_MS = 3_000;
/** They rest when nobody has looked at the events for this long. */
const IDLE_MS = 10 * 60_000;
const LOW_BALANCE = 1_000_000 * MINOR_UNITS;
const TOP_UP = 10_000_000n * BigInt(MINOR_UNITS);
/** How far below their estimate the traders bid, and the stake at each step. */
const STEPS = [
  { margin: 2, stake: 4_000 },
  { margin: 5, stake: 9_000 },
];
/** Offers are replaced once the estimate has moved this far from them. */
const TOLERANCE = 2;

/**
 * Offers odds with test money during development, so that there is something to bet against
 * with nobody else online. They are one ordinary account that uses the order book like
 * everyone else. They never see results, and can win or lose. Never turn this on for real
 * money: Betaway would then be taking bets itself.
 */
@Injectable()
export class SimulatedTraders implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SimulatedTraders.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;
  private userId: string | undefined;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(EsportsRepository) private readonly esports: EsportsRepository,
    @Inject(EventsService) private readonly events: EventsService,
    @Inject(BettingService) private readonly betting: BettingService,
    @Inject(WalletService) private readonly wallet: WalletService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.env.SIMULATED_TRADERS === 'on') this.schedule();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.tick(new Date()).finally(() => this.schedule());
    }, INTERVAL_MS);
  }

  private async tick(now: Date): Promise<void> {
    if (now.getTime() - this.events.viewedAt.getTime() > IDLE_MS) return;
    try {
      await this.trade();
    } catch (error) {
      this.logger.error(`Simulated traders: ${error instanceof Error ? error.message : 'unknown'}`);
    }
  }

  /** Brings the offers on every event that can be bet on up to date, once. */
  async trade(): Promise<void> {
    const userId = (this.userId ??= await this.findAccount());
    const { available } = await this.wallet.get(userId);
    if (available < LOW_BALANCE) await this.wallet.deposit(randomUUID(), userId, TOP_UP);
    for (const event of await this.esports.unfinished()) {
      if (this.stopped) return;
      await this.quote(event, userId);
    }
  }

  private async quote(event: EsportsEvent, userId: string): Promise<void> {
    const offers = (await this.betting.bets(userId, event.id)).filter(({ offered }) => offered > 0);
    for (const market of event.markets) {
      if (market.status !== 'OPEN' || !isQuoted(event, market)) continue;
      const own = offers.filter(({ marketId }) => marketId === market.id);
      const wanted = quotesFor(chanceOf(event, market));
      const isCurrent =
        own.length === wanted.length &&
        wanted.every((quote) =>
          own.some(
            ({ outcome, price }) =>
              outcome === quote.outcome && Math.abs(price - quote.price) <= TOLERANCE,
          ),
        );
      if (isCurrent) continue;
      try {
        for (const { id } of own) await this.betting.cancel(id, userId);
        for (const quote of wanted) {
          await this.betting.place(market.id, userId, {
            ...quote,
            clientId: randomUUID(),
            keepOffer: true,
          });
        }
      } catch (error) {
        // The market closed or someone took an offer meanwhile. The next turn sees it.
        if (!(error instanceof EsportsError)) throw error;
      }
    }
  }

  private async findAccount(): Promise<string> {
    const { id } = await this.database.client.user.upsert({
      where: { username: USERNAME },
      update: {},
      // No password has this hash, so nobody can sign in to it.
      create: {
        username: USERNAME,
        displayName: 'Simulated traders',
        email: `${USERNAME}@betaway.invalid`,
        passwordHash: 'none',
      },
    });
    return id;
  }
}

/** The winner of the event, and the map being played or the first one. */
const isQuoted = ({ maps }: EsportsEvent, { map }: Market) =>
  map === 0 || map === Math.max(1, maps.length);

/** How likely the home side is to win the market, from 0 to 1, judged by the score alone. */
export function chanceOf(event: EsportsEvent, { map }: Market): number {
  // Different for each event, but not related to its result.
  const base = 0.4 + (parseInt(event.id.slice(-4), 16) / 0xffff) * 0.2;
  const current = event.maps.at(-1);
  const now =
    current && !current.winner
      ? clamp(base + (current.home - current.away) * 0.045 + (base - 0.5) * 0.2)
      : base;
  if (map > 0) return now;
  const needed = Math.floor(event.bestOf / 2) + 1;
  const won = (side: Outcome) => event.maps.filter(({ winner }) => winner === side).length;
  const winFrom = (home: number, away: number, chance: number): number => {
    if (home === 0) return 1;
    if (away === 0) return 0;
    return chance * winFrom(home - 1, away, base) + (1 - chance) * winFrom(home, away - 1, base);
  };
  return clamp(winFrom(needed - won('HOME'), needed - won('AWAY'), now));
}

const clamp = (chance: number) => Math.min(0.92, Math.max(0.08, chance));

function quotesFor(chance: number) {
  const home = Math.round(chance * SHARE_PAYOUT);
  return OUTCOMES.flatMap((outcome) =>
    STEPS.map(({ margin, stake }) => ({
      outcome,
      price: (outcome === 'HOME' ? home : SHARE_PAYOUT - home) - margin,
      stake: stake * MINOR_UNITS,
    })),
  );
}
