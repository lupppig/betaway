import { z } from 'zod';
import { gameSchema } from './matches.js';

export const MATCH_PAGE_SIZE = 20;

const playerSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
});

/** Only finished matches count. Everyone who played and did not win, lost. */
export const playerRecordSchema = z.object({
  played: z.number().int(),
  won: z.number().int(),
  /** The opponents this user has played most, most matches first. */
  opponents: z.array(
    playerSchema.extend({
      /** Matches both played. In a match of three or more, a third player may have won. */
      played: z.number().int(),
      won: z.number().int(),
      lost: z.number().int(),
    }),
  ),
});

/** A finished match. */
export const pastMatchSchema = z.object({
  id: z.uuid(),
  game: gameSchema,
  openedAt: z.iso.datetime(),
  /** Null if the winner has deleted their account. */
  winnerId: z.uuid().nullable(),
  /** Highest score first. */
  players: z.array(playerSchema.extend({ score: z.number().int() })),
});

/** Asks for the matches that came before this one, or for the newest. */
export const pastMatchesQuerySchema = z.object({ before: z.uuid().optional() });

export const pastMatchPageSchema = z.object({
  /** Newest first. */
  matches: z.array(pastMatchSchema),
  /** The `before` value of the next page. Null on the last one. */
  next: z.uuid().nullable(),
});

export type PlayerRecordResponse = z.infer<typeof playerRecordSchema>;
export type PastMatchResponse = z.infer<typeof pastMatchSchema>;
export type PastMatchesQuery = z.infer<typeof pastMatchesQuerySchema>;
export type PastMatchPageResponse = z.infer<typeof pastMatchPageSchema>;
