import Link from 'next/link';
import { profitPeriodSchema, type ProfitPeriod } from '@betaway/contracts';
import { PERIOD_TEXT } from '../text';

export function PeriodTabs({ selected }: { selected: ProfitPeriod }) {
  return (
    <nav aria-label="Period">
      <ul className="grid grid-cols-4 gap-1 rounded-md bg-surface p-1 sm:inline-grid">
        {profitPeriodSchema.options.map((period) => (
          <li key={period}>
            <Link
              href={`/analysis?period=${period}`}
              aria-current={period === selected ? 'page' : undefined}
              scroll={false}
              className="flex min-h-11 items-center justify-center rounded px-5 text-sm font-bold text-muted transition-colors duration-150 hover:text-ink aria-[current=page]:bg-surface-raised aria-[current=page]:text-ink"
            >
              {PERIOD_TEXT[period].tab}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
