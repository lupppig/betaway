import { ENGINES, type Game, type PlayState } from './games.js';
import type { Action, BoardMove, Settings } from './game-engine.js';
import { MatchError } from './match-error.js';

export type MatchStatus = 'INVITING' | 'PLAYING' | 'FINISHED' | 'CANCELLED';
export type MatchPlayerStatus = 'INVITED' | 'ACCEPTED' | 'DECLINED';

/** Everything that changes the state of play. Stored as JSON, so never change old shapes. */
export type MatchEvent =
  | ({ type: 'STARTED'; playerIds: string[] } & Settings)
  | Action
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
  /** Null for games that are not played in rounds. */
  totalRounds: number | null;
  /** Each player's thinking time. Null for games without clocks. */
  clockMinutes: number | null;
  /** What each player pays into the pot, in minor units. 0 when nothing is staked. */
  stake: bigint;
  /** Each place's percentage of the pot, first place first. */
  prizeSplit: number[];
  /** The players a public challenge needs. Null for a match in a private room. */
  seats: number | null;
  /** Whether the public lobby shows it. Otherwise people need its link. */
  listed: boolean;
  version: number;
  dueAt: Date | null;
  /** Null until the match finishes, and after a draw. */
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
const MIN_PLAYERS = 2;

export const inviteDeadline = (now: Date, forMs = INVITATION_MS) => after(now, forMs);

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
  // A public challenge stays open to everyone else.
  const everyoneDeclined =
    match.seats === null &&
    players.every((player) => player.userId === match.openedBy || player.status === 'DECLINED');
  const changed = bump({ ...match, players });
  return { match: everyoneDeclined ? end(changed, 'CANCELLED') : changed, event: null };
}

/** Joins a public challenge, which starts once every seat is taken. */
export function take(
  match: Match,
  userId: string,
  now: Date,
  shuffle: (playerIds: string[]) => string[],
): MatchChange {
  if (match.seats === null) throw new MatchError('MATCH_NOT_FOUND');
  if (match.status !== 'INVITING' || !match.dueAt || match.dueAt <= now) {
    throw new MatchError('CHALLENGE_TAKEN');
  }
  const others = match.players.filter((player) => player.userId !== userId);
  const you = match.players.find((player) => player.userId === userId);
  if (you?.status === 'ACCEPTED') throw new MatchError('ALREADY_PLAYED');
  const players: MatchPlayer[] = [...others, { userId, status: 'ACCEPTED', score: 0 }];
  const joined = { ...match, players };
  const playerIds = acceptedIds(joined);
  if (playerIds.length < match.seats) return { match: bump(joined), event: null };
  return begin(joined, playerIds, now, shuffle);
}

/** `shuffle` decides who plays first. It must be random, because going first can be better. */
export function start(
  match: Match,
  userId: string,
  now: Date,
  shuffle: (playerIds: string[]) => string[],
): MatchChange {
  requireStatus(match, 'INVITING');
  if (userId !== match.openedBy) throw new MatchError('OPENER_ONLY');
  // A public challenge starts by itself, with the number of players it promised.
  if (match.seats !== null) throw new MatchError('NOT_ENOUGH_PLAYERS');
  const playerIds = acceptedIds(match);
  // Every prize needs someone to win it.
  const needed = match.stake > 0n ? Math.max(MIN_PLAYERS, match.prizeSplit.length) : MIN_PLAYERS;
  if (playerIds.length < needed) throw new MatchError('NOT_ENOUGH_PLAYERS');
  return begin(match, playerIds, now, shuffle);
}

function begin(
  match: Match,
  playerIds: string[],
  now: Date,
  shuffle: (playerIds: string[]) => string[],
): MatchChange {
  const { totalRounds, clockMinutes } = match;
  return play(
    match,
    {
      type: 'STARTED',
      playerIds: shuffle(playerIds),
      ...(totalRounds !== null && { totalRounds }),
      ...(clockMinutes !== null && { clockMs: clockMinutes * 60_000 }),
    },
    now,
  );
}

/** Anything a player does during play. Dice must come from the server, never from the player. */
export function act(match: Match, action: Action, now: Date): MatchChange {
  requireStatus(match, 'PLAYING');
  // The turn is over, even if MatchClock has not ended it yet.
  if (match.dueAt && match.dueAt <= now) throw new MatchError('MATCH_CHANGED');
  return play(match, action, now);
}

/** Moves a piece in a game with clocks, and charges the time it took to the player's clock. */
export function movePiece(
  match: Match,
  playerId: string,
  { turn, path, promotion }: { turn: number } & BoardMove,
  now: Date,
): MatchChange {
  requireStatus(match, 'PLAYING');
  const left = match.dueAt!.getTime() - now.getTime();
  const spentMs = Math.max(0, ENGINES[match.game].turnMs(match.play!) - left);
  const move = { path, ...(promotion && { promotion }) };
  return act(match, { type: 'MOVED', playerId, turn, spentMs, ...move }, now);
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
  const next = engine.act(state, event);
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
    dueAt: newTurn ? after(now, ENGINES[match.game].turnMs(state)) : match.dueAt,
    players: match.players.map((player) => ({
      ...player,
      score: state.scores[player.userId] ?? 0,
    })),
  };
  const { outcome } = state;
  if (!outcome) return { match: changed, event };
  if (outcome.type === 'ABANDONED') return { match: end(changed, 'CANCELLED'), event };
  const winnerId = outcome.type === 'WON' ? outcome.winnerId : null;
  return { match: { ...end(changed, 'FINISHED'), winnerId }, event };
}

/** Whether the match finished without a winner. */
export const isDrawn = ({ status, play }: Match): boolean =>
  status === 'FINISHED' && play?.outcome?.type === 'DRAWN';

const acceptedIds = ({ players }: Match) =>
  players.filter(({ status }) => status === 'ACCEPTED').map(({ userId }) => userId);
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
