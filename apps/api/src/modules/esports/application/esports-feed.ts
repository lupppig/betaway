import type { EsportsEvent, FeedEvent } from '../domain/event.js';

/**
 * Where events, scores and results come from. A real one wraps a data company's API. Results
 * decide who is paid, so it must be one that the company guarantees for betting.
 */
export abstract class EsportsFeed {
  /**
   * Every event that is live or starts soon, as it is now. It must also report each event in
   * `unfinished`, however old, because bets on it wait for a result. One that will never
   * have a result is cancelled. Events that another feed reports must be left alone.
   */
  abstract read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]>;
}
