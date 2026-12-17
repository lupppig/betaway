import { ROUND_SECONDS } from '@betaway/contracts';
import type { Roll } from './dice-duel.js';
import { ENGINES, type Game, type PlayState } from './games.js';
import { MatchError } from './match-error.js';
import type { Choice } from './rock-paper-scissors.js';

export type MatchStatus = 'INVITING' | 'PLAYING' | 'FINISHED' | 'CANCELLED';
export type MatchPlayerStatus = 'INVITED' | 'ACCEPTED' | 'DECLINED';

/** Everything that changes the state of play. Stored as JSON, so never change old shapes. */
export type MatchEvent =
  | { type: 'STARTED'; playerIds: string[]; totalRounds: number }
  | { type: 'CHOSE'; playerId: string; turn: number; choice: Choice }
  | { type: 'ROLLED'; playerId: string; turn: number; dice: Roll }
  | { type: 'TIMED_OUT'; turn: number };

export interface MatchPlayer {
  userId: string;
  status: MatchPlayerStatus;
  score: number;
}

export interface Match {
  id: string;
  roomId: string;
  openedBy: string;
  game: Game;
  status: MatchStatus;
  totalRounds: number;
  /** What each player pays into the pot, in minor units. 0 when nothing is staked. */
  stake: bigint;
  /** Each place's percentage of the pot, first place first. */
  prizeSplit: number[];
  version: number;
  dueAt: Date | null;
  winnerId: string | null;
  players: MatchPlayer[];
  /** Null until the match starts. */
  play: PlayState | null;
}

/** A changed match, and the event that changed its state of play, if any. */
export interface MatchChange {
  match: Match;
  event: MatchEvent | null;
}

export const INVITATION_MS = 10 * 60_000;
const ROUND_MS = ROUND_SECONDS * 1_000;
const MIN_PLAYERS = 2;

export const inviteDeadline = (now: Date) => after(now, INVITATION_MS);

/** Accepts or declines. Players may change their mind until the match starts. */
export function respond(match: Match, userId: string, accept: boolean): MatchChange {
  requireStatus(match, 'INVITING');
  if (!match.players.some((player) => player.userId === userId)) {
    throw new MatchError('NOT_YOUR_TURN');
  }
  // The opener plays. They cancel the match instead of declining their own challenge.
  if (userId === match.openedBy) throw new MatchError('MATCH_CHANGED');

  const status: MatchPlayerStatus = accept ? 'ACCEPTED' : 'DECLINED';
  const players = match.players.map((player) =>
    player.userId === userId ? { ...player, status: status } : player,
  );
  const everyoneDeclined = players.every(
    (player) => player.userId === match.openedBy || player.status === 'DECLINED',
  );
  const changed = bump({ ...match, players });
  return { match: everyoneDeclined ? end(changed, 'CANCELLED') : changed, event: null };
}

export function start(match: Match, userId: string, now: Date): MatchChange {
  requireStatus(match, 'INVITING');
  if (userId !== match.openedBy) throw new MatchError('OPENER_ONLY');
  const playerIds = match.players
    .filter(({ status }) => status === 'ACCEPTED')
    .map((player) => player.userId);
  // Every prize needs someone to win it.
  const needed = match.stake > 0n ? Math.max(MIN_PLAYERS, match.prizeSplit.length) : MIN_PLAYERS;
  if (playerIds.length < needed) throw new MatchError('NOT_ENOUGH_PLAYERS');
  return play(match, { type: 'STARTED', playerIds, totalRounds: match.totalRounds }, now);
}

export function choose(
  match: Match,
  playerId: string,
  move: { turn: number; choice: Choice },
  now: Date,
): MatchChange {
  requireStatus(match, 'PLAYING');
  if (match.game !== 'ROCK_PAPER_SCISSORS') throw new MatchError('WRONG_GAME');
  return play(match, { type: 'CHOSE', playerId, ...move }, now);
}

/** `dice` must come from the server, never from the player. */
export function roll(
  match: Match,
  playerId: string,
  move: { turn: number; dice: Roll },
  now: Date,
): MatchChange {
  requireStatus(match, 'PLAYING');
  if (match.game !== 'DICE_DUEL') throw new MatchError('WRONG_GAME');
  return play(match, { type: 'ROLLED', playerId, ...move }, now);
}

