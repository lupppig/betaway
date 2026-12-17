import {
  joinedGameSchema,
  type JoinedGameResponse,
  type PostChallengeInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const postChallenge = (body: PostChallengeInput): Promise<JoinedGameResponse> =>
  apiRequest('/lobby/challenges', { method: 'POST', body, schema: joinedGameSchema });

export const takeChallenge = (id: string): Promise<JoinedGameResponse> =>
  apiRequest(`/lobby/challenges/${id}/seats`, { method: 'POST', schema: joinedGameSchema });
