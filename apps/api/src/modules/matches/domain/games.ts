import { diceDuel, type Roll } from './dice-duel.js';
import type { GameEngine } from './game-engine.js';
import { rockPaperScissors, type Choice } from './rock-paper-scissors.js';
import type { RoundsState } from './rounds.js';

export type Game = 'ROCK_PAPER_SCISSORS' | 'DICE_DUEL';
export type Move = Choice | Roll;
export type PlayState = RoundsState<Move>;

/** Every game. A match's game never changes, so an engine only sees its own moves. */
export const ENGINES: Record<
  Game,
  GameEngine<PlayState, { turn: number; move: Move }, { totalRounds: number }>
> = { ROCK_PAPER_SCISSORS: rockPaperScissors, DICE_DUEL: diceDuel };
