import { z } from 'zod';
import {
  CLOCK_OPTIONS,
  GAME_FORMATS,
  gameSchema,
  MAX_STAKE,
  MIN_STAKE,
  ROUND_OPTIONS,
} from './matches.js';
import { ROOM_CAPACITY } from './rooms.js';
import { amountSchema } from './wallet.js';

/** How long a challenge waits for players. A link needs longer to reach them. */
export const CHALLENGE_MINUTES = { EVERYONE: 10, LINK: 60 };

/** A challenge to anyone. The winner takes the whole pot. */
export const postChallengeSchema = z
  .object({
    game: gameSchema,
    /** Only for games played in rounds. */
    totalRounds: z.literal(ROUND_OPTIONS).optional(),
    /** Only for games with clocks. */
    clockMinutes: z.literal(CLOCK_OPTIONS).optional(),
    seats: z.int().min(2).max(ROOM_CAPACITY).default(2),
    stake: amountSchema.min(MIN_STAKE).max(MAX_STAKE),
    /** Everyone sees it in the lobby. With LINK, only people who get its link can find it. */
    audience: z.enum(['EVERYONE', 'LINK']).default('EVERYONE'),
    /** Takes an open challenge with the same terms if there is one, instead of posting. Not for
     *  a challenge by link, which is meant for someone in particular. */
    matchNow: z.boolean().default(true),
  })
  .refine(({ game, seats }) => seats <= GAME_FORMATS[game].maxPlayers, {
    error: 'Too many players for this game',
    path: ['seats'],
  })
  .refine(
    ({ game, totalRounds }) =>
      (GAME_FORMATS[game].length === 'ROUNDS') === (totalRounds !== undefined),
    {
      error: 'Set the rounds for games played in rounds, and only for them',
      path: ['totalRounds'],
    },
  )
  .refine(
    ({ game, clockMinutes }) =>
      (GAME_FORMATS[game].length === 'CLOCK') === (clockMinutes !== undefined),
    { error: 'Set the clock for games with clocks, and only for them', path: ['clockMinutes'] },
  );

export const lobbyPlayerSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  /** Over every finished match, public or not. */
  wins: z.int(),
  losses: z.int(),
});

export const lobbyGameSchema = z.object({
  id: z.uuid(),
  /** Where it is played. Only its players can open it. */
  roomId: z.uuid(),
  game: gameSchema,
  totalRounds: z.int().nullable(),
  clockMinutes: z.int().nullable(),
  stake: amountSchema,
  seats: z.int(),
  /** Everyone who has staked. The player who posted it is first. */
  players: z.array(lobbyPlayerSchema),
  /** Null until it is decided, and after a draw. */
  winnerId: z.uuid().nullable(),
  /** Time left to take it. Null once it has started. */
  remainingMs: z.int().nullable(),
});

export const lobbySchema = z.object({
  /** Waiting for players, newest first. */
  open: z.array(lobbyGameSchema),
  playing: z.array(lobbyGameSchema),
  /** The latest results first. */
  settled: z.array(lobbyGameSchema),
});

/** One challenge, for the page that its link opens. */
export const challengeSchema = lobbyGameSchema.extend({
  /** CLOSED if it was cancelled or nobody took it in time. */
  state: z.enum(['OPEN', 'PLAYING', 'FINISHED', 'CLOSED']),
});

/** Where to play. The match has started if every seat is taken. */
export const joinedGameSchema = z.object({ roomId: z.uuid(), started: z.boolean() });

export type PostChallengeInput = z.infer<typeof postChallengeSchema>;
export type LobbyPlayerResponse = z.infer<typeof lobbyPlayerSchema>;
export type LobbyGameResponse = z.infer<typeof lobbyGameSchema>;
export type LobbyResponse = z.infer<typeof lobbySchema>;
export type ChallengeResponse = z.infer<typeof challengeSchema>;
export type JoinedGameResponse = z.infer<typeof joinedGameSchema>;
