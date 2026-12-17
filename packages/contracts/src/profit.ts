import { z } from 'zod';
import { ESPORTS_GAMES } from './esports.js';
import { GAMES } from './matches.js';
import { amountSchema } from './wallet.js';

const HOUR = 3_600;
const DAY = 24 * HOUR;

/**
 * Each period ends now and is cut into equal steps, which are the points of the graph. Steps
 * counted back from now need no time zone, unlike calendar days.
 */
export const PROFIT_PERIODS = {
  day: { steps: 24, stepSeconds: HOUR },
  week: { steps: 28, stepSeconds: 6 * HOUR },
  month: { steps: 30, stepSeconds: DAY },
  year: { steps: 73, stepSeconds: 5 * DAY },
};
export const profitPeriodSchema = z.enum(['day', 'week', 'month', 'year']);
export const profitQuerySchema = z.object({ period: profitPeriodSchema.default('week') });

/**
 * A result is a finished game or a settled market that left the player with more or less money
 * than before. Draws, void bets and cancelled games are not results.
 */
const figuresSchema = z.object({
  count: z.int(),
  /** How many of them made a profit. */
  won: z.int(),
  /** What was at risk in them. Stakes that came back unmatched are not counted. */
  staked: amountSchema,
  /** Negative for a loss. */
  profit: amountSchema,
});

export const profitSchema = figuresSchema.extend({
  period: profitPeriodSchema,
  startsAt: z.iso.datetime(),
  /** The best and the worst single result. Null without a win or a loss. */
  biggestWin: amountSchema.nullable(),
  biggestLoss: amountSchema.nullable(),
  /** The profit of the period of equal length before this one. Null if it had no results. */
  previousProfit: amountSchema.nullable(),
  allTimeProfit: amountSchema,
  steps: z.array(z.object({ endsAt: z.iso.datetime(), count: z.int(), profit: amountSchema })),
  /** The games with results, most staked first. */
  games: z.array(
    figuresSchema.extend({
      /** Null for matches that were deleted. Their money stays in the ledger. */
      game: z.enum([...GAMES, ...ESPORTS_GAMES]).nullable(),
    }),
  ),
});

export type ProfitPeriod = z.infer<typeof profitPeriodSchema>;
export type ProfitQuery = z.infer<typeof profitQuerySchema>;
export type ProfitFigures = z.infer<typeof figuresSchema>;
export type ProfitResponse = z.infer<typeof profitSchema>;
