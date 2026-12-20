import type {
  BetResponse,
  EsportsEventResponse,
  EventGame,
  MarketResponse,
  Outcome,
} from '@betaway/contracts';

export const GAME_NAMES: Record<EventGame, string> = {
  FOOTBALL: 'Football',
  CS2: 'CS2',
  VALORANT: 'Valorant',
  DOTA_2: 'Dota 2',
  LEAGUE_OF_LEGENDS: 'League of Legends',
};

type Teams = Pick<EsportsEventResponse, 'home' | 'away'>;
type Question = Pick<MarketResponse | BetResponse, 'kind' | 'map'>;

export const teamOf = ({ home, away }: Teams, outcome: Outcome): string =>
  outcome === 'HOME' ? home : away;

export function marketName({ home, away }: Teams, { kind, map }: Question): string {
  switch (kind) {
    case 'WINNER':
      return map === 0 ? 'Match winner' : `Map ${map} winner`;
    case 'HOME_WIN':
      return `${home} to win`;
    case 'DRAW':
      return 'Draw';
    case 'AWAY_WIN':
      return `${away} to win`;
    case 'OVER_2_5':
      return 'Total goals';
    case 'BOTH_SCORE':
      return 'Both teams to score';
  }
}

/** An answer beside the name of its market. */
export function answerName(teams: Teams, { kind }: Question, outcome: Outcome): string {
  if (kind === 'WINNER') return teamOf(teams, outcome);
  if (kind === 'OVER_2_5') return outcome === 'HOME' ? 'Over 2.5' : 'Under 2.5';
  return outcome === 'HOME' ? 'Yes' : 'No';
}

/** An answer that can stand alone, as on the slip. */
export function selectionName(teams: Teams, question: Question, outcome: Outcome): string {
  const yes = outcome === 'HOME';
  switch (question.kind) {
    case 'WINNER':
      return teamOf(teams, outcome);
    case 'HOME_WIN':
    case 'AWAY_WIN': {
      const team = question.kind === 'HOME_WIN' ? teams.home : teams.away;
      return yes ? `${team} to win` : `${team} not to win`;
    }
    case 'DRAW':
      return yes ? 'Draw' : 'No draw';
    case 'OVER_2_5':
      return yes ? 'Over 2.5 goals' : 'Under 2.5 goals';
    case 'BOTH_SCORE':
      return yes ? 'Both teams to score' : 'Both teams not to score';
  }
}

/** The team that a question is about. Null if it is about both. */
export function sideOf({ kind }: Question, outcome: Outcome): Outcome | null {
  if (kind === 'WINNER') return outcome;
  return kind === 'HOME_WIN' ? 'HOME' : kind === 'AWAY_WIN' ? 'AWAY' : null;
}

/** The markets to show in a list: one with two sides, or the three results of a football match. */
export function mainMarkets({ game, markets }: EsportsEventResponse): MarketResponse[] {
  return markets.slice(0, game === 'FOOTBALL' ? 3 : 1);
}

/** Maps won so far, or goals. */
export function scoreOf({ game, maps }: EsportsEventResponse, side: Outcome): number {
  if (game === 'FOOTBALL') return maps[0]?.[side === 'HOME' ? 'home' : 'away'] ?? 0;
  return maps.filter(({ winner }) => winner === side).length;
}

/** The team that lost, once the event is over. Nobody loses a draw. */
export function isLoser(event: EsportsEventResponse, side: Outcome): boolean {
  if (event.status !== 'FINISHED') return false;
  return scoreOf(event, side) < scoreOf(event, side === 'HOME' ? 'AWAY' : 'HOME');
}

/** The time of a football match, such as "45+2'". */
export function clockText({ clock }: EsportsEventResponse): string {
  if (!clock) return 'Starting';
  if (clock.isBreak) return 'Half-time';
  return `${clock.minute}${clock.added > 0 ? `+${clock.added}` : ''}'`;
}

export const opposite = (outcome: Outcome): Outcome => (outcome === 'HOME' ? 'AWAY' : 'HOME');

/** Three letters for a team, as a score graphic shows it. The full name is always given too. */
export function teamCode(team: string): string {
  const words = team.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const letters = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, '');
  if (words.length >= 3)
    return words
      .slice(0, 3)
      .map((word) => letters(word)[0])
      .join('')
      .toUpperCase();
  if (words.length === 2) {
    return (letters(words[0]!).slice(0, 2) + letters(words[1]!)[0]).toUpperCase();
  }
  return letters(words[0] ?? team)
    .slice(0, 3)
    .toUpperCase();
}
