import {
  betsSchema,
  esportsEventSchema,
  type BetResponse,
  type EsportsEventResponse,
  type PlaceBetInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const loadEvent = (id: string): Promise<EsportsEventResponse> =>
  apiRequest(`/esports/events/${id}`, { method: 'GET', schema: esportsEventSchema });

export const loadBets = (eventId: string): Promise<BetResponse[]> =>
  apiRequest(`/esports/bets?eventId=${eventId}`, { method: 'GET', schema: betsSchema });

/** Answers with all of the player's bets on the event. */
export const placeBet = (marketId: string, body: PlaceBetInput): Promise<BetResponse[]> =>
  apiRequest(`/esports/markets/${marketId}/bets`, { method: 'POST', body, schema: betsSchema });

export const cancelOffer = (betId: string): Promise<BetResponse[]> =>
  apiRequest(`/esports/bets/${betId}/offer`, { method: 'DELETE', schema: betsSchema });
