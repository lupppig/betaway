import { EsportsFeed } from '../application/esports-feed.js';
import type { EsportsEvent, FeedEvent } from '../domain/event.js';

/** Long after any match would have ended. */
const ORPHAN_AFTER_MS = 6 * 3_600_000;

/**
 * Ends the events that no feed in use reports any more, such as Sportmonks matches after its
 * token is removed, or events saved by a feed that no longer exists. Nothing would ever report
 * them again, so their bets would wait for ever. Once they would long have ended, they are
 * cancelled and every stake is returned. It never reports anything else.
 */
export class UnclaimedEvents extends EsportsFeed {
  /** `isClaimed` tells whether a feed in use reports the event with this external ID. */
  constructor(private readonly isClaimed: (externalId: string) => boolean) {
    super();
  }

  read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]> {
    return Promise.resolve(
      unfinished
        .filter(
          (event) =>
            !this.isClaimed(event.externalId) &&
            now.getTime() - event.startsAt.getTime() > ORPHAN_AFTER_MS,
        )
        .map((event): FeedEvent => ({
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
        })),
    );
  }
}
