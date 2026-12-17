import { Inject, Injectable } from '@nestjs/common';
import { sharesFor, type BetResponse, type PlaceBetInput } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import { EsportsError } from '../domain/esports-error.js';
import { acceptsBets } from '../domain/event.js';
import { costOf, matchOffers, opposite, otherSide, type Fill } from '../domain/order-book.js';
import { EsportsChannel } from './esports-channel.js';
import { EsportsRepository } from './esports.repository.js';
import { EventsService } from './events.service.js';
import { toBetResponse } from './esports.response.js';
import { TurnQueue } from './turn-queue.js';

/** Offers to read at a time while matching. */
const BATCH_SIZE = 100;
const BET_LIMIT = 50;

/**
 * People bet against each other, never against Betaway. The stakes of both sides are in the
 * market's pot from the moment they are offered until the market is decided.
 */
@Injectable()
export class BettingService {
  private readonly turns = new TurnQueue();

  constructor(
    @Inject(EsportsRepository) private readonly esports: EsportsRepository,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(EsportsChannel) private readonly channel: EsportsChannel,
    @Inject(EventsService) private readonly events: EventsService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  async place(marketId: string, userId: string, input: PlaceBetInput): Promise<BetResponse[]> {
    const { clientId, outcome, price, keepOffer } = input;
    // Before the transaction, because a first visit takes a lock that every new player needs.
    await this.wallet.open(userId);
    const placed = await this.inTurn(marketId, async () => {
      const found = await this.esports.lockEventOf(marketId);
      if (!found) throw new EsportsError('MARKET_NOT_FOUND');
      const { event, market } = found;
      // The same request again. The lock makes it wait for the first one.
      if (await this.esports.findByClientId(userId, clientId)) return { event, others: [] };
      if (market.status !== 'OPEN' || !acceptsBets(event, new Date())) {
        throw new EsportsError('MARKET_CLOSED');
      }

      const other = opposite(outcome);
      const minPrice = otherSide(price);
      // Nobody can bet against themselves.
      if (await this.esports.hasOffer(userId, marketId, other, minPrice)) {
        throw new EsportsError('OWN_OFFER');
      }
      const shares = sharesFor(input.stake, price);
      const { fills, left } = await this.match(marketId, other, minPrice, { price, shares });
      if (fills.length === 0 && !keepOffer) throw new EsportsError('ODDS_CHANGED');

      const open = keepOffer ? left : 0;
      const id = await this.esports.place({
        marketId,
        userId,
        clientId,
        outcome,
        price,
        open,
        fills,
      });
      // The stakes of the matched offers are in the pot already.
      const amount = costOf(fills) + BigInt(open) * BigInt(price);
      await this.wallet.holdStakes(marketId, `bet:${id}`, [{ userId, amount }]);
      await this.esports.touch(event.id);
      return { event, others: fills.map(({ offer }) => offer.userId) };
    });
    await this.events.publish(placed.event.id);
    this.channel.betsChanged([userId, ...placed.others]);
    return this.bets(userId, placed.event.id);
  }

  /** Takes back the part of a bet that nobody has matched. */
  async cancel(orderId: string, userId: string): Promise<BetResponse[]> {
    const unlocked = await this.esports.findOrder(orderId);
    if (unlocked?.userId !== userId) throw new EsportsError('BET_NOT_FOUND');
    const eventId = await this.inTurn(unlocked.marketId, async () => {
      const found = await this.esports.lockEventOf(unlocked.marketId);
      // Read again, because it may have been matched while waiting for the lock.
      const order = await this.esports.findOrder(orderId);
      if (!found || !order || order.open === 0) throw new EsportsError('NOTHING_TO_CANCEL');
      await this.esports.closeOffers(order.marketId, orderId);
      const amount = BigInt(order.open) * BigInt(order.price);
      await this.wallet.payOut(order.marketId, `bet:${orderId}:cancel`, 'RETURN', [
        { userId, amount },
      ]);
      await this.esports.touch(found.event.id);
      return found.event.id;
    });
    await this.events.publish(eventId);
    this.channel.betsChanged([userId]);
    return this.bets(userId, eventId);
  }

  async bets(userId: string, eventId?: string): Promise<BetResponse[]> {
    return (await this.esports.orders(userId, eventId, BET_LIMIT)).map(toBetResponse);
  }

  private inTurn<T>(marketId: string, work: () => Promise<T>): Promise<T> {
    return this.turns.run(marketId, () => this.work.transaction(work));
  }

  private async match(
    marketId: string,
    outcome: 'HOME' | 'AWAY',
    minPrice: number,
    wanted: { price: number; shares: number },
  ): Promise<{ fills: Fill[]; left: number }> {
    // Most bets need only the first few offers, so the whole book is never loaded.
    for (let limit = BATCH_SIZE; ; limit *= 4) {
      const offers = await this.esports.offers(marketId, outcome, minPrice, limit);
      const result = matchOffers(wanted, offers);
      if (result.left === 0 || offers.length < limit) return result;
    }
  }
}
