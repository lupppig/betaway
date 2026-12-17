import type { ProfitFigures, ProfitPeriod } from '@betaway/contracts';
import { formatMoney } from '@/lib/money';

export const PERIOD_TEXT: Record<ProfitPeriod, { tab: string; name: string }> = {
  day: { tab: 'Day', name: 'Last 24 hours' },
  week: { tab: 'Week', name: 'Last 7 days' },
  month: { tab: 'Month', name: 'Last 30 days' },
  year: { tab: 'Year', name: 'Last 365 days' },
};

/** An amount with its sign, so that a profit and a loss differ by more than colour. */
export function signedMoney(amount: number): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return `${sign}${formatMoney(Math.abs(amount))}`;
}

export const toneOf = (amount: number): string =>
  amount > 0 ? 'text-positive' : amount < 0 ? 'text-danger' : '';

/** Profit as a share of what was staked. */
export function returnText({ profit, staked }: ProfitFigures): string {
  if (staked === 0) return '–';
  const percent = Math.round((Math.abs(profit) / staked) * 1_000) / 10;
  return `${percent === 0 ? '' : profit > 0 ? '+' : '−'}${percent}%`;
}

export const winRateText = ({ won, count }: ProfitFigures): string =>
  count === 0 ? '–' : `${Math.round((won / count) * 100)}%`;
