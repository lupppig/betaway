import type { BoardRules, BoardState } from './board.js';
import { checkers, checkersRules } from './checkers.js';
import { chess, chessRules } from './chess.js';
import { diceDuel, type Roll } from './dice-duel.js';
import type { GameEngine } from './game-engine.js';
import { ludo, type LudoState } from './ludo.js';
import { rockPaperScissors, type Choice } from './rock-paper-scissors.js';
import type { RoundsState } from './rounds.js';

export type Game = 'ROCK_PAPER_SCISSORS' | 'DICE_DUEL' | 'CHESS' | 'CHECKERS' | 'LUDO';
export type PlayState = RoundsState<Choice> | RoundsState<Roll> | BoardState | LudoState;

/** Every game. A match's game never changes, so an engine only sees its own states. */
export const ENGINES = {
  ROCK_PAPER_SCISSORS: rockPaperScissors,
  DICE_DUEL: diceDuel,
  CHESS: chess,
  CHECKERS: checkers,
  LUDO: ludo,
} as unknown as Record<Game, GameEngine<PlayState>>;

/** The rules behind a board, for showing its pieces and legal moves. */
export const BOARD_RULES: Partial<Record<Game, BoardRules>> = {
  CHESS: chessRules,
  CHECKERS: checkersRules,
};
