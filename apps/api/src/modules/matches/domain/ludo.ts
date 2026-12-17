import {
  LUDO_HOME,
  LUDO_MAX_MISSED_TURNS,
  LUDO_SAFE_SQUARES,
  LUDO_TOKENS,
  LUDO_TURN_SECONDS,
  ludoSquare,
} from '@betaway/contracts';
import type { BaseState, GameEngine } from './game-engine.js';

export interface LudoPlayer {
  playerId: string;
  /** From 0 to 3, clockwise around the board. */
  seat: number;
  /** Steps taken by each token. 0 is the yard, and LUDO_HOME is home. */
  tokens: number[];
  missedTurns: number;
  /** They resigned or missed too many turns. */
  out: boolean;
}

export interface LudoTurn {
  playerId: string;
  /** Null if they ran out of time before rolling. */
  die: number | null;
  token: number | null;
  capturedIds: string[];
  thirdSix: boolean;
}

export interface LudoState extends BaseState {
  kind: 'LUDO';
  /** In the order they play. */
  players: LudoPlayer[];
  activeId: string;
  /** The roll to move with. Null when the active player has yet to roll. */
  die: number | null;
  /** Sixes the active player has rolled in a row. */
  sixes: number;
  last: LudoTurn | null;
}

/** Two players sit opposite each other. */
const SEATS: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
const MAX_SIXES = 3;

/**
 * Ludo with one die. A token needs a six to leave the yard and an exact roll to get home. A
 * six or a capture gives another roll, but a third six in a row ends the turn. The first
 * player with every token home wins, and the others are placed by their tokens' steps.
 */
export const ludo: GameEngine<LudoState> = {
  start: (playerIds) => ({
    kind: 'LUDO',
    turn: 1,
    scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
    outcome: null,
    players: playerIds.map((playerId, index) => ({
      playerId,
      seat: SEATS[playerIds.length]![index]!,
      tokens: Array.from({ length: LUDO_TOKENS }, () => 0),
      missedTurns: 0,
      out: false,
    })),
    activeId: playerIds[0]!,
    die: null,
    sixes: 0,
    last: null,
  }),

  act(state, action) {
    const { playerId } = action;
    const player = state.players.find((other) => other.playerId === playerId);
    if (state.outcome) return { refused: 'MATCH_CHANGED' };
    if (!player || player.out) return { refused: 'NOT_YOUR_TURN' };
    if (action.type === 'RESIGNED') return leave(state, playerId);
    if (action.type !== 'DIE_ROLLED' && action.type !== 'TOKEN_MOVED') {
      return { refused: 'WRONG_GAME' };
    }
    if (action.turn !== state.turn) return { refused: 'MATCH_CHANGED' };
    if (playerId !== state.activeId) return { refused: 'NOT_YOUR_TURN' };

    const present = update(state, playerId, { missedTurns: 0 });
    if (action.type === 'DIE_ROLLED') {
      return state.die === null ? roll(present, action.die) : { refused: 'ALREADY_PLAYED' };
    }
    return movableTokens(state).includes(action.token)
      ? move(present, action.token)
      : { refused: 'ILLEGAL_MOVE' };
  },

  timeOut(state) {
    if (state.outcome) return state;
    const player = active(state);
    const missedTurns = player.missedTurns + 1;
    const missed = update(state, player.playerId, { missedTurns });
    if (missedTurns >= LUDO_MAX_MISSED_TURNS) {
      // Nobody may win only because the others gave up first.
      const nobodyPlays = missed.players.every((other) => other.out || other.missedTurns > 0);
      return nobodyPlays
        ? { ...missed, turn: missed.turn + 1, outcome: { type: 'ABANDONED' } }
        : leave(missed, player.playerId);
    }
    // Waiting must not be a way to avoid a bad move, so the leading token moves.
    const movable = movableTokens(state);
    if (movable.length > 0) {
      return move(
        missed,
        movable.reduce((a, b) => (player.tokens[b]! > player.tokens[a]! ? b : a)),
      );
    }
    return pass({ ...missed, last: turnOf(player.playerId, null) });
  },

  turnMs: () => LUDO_TURN_SECONDS * 1_000,
};

