import type { EsportsEvent, FeedEvent } from '../domain/event.js';

/**
 * Where events, scores and results come from. A real one wraps a data company's API. Results
 * decide who is paid, so it must be one that the company guarantees for betting.
 */
export abstract class EsportsFeed {
  /** Whether the events are invented. Screens must say so. */
  abstract readonly simulated: boolean;
  /**
   * Every event that is live or starts soon, as it is now. It must also report each event in
   * `unfinished`, however old, because bets on it wait for a result. One that will never
   * have a result is cancelled.
   */
  abstract read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]>;
}
