import { PROFIT_PERIODS, type ProfitPeriod, type ProfitResponse } from '@betaway/contracts';

/** The results that one game had in one step of a period. */
export interface ProfitGroup {
  /** Counted from the start of the period. -1 is the period before it, and -2 everything earlier. */
  step: number;
  game: ProfitResponse['games'][number]['game'];
  count: number;
  won: number;
  staked: number;
  profit: number;
  /** The highest and the lowest single result. */
  best: number;
  worst: number;
}

export function startOf(period: ProfitPeriod, now: Date): Date {
  const { steps, stepSeconds } = PROFIT_PERIODS[period];
  return new Date(now.getTime() - steps * stepSeconds * 1_000);
}

export function summarize(period: ProfitPeriod, now: Date, groups: ProfitGroup[]): ProfitResponse {
  const startsAt = startOf(period, now);
  const { steps, stepSeconds } = PROFIT_PERIODS[period];
  const current = groups.filter(({ step }) => step >= 0);
  const previous = groups.filter(({ step }) => step === -1);
  const best = Math.max(0, ...current.map((group) => group.best));
  const worst = Math.min(0, ...current.map((group) => group.worst));
  return {
    ...figuresOf(current),
    period,
    startsAt: startsAt.toISOString(),
    biggestWin: best > 0 ? best : null,
    biggestLoss: worst < 0 ? worst : null,
    previousProfit: previous.length > 0 ? figuresOf(previous).profit : null,
    allTimeProfit: figuresOf(groups).profit,
    steps: Array.from({ length: steps }, (_, index) => {
      const { count, profit } = figuresOf(current.filter(({ step }) => step === index));
      const endsAt = new Date(startsAt.getTime() + (index + 1) * stepSeconds * 1_000);
      return { endsAt: endsAt.toISOString(), count, profit };
    }),
    games: [...new Set(current.map(({ game }) => game))]
      .map((game) => ({ game, ...figuresOf(current.filter((group) => group.game === game)) }))
      .sort((a, b) => b.staked - a.staked),
  };
}

function figuresOf(groups: ProfitGroup[]) {
  const sum = (key: 'count' | 'won' | 'staked' | 'profit') =>
    groups.reduce((total, group) => total + group[key], 0);
  return { count: sum('count'), won: sum('won'), staked: sum('staked'), profit: sum('profit') };
}
