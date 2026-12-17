import type { PlayerRecordResponse } from '@betaway/contracts';

/** Wins, losses and win rate. */
export function Totals({ record: { played, won } }: { record: PlayerRecordResponse }) {
  const totals = [
    { label: 'Won', value: won, tone: 'bg-surface text-positive' },
    { label: 'Lost', value: played - won, tone: 'bg-surface text-ink' },
    {
      label: 'Win rate',
      value: played === 0 ? '–' : `${Math.round((won / played) * 100)}%`,
      tone: 'bg-surface text-ink',
    },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-3">
      {totals.map(({ label, value, tone }) => (
        <div key={label} className={`flex flex-col-reverse rounded-lg p-4 ${tone}`}>
          <dt className="mt-2 text-sm font-semibold text-muted">{label}</dt>
          <dd className="font-display text-3xl leading-none font-extrabold tabular-nums sm:text-4xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
