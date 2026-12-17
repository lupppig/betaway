import type { EsportsEventResponse, EsportsGame, Outcome } from '@betaway/contracts';

export const GAME_NAMES: Record<EsportsGame, string> = {
  CS2: 'CS2',
  VALORANT: 'Valorant',
  DOTA_2: 'Dota 2',
  LEAGUE_OF_LEGENDS: 'League of Legends',
};

export const marketName = (map: number): string =>
  map === 0 ? 'Match winner' : `Map ${map} winner`;

export const teamOf = (
  { home, away }: Pick<EsportsEventResponse, 'home' | 'away'>,
  outcome: Outcome,
): string => (outcome === 'HOME' ? home : away);

/** Maps won so far. */
export const mapsWon = ({ maps }: EsportsEventResponse, side: Outcome): number =>
  maps.filter(({ winner }) => winner === side).length;

export const opposite = (outcome: Outcome): Outcome => (outcome === 'HOME' ? 'AWAY' : 'HOME');
