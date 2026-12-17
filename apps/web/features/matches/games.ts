import {
  CLOCK_INCREMENT_SECONDS,
  LUDO_MAX_MISSED_TURNS,
  LUDO_TURN_SECONDS,
  type Game,
  type LobbyGameResponse,
  type MatchResponse,
} from '@betaway/contracts';
import { formatMoney } from '@/lib/money';

interface GameText {
  name: string;
  rules: string;
}

const MOST_POINTS = 'The most points after the last round wins.';
const CLOCKS = `Each move adds ${CLOCK_INCREMENT_SECONDS} seconds to your clock. If it runs out, you lose.`;

export const GAME_TEXT: Record<Game, GameText> = {
  ROCK_PAPER_SCISSORS: {
    name: 'Rock-paper-scissors',
    rules: `Score 1 point for every player you beat in a round. ${MOST_POINTS}`,
  },
  DICE_DUEL: {
    name: 'Dice duel',
    rules: `Everyone rolls two dice. The highest total in a round scores 1 point. ${MOST_POINTS}`,
  },
  CHESS: {
    name: 'Chess',
    rules: `For 2 players. Checkmate wins. ${CLOCKS} It is a draw instead if your opponent has only a king, or a king and one bishop or knight. A draw returns both stakes.`,
  },
  CHECKERS: {
    name: 'Checkers',
    rules: `For 2 players, on 64 squares. You must capture when you can. Take every piece or block them all to win. ${CLOCKS} A draw returns both stakes.`,
  },
  LUDO: {
    name: 'Ludo',
    rules: `For 2 to 4 players. Roll a six to leave the yard. A six or a capture gives another roll, but a third six in a row ends your turn. The first player with all four tokens home wins, and the others are placed by steps taken. You have ${LUDO_TURN_SECONDS} seconds to roll or move, and missing ${LUDO_MAX_MISSED_TURNS} turns in a row puts you out.`,
  },
};

/** What a player does in a round: before it, while waiting for it, and after it. */
export const ROUND_TEXT = {
  ROCK_PAPER_SCISSORS: { waiting: 'Choosing…', done: 'Has chosen', missed: 'No choice' },
  DICE_DUEL: { waiting: 'Yet to roll', done: 'Has rolled', missed: 'No roll' },
};

export const roundText = (game: Game) =>
  game === 'DICE_DUEL' ? ROUND_TEXT.DICE_DUEL : ROUND_TEXT.ROCK_PAPER_SCISSORS;

/** The message that goes with a shared challenge. */
export const challengeText = ({
  game,
  stake,
  seats,
}: Pick<LobbyGameResponse, 'game' | 'stake'> & { seats: number | null }): string =>
  `Play me at ${GAME_TEXT[game].name.toLowerCase()} on Betaway. Stake ${formatMoney(stake)} of test money, winner takes ${formatMoney(stake * (seats ?? 2))}.`;

/** How long a match lasts, such as "of 3 rounds". Empty if only the game decides. */
export function lengthText({ totalRounds, clockMinutes }: MatchResponse): string {
  if (totalRounds !== null) return ` of ${totalRounds} rounds`;
  return clockMinutes !== null ? ` with ${clockMinutes} minutes each` : '';
}

/** A player's score as that game counts it. */
export function scoreText(game: Game, score: number, drawn: boolean): string {
  if (drawn) return '½';
  return game === 'LUDO' ? `${score} ${score === 1 ? 'step' : 'steps'}` : String(score);
}
