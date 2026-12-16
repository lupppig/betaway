import type { GameEngine, GameOutcome } from './game-engine.js';

export type Choice = 'ROCK' | 'PAPER' | 'SCISSORS';

const BEATS: Record<Choice, Choice> = { ROCK: 'SCISSORS', PAPER: 'ROCK', SCISSORS: 'PAPER' };

/** The match is abandoned when nobody chooses this many times in a row. */
const MAX_VOID_TURNS = 2;

export interface RoundResult {
  round: number;
  tieBreak: boolean;
  void: boolean;
  choices: { playerId: string; choice: Choice | null; points: number }[];
}

export interface RockPaperScissorsState {
  totalRounds: number;
  /** Counts every attempt, including rounds that are played again. */
  turn: number;
  round: number;
  /** Who plays this round: everyone, or only the tied players in a tie-break. */
  contenders: string[];
  /** Secret until the round ends. */
  choices: Record<string, Choice>;
  scores: Record<string, number>;
  voidTurns: number;
  lastRound: RoundResult | null;
  outcome: GameOutcome | null;
}

export interface RockPaperScissorsMove {
  turn: number;
  choice: Choice;
}

/**
 * Each player scores a point for every opponent they beat in the round. After the last
 * round, players tied for first play tie-breaks until one leads.
 */
export const rockPaperScissors: GameEngine<
  RockPaperScissorsState,
  RockPaperScissorsMove,
  { totalRounds: number }
> = {
  start: (playerIds, { totalRounds }) => ({
    totalRounds,
    turn: 1,
    round: 1,
    contenders: playerIds,
    choices: {},
    scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
    voidTurns: 0,
    lastRound: null,
    outcome: null,
  }),

  move(state, playerId, { turn, choice }) {
    if (state.outcome || turn !== state.turn) return { refused: 'MATCH_CHANGED' };
    if (!state.contenders.includes(playerId)) return { refused: 'NOT_YOUR_TURN' };
    if (state.choices[playerId]) return { refused: 'ALREADY_CHOSEN' };

    const next = { ...state, choices: { ...state.choices, [playerId]: choice } };
    const everyoneChose = next.contenders.every((id) => next.choices[id]);
    return everyoneChose ? endTurn(next) : next;
  },

  timeOut: (state) => (state.outcome ? state : endTurn(state)),

  outcome: (state) => state.outcome,
};

function endTurn(state: RockPaperScissorsState): RockPaperScissorsState {
  const { contenders, choices, round, totalRounds } = state;
  const isVoid = contenders.every((id) => !choices[id]);
  const lastRound: RoundResult = {
    round,
    tieBreak: round > totalRounds,
    void: isVoid,
    choices: contenders.map((playerId) => ({
      playerId,
      choice: choices[playerId] ?? null,
      points: contenders.filter((other) => beats(choices[playerId], choices[other])).length,
    })),
  };
  const next = { ...state, turn: state.turn + 1, choices: {}, lastRound };

  if (isVoid) {
    const voidTurns = state.voidTurns + 1;
    const outcome = voidTurns >= MAX_VOID_TURNS ? ({ type: 'ABANDONED' } as const) : null;
    return { ...next, voidTurns, outcome };
  }

  const scores = { ...state.scores };
  for (const { playerId, points } of lastRound.choices) scores[playerId]! += points;
  const scored = { ...next, scores, voidTurns: 0, round: round + 1 };
  if (round < totalRounds) return scored;

  // Only leaders play tie-breaks, so adding their points cannot lift anyone else to first.
  const best = Math.max(...Object.values(scores));
  const leaders = Object.keys(scores).filter((id) => scores[id] === best);
  return leaders.length === 1
    ? { ...scored, outcome: { type: 'WON', winnerId: leaders[0]! } }
    : { ...scored, contenders: leaders };
}

/** Someone who did not choose loses to everyone who did. */
function beats(mine: Choice | undefined, theirs: Choice | undefined): boolean {
  if (!mine) return false;
  return !theirs || BEATS[mine] === theirs;
}
