import 'server-only';
import { matchViewSchema, type MatchViewResponse } from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** The room's open match, or the last one played. Call this only for a room that exists. */
export async function getLatestMatch(roomId: string): Promise<MatchViewResponse> {
  const response = await fetchApi(`/rooms/${roomId}/matches/latest`);
  // The room can close between loading it and loading its match.
  if (response.status === 404) return { match: null, yourChoice: null };
  if (!response.ok) throw new Error(`Loading a match failed with ${response.status}`);
  return matchViewSchema.parse(await response.json());
}
