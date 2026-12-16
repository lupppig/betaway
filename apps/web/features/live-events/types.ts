export interface Competitor {
  name: string;
  /** Null until the event starts. */
  score: number | null;
  /** Decimal odds in the match winner market, as text so that they are shown as given. */
  odds: string;
}

export interface LiveEvent {
  id: string;
  sport: string;
  competition: string;
  status: 'live' | 'upcoming' | 'finished';
  /** Where the event is now, such as "67 min", "Today, 20:00" or "Full time". */
  clock: string;
  home: Competitor;
  away: Competitor;
  market: 'open' | 'suspended' | 'closed';
  timeline: { at: string; text: string }[];
}