export function cancel(match: Match, userId: string): MatchChange {
  requireStatus(match, 'INVITING');
  if (userId !== match.openedBy) throw new MatchError('OPENER_ONLY');
  return { match: end(bump(match), 'CANCELLED'), event: null };
}

/**
 * Whether this player is bound to the match: they accepted it, and so did someone else.
 * Accepting is when a wager will be placed, so from then on a host must not be able to
 * take them out, or a losing host could cancel a bet.
 */
export function isCommitted(match: Match, userId: string): boolean {
  if (!isOpen(match)) return false;
  const accepted = match.players.filter(({ status }) => status === 'ACCEPTED');
  return accepted.length >= MIN_PLAYERS && accepted.some((player) => player.userId === userId);
}

/** Takes out someone the host is removing. Returns null if the match does not involve them. */
export function removePlayer(match: Match, userId: string): MatchChange | null {
  if (isCommitted(match, userId)) throw new MatchError('PLAYER_IN_MATCH');
  if (match.status !== 'INVITING') return null;
  if (userId === match.openedBy) return cancel(match, userId);
  const invited = match.players.some(
    (player) => player.userId === userId && player.status === 'INVITED',
  );
  return invited ? respond(match, userId, false) : null;
}

/** Ends a match whose room is closing. Returns null if it is already over. */
export function closeRoom(match: Match): MatchChange | null {
  if (!isOpen(match)) return null;
  // The opener has always accepted, so they are bound as soon as anyone is.
  if (isCommitted(match, match.openedBy)) throw new MatchError('MATCH_IN_PROGRESS');
  return cancel(match, match.openedBy);
}

/** Ends the current stage if its time is up. Returns null if there is nothing to do. */
export function timeOut(match: Match, now: Date): MatchChange | null {
  if (!match.dueAt || match.dueAt > now) return null;
  if (!match.play) return { match: end(bump(match), 'CANCELLED'), event: null };
  return play(match, { type: 'TIMED_OUT', turn: match.play.turn }, now);
}

/** Rebuilds the state of play from the match's events. */
export function replay(game: Game, events: MatchEvent[]): PlayState | null {
  return events.reduce<PlayState | null>((state, event) => apply(game, state, event), null);
}

function apply(game: Game, state: PlayState | null, event: MatchEvent): PlayState {
  const engine = ENGINES[game];
  if (event.type === 'STARTED') return engine.start(event.playerIds, event);
  if (!state) throw new Error(`${event.type} came before STARTED`);
  if (event.type === 'TIMED_OUT') return engine.timeOut(state);
  const move = event.type === 'CHOSE' ? event.choice : event.dice;
  const next = engine.move(state, event.playerId, { turn: event.turn, move });
  if ('refused' in next) throw new MatchError(next.refused);
  return next;
}

function play(match: Match, event: MatchEvent, now: Date): MatchChange {
  const state = apply(match.game, match.play, event);
  const newTurn = state.turn !== match.play?.turn;
  const changed: Match = {
    ...bump(match),
    status: 'PLAYING',
    play: state,
    dueAt: newTurn ? after(now, ROUND_MS) : match.dueAt,
    players: match.players.map((player) => ({
      ...player,
      score: state.scores[player.userId] ?? 0,
    })),
  };
  const outcome = ENGINES[match.game].outcome(state);
  if (!outcome) return { match: changed, event };
  return outcome.type === 'WON'
    ? { match: { ...end(changed, 'FINISHED'), winnerId: outcome.winnerId }, event }
    : { match: end(changed, 'CANCELLED'), event };
}

const isOpen = ({ status }: Match) => status === 'INVITING' || status === 'PLAYING';
const after = (now: Date, milliseconds: number) => new Date(now.getTime() + milliseconds);
const bump = (match: Match): Match => ({ ...match, version: match.version + 1 });
const end = (match: Match, status: 'FINISHED' | 'CANCELLED'): Match => ({
  ...match,
  status,
  dueAt: null,
});

function requireStatus(match: Match, status: MatchStatus): void {
  if (match.status !== status) throw new MatchError('MATCH_CHANGED');
}
