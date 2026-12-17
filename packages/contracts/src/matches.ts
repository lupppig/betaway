import { z } from 'zod';
import { ROOM_CAPACITY } from './rooms.js';
import { amountSchema, MINOR_UNITS } from './wallet.js';

export const GAMES = ['ROCK_PAPER_SCISSORS', 'DICE_DUEL'] as const;
export const CHOICES = ['ROCK', 'PAPER', 'SCISSORS'] as const;
export const ROUND_OPTIONS = [3, 5, 7] as const;
/** How long players have to make their move. */
export const ROUND_SECONDS = 20;

/** A match can also be played without a stake, which is a stake of 0. */
export const MIN_STAKE = 100 * MINOR_UNITS;
export const MAX_STAKE = 100_000 * MINOR_UNITS;

/**
 * Each place's share of the pot, first place first. The shares add up to 100, so no money is
 * left without an owner, and a worse place never wins more.
 */
export const prizeSplitSchema = z
  .array(z.int().min(1, 'Every paid place needs at least 1%').max(100))
  .min(1)
  .max(ROOM_CAPACITY)
  .refine((shares) => shares.reduce((sum, share) => sum + share, 0) === 100, {
    error: 'The prizes must add up to 100%',
  })
  .refine((shares) => shares.every((share, index) => index === 0 || share <= shares[index - 1]!), {
    error: 'A lower place cannot win more than a higher one',
  });

export const gameSchema = z.enum(GAMES);
export const choiceSchema = z.enum(CHOICES);
const dieSchema = z.int().min(1).max(6);
/** Two dice. */
export const diceSchema = z.tuple([dieSchema, dieSchema]);

export const openMatchSchema = z
  .object({
    game: gameSchema.default('ROCK_PAPER_SCISSORS'),
    totalRounds: z.literal(ROUND_OPTIONS),
    /** The members to challenge, without the user who opens the match. */
    playerIds: z
      .array(z.uuid())
      .min(1, 'Choose at least one opponent')
      .max(ROOM_CAPACITY - 1)
      .refine((ids) => new Set(ids).size === ids.length),
    /** What each player puts into the pot. */
    stake: amountSchema
      .refine((stake) => stake === 0 || (stake >= MIN_STAKE && stake <= MAX_STAKE), {
        error: `Stake between ${MIN_STAKE / MINOR_UNITS} and ${MAX_STAKE / MINOR_UNITS}`,
      })
      .default(0),
    prizeSplit: prizeSplitSchema.default([100]),
  })
  .refine(
    ({ stake, prizeSplit, playerIds }) => stake === 0 || prizeSplit.length <= playerIds.length + 1,
    {
      error: 'There are more prizes than players',
      path: ['prizeSplit'],
    },
  );
export const respondToMatchSchema = z.object({ accept: z.boolean() });
/** The server rolls, so this carries no dice. */
export const rollSchema = z.object({
  /** The turn the player was looking at, so a late move cannot count for the next one. */
  turn: z.number().int().min(1),
});
export const chooseSchema = rollSchema.extend({ choice: choiceSchema });

export const matchPlayerSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  status: z.enum(['INVITED', 'ACCEPTED', 'DECLINED']),
  score: z.number().int(),
  /** What they won from the pot. Null until the match has finished. */
  prize: amountSchema.nullable(),
});

export const roundResultSchema = z.object({
  round: z.number().int(),
  tieBreak: z.boolean(),
  /** Nobody made a move, so the round is played again. */
  void: z.boolean(),
  moves: z.array(
    z.object({
      playerId: z.uuid(),
      /** A choice or dice, depending on the game. Null if it was not made in time. */
      move: z.union([choiceSchema, diceSchema]).nullable(),
      points: z.number().int(),
    }),
  ),
});

/** The public state of a match. It never contains a move from an unfinished round. */
export const matchSchema = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  /** Grows with every change, so that clients can ignore updates that arrive late. */
  version: z.number().int(),
  status: z.enum(['INVITING', 'PLAYING', 'FINISHED', 'CANCELLED']),
  game: gameSchema,
  totalRounds: z.number().int(),
  /** Fixed when the match is opened, so everyone accepts the same terms. */
  stake: amountSchema,
  prizeSplit: z.array(z.int()),
  /** The stakes of everyone who has accepted. */
  pot: amountSchema,
  openedBy: z.uuid(),
  winnerId: z.uuid().nullable(),
  /** Time left to accept or to choose. Relative, because a user's clock may be wrong. */
  remainingMs: z.number().int().nullable(),
  players: z.array(matchPlayerSchema),
  /** Null until the match starts. */
  play: z
    .object({
      /** Counts every attempt, including rounds that are played again. */
      turn: z.number().int(),
      round: z.number().int(),
      tieBreak: z.boolean(),
      /** Who plays this round. Only the tied players play a tie-break. */
      contenderIds: z.array(z.uuid()),
      /** Who has made their move in this round. */
      movedIds: z.array(z.uuid()),
      lastRound: roundResultSchema.nullable(),
    })
    .nullable(),
});

/** A match as one user sees it. */
export const matchViewSchema = z.object({
  match: matchSchema.nullable(),
  /** This user's own choice in the current round of rock-paper-scissors. */
  yourChoice: choiceSchema.nullable(),
});

export type Game = z.infer<typeof gameSchema>;
export type Dice = z.infer<typeof diceSchema>;
export type RollInput = z.infer<typeof rollSchema>;
export type Choice = z.infer<typeof choiceSchema>;
export type OpenMatchInput = z.infer<typeof openMatchSchema>;
export type RespondToMatchInput = z.infer<typeof respondToMatchSchema>;
export type ChooseInput = z.infer<typeof chooseSchema>;
export type MatchPlayerResponse = z.infer<typeof matchPlayerSchema>;
export type RoundResultResponse = z.infer<typeof roundResultSchema>;
export type MatchResponse = z.infer<typeof matchSchema>;
export type MatchViewResponse = z.infer<typeof matchViewSchema>;
