import 'server-only';
import { lobbySchema, type LobbyResponse } from '@betaway/contracts';
import { cache } from 'react';
import { fetchApi } from '@/lib/api-server';

/** Public games. Asks the API once per page render, because the navigation counts them too. */
export const getLobby = cache(async (): Promise<LobbyResponse> => {
  const response = await fetchApi('/lobby');
  if (!response.ok) throw new Error(`Loading the lobby failed with ${response.status}`);
  return lobbySchema.parse(await response.json());
});
