import 'server-only';
import {
  challengeSchema,
  lobbySchema,
  type ChallengeResponse,
  type LobbyResponse,
} from '@betaway/contracts';
import { cache } from 'react';
import { fetchApi } from '@/lib/api-server';

/** Public games. Asks the API once per page render, because the navigation counts them too. */
export const getLobby = cache(async (): Promise<LobbyResponse> => {
  const response = await fetchApi('/lobby');
  if (!response.ok) throw new Error(`Loading the lobby failed with ${response.status}`);
  return lobbySchema.parse(await response.json());
});

/** The challenge that a link leads to. Null if there is none. */
export const getChallenge = cache(async (id: string): Promise<ChallengeResponse | null> => {
  const response = await fetchApi(`/lobby/challenges/${encodeURIComponent(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading a challenge failed with ${response.status}`);
  return challengeSchema.parse(await response.json());
});
