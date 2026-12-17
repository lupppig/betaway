import {
  matchViewSchema,
  type ChooseInput,
  type MatchViewResponse,
  type OpenMatchInput,
  type RespondToMatchInput,
  type RollInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

const schema = matchViewSchema;

export const getLatestMatch = (roomId: string): Promise<MatchViewResponse> =>
  apiRequest(`/rooms/${roomId}/matches/latest`, { method: 'GET', schema });

export const openMatch = (roomId: string, body: OpenMatchInput): Promise<MatchViewResponse> =>
  apiRequest(`/rooms/${roomId}/matches`, { method: 'POST', body, schema });

export const respondToMatch = (
  matchId: string,
  body: RespondToMatchInput,
): Promise<MatchViewResponse> =>
  apiRequest(`/matches/${matchId}/responses`, { method: 'POST', body, schema });

export const startMatch = (matchId: string): Promise<MatchViewResponse> =>
  apiRequest(`/matches/${matchId}/start`, { method: 'POST', schema });

export const cancelMatch = (matchId: string): Promise<MatchViewResponse> =>
  apiRequest(`/matches/${matchId}`, { method: 'DELETE', schema });

export const choose = (matchId: string, body: ChooseInput): Promise<MatchViewResponse> =>
  apiRequest(`/matches/${matchId}/choices`, { method: 'POST', body, schema });

export const rollDice = (matchId: string, body: RollInput): Promise<MatchViewResponse> =>
  apiRequest(`/matches/${matchId}/rolls`, { method: 'POST', body, schema });
