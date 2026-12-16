import type { PlayerRecordResponse } from '@betaway/contracts';

/** Wins, losses and win rate. */
export function Totals({ record: { played, won } }: { record: PlayerRecordResponse }) {
  const totals = [
    { label: 'Won', value: won, tone: 'bg-lime text-ground' },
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
        <div key={label} className={`flex flex-col-reverse rounded-md p-3 sm:p-6 ${tone}`}>
          <dt className="mt-2 font-medium">{label}</dt>
          <dd className="font-display text-2xl min-[380px]:text-3xl leading-none font-bold tabular-nums sm:text-6xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