/** The tokens that the active player may move with their roll. */
export function movableTokens(state: LudoState): number[] {
  const { die } = state;
  if (die === null || state.outcome) return [];
  return active(state).tokens.flatMap((steps, token) =>
    (steps === 0 ? die === 6 : steps + die <= LUDO_HOME) ? [token] : [],
  );
}

const active = (state: LudoState) =>
  state.players.find(({ playerId }) => playerId === state.activeId)!;

const turnOf = (playerId: string, die: number | null): LudoTurn => ({
  playerId,
  die,
  token: null,
  capturedIds: [],
  thirdSix: false,
});

function update(state: LudoState, playerId: string, change: Partial<LudoPlayer>): LudoState {
  const players = state.players.map((player) =>
    player.playerId === playerId ? { ...player, ...change } : player,
  );
  const scores = Object.fromEntries(
    players.map((player) => [player.playerId, player.out ? 0 : stepsOf(player)]),
  );
  return { ...state, players, scores };
}

const stepsOf = ({ tokens }: LudoPlayer) => tokens.reduce((sum, steps) => sum + steps, 0);

function roll(state: LudoState, die: number): LudoState {
  const sixes = die === 6 ? state.sixes + 1 : 0;
  const last = turnOf(state.activeId, die);
  if (sixes === MAX_SIXES) return pass({ ...state, last: { ...last, thirdSix: true } });

  const rolled: LudoState = { ...state, turn: state.turn + 1, die, sixes, last };
  const movable = movableTokens(rolled);
  if (movable.length === 0) {
    // The turn counter has moved on for the roll already.
    return die === 6 ? { ...rolled, die: null } : pass({ ...rolled, turn: state.turn });
  }
  // Tokens on the same step are equal, so there is nothing to choose between them.
  const tokens = active(rolled).tokens;
  const choices = new Set(movable.map((token) => tokens[token]));
  return choices.size === 1 ? move({ ...rolled, turn: state.turn }, movable[0]!) : rolled;
}

function move(state: LudoState, token: number): LudoState {
  const { playerId, tokens, seat } = active(state);
  const die = state.die!;
  const steps = tokens[token] === 0 ? 1 : tokens[token]! + die;
  let next = update(state, playerId, { tokens: tokens.with(token, steps) });

  const square = ludoSquare(seat, steps);
  const capturedIds: string[] = [];
  if (square !== null && !(LUDO_SAFE_SQUARES as readonly number[]).includes(square)) {
    for (const other of state.players) {
      if (other.playerId === playerId || other.out) continue;
      const left = other.tokens.map((at) => (ludoSquare(other.seat, at) === square ? 0 : at));
      if (left.join() === other.tokens.join()) continue;
      capturedIds.push(other.playerId);
      next = update(next, other.playerId, { tokens: left });
    }
  }
  next = { ...next, last: { playerId, die, token, capturedIds, thirdSix: false } };

  if (active(next).tokens.every((at) => at === LUDO_HOME)) {
    return {
      ...next,
      turn: next.turn + 1,
      die: null,
      outcome: { type: 'WON', winnerId: playerId },
    };
  }
  return die === 6 || capturedIds.length > 0
    ? { ...next, turn: next.turn + 1, die: null }
    : pass(next);
}

/** Gives the turn to the next player who is still in. */
function pass(state: LudoState): LudoState {
  const from = state.players.findIndex(({ playerId }) => playerId === state.activeId);
  const order = [...state.players.slice(from + 1), ...state.players.slice(0, from + 1)];
  const next = order.find(({ out }) => !out)!;
  return { ...state, turn: state.turn + 1, activeId: next.playerId, die: null, sixes: 0 };
}

/** Takes a player and their tokens off the board. The last player left wins. */
function leave(state: LudoState, playerId: string): LudoState {
  const next = update(state, playerId, { out: true });
  const left = next.players.filter(({ out }) => !out);
  if (left.length === 1) {
    return {
      ...next,
      turn: next.turn + 1,
      die: null,
      outcome: { type: 'WON', winnerId: left[0]!.playerId },
    };
  }
  return state.activeId === playerId ? pass(next) : next;
}
