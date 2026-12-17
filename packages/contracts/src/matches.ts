import { z } from 'zod';
import { ROOM_CAPACITY } from './rooms.js';
import { amountSchema, MINOR_UNITS } from './wallet.js';

export const GAMES = ['ROCK_PAPER_SCISSORS', 'DICE_DUEL', 'CHESS', 'CHECKERS', 'LUDO'] as const;

/**
 * How many can play each game, and what decides its length: a number of rounds, a clock for
 * each player, or nothing but the game itself.
 */
export const GAME_FORMATS = {
  ROCK_PAPER_SCISSORS: { maxPlayers: ROOM_CAPACITY, length: 'ROUNDS' },
  DICE_DUEL: { maxPlayers: ROOM_CAPACITY, length: 'ROUNDS' },
  CHESS: { maxPlayers: 2, length: 'CLOCK' },
  CHECKERS: { maxPlayers: 2, length: 'CLOCK' },
  LUDO: { maxPlayers: 4, length: 'PLAYED_OUT' },
} as const satisfies Record<
  (typeof GAMES)[number],
  { maxPlayers: number; length: 'ROUNDS' | 'CLOCK' | 'PLAYED_OUT' }
>;
export const CHOICES = ['ROCK', 'PAPER', 'SCISSORS'] as const;
export const ROUND_OPTIONS = [3, 5, 7] as const;
/** How long players have to make their move. */
export const ROUND_SECONDS = 20;
/** Each player's whole thinking time in a game with clocks. */
export const CLOCK_OPTIONS = [3, 5, 10] as const;
/** Added to a player's clock after each of their moves. */
export const CLOCK_INCREMENT_SECONDS = 2;
/** How long a Ludo player has to roll, and then to move. */
export const LUDO_TURN_SECONDS = 20;
/** A Ludo player who misses this many turns in a row is out of the match. */
export const LUDO_MAX_MISSED_TURNS = 3;
export const LUDO_TOKENS = 4;
/** Steps from a token's yard to home. The last 6 are the player's own column and home. */
export const LUDO_HOME = 57;
/** The squares of the shared track. */
export const LUDO_TRACK = 52;
/** Squares on the track where no token can be captured. Each player enters on one of them. */
export const LUDO_SAFE_SQUARES = [0, 8, 13, 21, 26, 34, 39, 47] as const;

/** The track square of a token, or null in the yard, the home column and home. */
export function ludoSquare(seat: number, steps: number): number | null {
  if (steps < 1 || steps > LUDO_HOME - 6) return null;
  return (seat * (LUDO_TRACK / 4) + steps - 1) % LUDO_TRACK;
}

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
    /** Only for games played in rounds. */
    totalRounds: z.literal(ROUND_OPTIONS).optional(),
    /** Only for games with clocks. */
    clockMinutes: z.literal(CLOCK_OPTIONS).optional(),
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
  )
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
  )
  .refine(({ game, playerIds }) => playerIds.length < GAME_FORMATS[game].maxPlayers, {
    error: 'Too many players for this game',
    path: ['playerIds'],
  });
export const respondToMatchSchema = z.object({ accept: z.boolean() });
/** The server rolls, so this carries no dice. */
export const rollSchema = z.object({
  /** The turn the player was looking at, so a late move cannot count for the next one. */
  turn: z.number().int().min(1),
});
export const chooseSchema = rollSchema.extend({ choice: choiceSchema });

/** A square of a chess or checkers board, such as `e4`. */
const squareSchema = z.string().regex(/^[a-h][1-8]$/);
export const PROMOTIONS = ['QUEEN', 'ROOK', 'BISHOP', 'KNIGHT'] as const;
export const boardMoveSchema = z.object({
  /** Where the piece starts, and every square it lands on. Only checkers has more than two. */
  path: z.array(squareSchema).min(2).max(13),
  /** What a pawn becomes on the last rank. */
  promotion: z.enum(PROMOTIONS).optional(),
});
const tokenSchema = z
  .int()
  .min(0)
  .max(LUDO_TOKENS - 1);
export const moveSchema = rollSchema.extend({ move: boardMoveSchema });
export const moveTokenSchema = rollSchema.extend({ token: tokenSchema });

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

/** Games in which everyone makes one secret move per round. */
const roundsPlaySchema = z.object({
  kind: z.literal('ROUNDS'),
  /** Counts every attempt, including rounds that are played again. */
  turn: z.number().int(),
  round: z.number().int(),
  tieBreak: z.boolean(),
  /** Who plays this round. Only the tied players play a tie-break. */
  contenderIds: z.array(z.uuid()),
  /** Who has made their move in this round. */
  movedIds: z.array(z.uuid()),
  lastRound: roundResultSchema.nullable(),
});

