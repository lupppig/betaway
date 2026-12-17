import type { ProfitResponse } from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { returnText, signedMoney, toneOf, winRateText } from '../text';

/** The numbers behind the graph, for the same period. */
export function Figures({ profit }: { profit: ProfitResponse }) {
  const { count, won, staked, biggestWin, biggestLoss } = profit;
  const figures = [
    { label: 'Staked', value: formatMoney(staked) },
    { label: 'Return on stakes', value: returnText(profit), tone: toneOf(profit.profit) },
    { label: `Win rate, ${won} of ${count}`, value: winRateText(profit) },
    { label: 'Biggest win', value: biggestWin === null ? '–' : signedMoney(biggestWin) },
    { label: 'Biggest loss', value: biggestLoss === null ? '–' : signedMoney(biggestLoss) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line sm:grid-cols-5">
      {figures.map(({ label, value, tone = '' }) => (
        <div
          key={label}
          className="flex flex-col-reverse justify-end bg-surface p-4 first:col-span-2 sm:first:col-span-1"
        >
          <dt className="mt-1 text-sm text-muted">{label}</dt>
          <dd className={`font-display text-xl font-extrabold ${tone}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
