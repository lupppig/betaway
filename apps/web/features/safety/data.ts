import 'server-only';
import { blockedPlayersSchema, type BlockedPlayersResponse } from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** The players the signed-in user blocked, by alias. */
export async function getBlockedPlayers(): Promise<BlockedPlayersResponse> {
  const response = await fetchApi('/blocks');
  if (!response.ok) throw new Error(`Loading blocked players failed with ${response.status}`);
  return blockedPlayersSchema.parse(await response.json());
}
