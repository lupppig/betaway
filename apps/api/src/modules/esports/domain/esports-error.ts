export type EsportsErrorCode =
  | 'EVENT_NOT_FOUND'
  | 'MARKET_NOT_FOUND'
  | 'MARKET_CLOSED'
  | 'ODDS_CHANGED'
  | 'OWN_OFFER'
  | 'BET_NOT_FOUND'
  | 'NOTHING_TO_CANCEL';

export class EsportsError extends Error {
  constructor(readonly code: EsportsErrorCode) {
    super(code);
  }
}
