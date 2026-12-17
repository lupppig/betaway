import 'server-only';
import {
  betsSchema,
  esportsEventSchema,
  esportsEventsSchema,
  type BetResponse,
  type EsportsEventResponse,
  type EsportsEventsResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

export async function getEvents(): Promise<EsportsEventsResponse> {
  const response = await fetchApi('/esports/events');
  if (!response.ok) throw new Error(`Loading events failed with ${response.status}`);
  return esportsEventsSchema.parse(await response.json());
}

export async function getEvent(id: string): Promise<EsportsEventResponse | null> {
  const response = await fetchApi(`/esports/events/${encodeURIComponent(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading an event failed with ${response.status}`);
  return esportsEventSchema.parse(await response.json());
}

/** The player's own bets, newest first. */
export async function getBets(eventId?: string): Promise<BetResponse[]> {
  const response = await fetchApi(`/esports/bets${eventId ? `?eventId=${eventId}` : ''}`);
  if (!response.ok) throw new Error(`Loading bets failed with ${response.status}`);
  return betsSchema.parse(await response.json());
}
