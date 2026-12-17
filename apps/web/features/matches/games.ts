import type { Game } from '@betaway/contracts';

interface GameText {
  name: string;
  rules: string;
  /** What a player does in a round: before it, while waiting for it, and after it. */
  move: { waiting: string; done: string; missed: string };
}

export const GAME_TEXT: Record<Game, GameText> = {
  ROCK_PAPER_SCISSORS: {
    name: 'Rock-paper-scissors',
    rules: 'Score 1 point for every player you beat in a round.',
    move: { waiting: 'Choosing…', done: 'Has chosen', missed: 'No choice' },
  },
  DICE_DUEL: {
    name: 'Dice duel',
    rules: 'Everyone rolls two dice. The highest total in a round scores 1 point.',
    move: { waiting: 'Yet to roll', done: 'Has rolled', missed: 'No roll' },
  },
};