export const BOARD_ENDINGS = [
  'CHECKMATE',
  'NO_MOVES',
  'TIME',
  'RESIGNATION',
  'STALEMATE',
  'REPETITION',
  'NO_PROGRESS',
  'INSUFFICIENT_MATERIAL',
  'AGREEMENT',
] as const;

/** Chess and checkers. Nothing on the board is secret. */
const boardPlaySchema = z.object({
  kind: z.literal('BOARD'),
  turn: z.number().int(),
  /** The two sides, the one that moved first in front. It starts on ranks 1 and up. */
  sides: z.array(
    z.object({
      playerId: z.uuid(),
      colour: z.enum(['LIGHT', 'DARK']),
      clockMs: z.number().int(),
    }),
  ),
  activeId: z.uuid(),
  pieces: z.array(
    z.object({
      square: squareSchema,
      colour: z.enum(['LIGHT', 'DARK']),
      kind: z.enum(['KING', 'QUEEN', 'ROOK', 'BISHOP', 'KNIGHT', 'PAWN', 'MAN', 'CROWNED_MAN']),
    }),
  ),
  /** Every move the active player may make. Empty once the game is over. */
  legalMoves: z.array(boardMoveSchema),
  /** Every move so far, in the game's usual notation. */
  moves: z.array(z.string()),
  lastPath: z.array(squareSchema).nullable(),
  inCheck: z.boolean(),
  drawOfferedBy: z.uuid().nullable(),
  ending: z.enum(BOARD_ENDINGS).nullable(),
});

const ludoPlaySchema = z.object({
  kind: z.literal('LUDO'),
  turn: z.number().int(),
  activeId: z.uuid(),
  /** The roll the active player must move with. Null when they have yet to roll. */
  die: dieSchema.nullable(),
  movableTokens: z.array(tokenSchema),
  players: z.array(
    z.object({
      playerId: z.uuid(),
      /** From 0 to 3, clockwise. It decides the colour and where the tokens enter. */
      seat: z.int().min(0).max(3),
      /** Steps taken by each token: 0 is the yard, and LUDO_HOME is home. */
      tokens: z.array(z.int().min(0).max(LUDO_HOME)).length(LUDO_TOKENS),
      missedTurns: z.int(),
      /** They resigned or missed too many turns. */
      out: z.boolean(),
    }),
  ),
  last: z
    .object({
      playerId: z.uuid(),
      /** Null if they ran out of time before rolling. */
      die: dieSchema.nullable(),
      /** What the roll moved. Null if nothing has moved or could move. */
      token: tokenSchema.nullable(),
      capturedIds: z.array(z.uuid()),
      /** A third six in a row ended the turn. */
      thirdSix: z.boolean(),
    })
    .nullable(),
});

/** The public state of a match. It never contains a move from an unfinished round. */
export const matchSchema = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  /** Grows with every change, so that clients can ignore updates that arrive late. */
  version: z.number().int(),
  status: z.enum(['INVITING', 'PLAYING', 'FINISHED', 'CANCELLED']),
  game: gameSchema,
  /** Null for games that are not played in rounds. */
  totalRounds: z.number().int().nullable(),
  /** Null for games without clocks. */
  clockMinutes: z.number().int().nullable(),
  /** Fixed when the match is opened, so everyone accepts the same terms. */
  stake: amountSchema,
  prizeSplit: z.array(z.int()),
  /** The players a public challenge needs. Null for a match in a private room. */
  seats: z.int().nullable(),
  /** Whether the public lobby shows it. Only says something about a challenge with seats. */
  listed: z.boolean(),
  /** The stakes of everyone who has accepted. */
  pot: amountSchema,
  openedBy: z.uuid(),
  /** Null until the match has finished, and after a draw. */
  winnerId: z.uuid().nullable(),
  /** The match finished without a winner, so the players shared the pot equally. */
  drawn: z.boolean(),
  /** Time left to accept or to play. Relative, because a user's clock may be wrong. */
  remainingMs: z.number().int().nullable(),
  players: z.array(matchPlayerSchema),
  /** Null until the match starts. */
  play: z
    .discriminatedUnion('kind', [roundsPlaySchema, boardPlaySchema, ludoPlaySchema])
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
export type BoardMove = z.infer<typeof boardMoveSchema>;
export type BoardEnding = (typeof BOARD_ENDINGS)[number];
export type MoveInput = z.infer<typeof moveSchema>;
export type MoveTokenInput = z.infer<typeof moveTokenSchema>;
export type RoundsPlayResponse = z.infer<typeof roundsPlaySchema>;
export type BoardPlayResponse = z.infer<typeof boardPlaySchema>;
export type LudoPlayResponse = z.infer<typeof ludoPlaySchema>;
export type MatchPlayerResponse = z.infer<typeof matchPlayerSchema>;
export type RoundResultResponse = z.infer<typeof roundResultSchema>;
export type MatchResponse = z.infer<typeof matchSchema>;
export type MatchViewResponse = z.infer<typeof matchViewSchema>;
