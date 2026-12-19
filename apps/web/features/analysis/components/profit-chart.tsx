'use client';

import { MINOR_UNITS, type ProfitResponse } from '@betaway/contracts';
import { useId, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { LocalTime } from '@/components/local-time';
import { formatMoney } from '@/lib/money';
import { ticksFor } from '../scale';
import { PERIOD_TEXT, signedMoney } from '../text';

const COMPACT_FROM = 10_000 * MINOR_UNITS;
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

const subscribe = () => () => undefined;
const timeFormat = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;
const local = new Intl.DateTimeFormat('en-GB', timeFormat);
const utc = new Intl.DateTimeFormat('en-GB', { ...timeFormat, timeZone: 'UTC' });

/**
 * For the slider's value, which can only be text. The server does not know the reader's time
 * zone, so it renders UTC and the browser replaces it, as LocalTime does.
 */
function useTimeText(at: string): string {
  const date = new Date(at);
  return useSyncExternalStore(
    subscribe,
    () => local.format(date),
    () => utc.format(date),
  );
}

/**
 * The running profit over a period: green above break-even and red below it. The drawing
 * stretches to its box, so everything that must keep its shape is HTML placed in percent.
 */
export function ProfitChart({ profit }: { profit: ProfitResponse }) {
  const id = useId();
  const [chosen, setChosen] = useState<number | null>(null);
  const { steps, startsAt, period } = profit;
  const show = period === 'day' || period === 'week' ? 'date-time' : 'date';

  let running = 0;
  const points = [
    { at: startsAt, value: 0, profit: 0, count: 0 },
    ...steps.map((step) => ({
      at: step.endsAt,
      value: (running += step.profit),
      profit: step.profit,
      count: step.count,
    })),
  ];
  const last = points.length - 1;
  const ticks = ticksFor(points.map(({ value }) => value));
  const [low, high] = [ticks[0]!, ticks.at(-1)!];
  const x = (index: number) => (index / last) * 100;
  const y = (value: number) => ((high - value) / (high - low)) * 100;
  const line = points.map(({ value }, index) => `${x(index)},${y(value)}`).join(' ');
  const zero = y(0);

  // The period can change while a point is chosen.
  const index = chosen === null ? null : Math.min(chosen, last);
  const point = index === null ? null : points[index]!;
  const marked = index ?? last;
  const markedTime = useTimeText(points[marked]!.at);
  const choose = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = Math.round(((event.clientX - box.left) / box.width) * last);
    setChosen(Math.min(last, Math.max(0, position)));
  };
  const axisText = (tick: number) => {
    const size = Math.max(Math.abs(low), high);
    if (size < COMPACT_FROM || tick === 0) return formatMoney(tick).replace('-', '−');
    return `${tick < 0 ? '−' : ''}₦${compact.format(Math.abs(tick) / MINOR_UNITS)}`;
  };

  return (
    <figure aria-label="Running profit" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      <div aria-hidden className="relative text-right text-xs text-muted tabular-nums">
        {/* Sets the width of the column, which the absolute labels cannot. */}
        {ticks.map((tick) => (
          <span key={tick} className="invisible block h-0">
            {axisText(tick)}
          </span>
        ))}
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 -translate-y-1/2"
            style={{ top: `${y(tick)}%` }}
          >
            {axisText(tick)}
          </span>
        ))}
      </div>
      <div
        className="relative h-56 touch-pan-y sm:h-72"
        onPointerMove={choose}
        onPointerDown={choose}
        onPointerLeave={() => setChosen(null)}
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {ticks.map((tick) => (
            <line
              key={tick}
              x1="0"
              x2="100"
              y1={y(tick)}
              y2={y(tick)}
              vectorEffect="non-scaling-stroke"
              className={tick === 0 ? 'stroke-muted' : 'stroke-line'}
            />
          ))}
          {[
            { name: 'profit', top: -5, height: zero + 5, tone: 'fill-profit stroke-profit' },
            { name: 'loss', top: zero, height: 105 - zero, tone: 'fill-loss stroke-loss' },
          ].map(({ name, top, height, tone }) => (
            <g key={name} className={tone}>
              <clipPath id={`${id}-${name}`}>
                <rect x="-2" width="104" y={top} height={height} />
              </clipPath>
              <g clipPath={`url(#${id}-${name})`}>
                <polygon
                  points={`0,${zero} ${line} 100,${zero}`}
                  fillOpacity="0.12"
                  stroke="none"
                />
                <polyline
                  points={line}
                  fill="none"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            </g>
          ))}
        </svg>
        {point && (
          <span
            aria-hidden
            className="absolute inset-y-0 w-px bg-control"
            style={{ left: `${x(marked)}%` }}
          />
        )}
        <span
          aria-hidden
          className={`absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-surface ${
            points[marked]!.value > 0
              ? 'bg-profit'
              : points[marked]!.value < 0
                ? 'bg-loss'
                : 'bg-muted'
          }`}
          style={{ left: `${x(marked)}%`, top: `${y(points[marked]!.value)}%` }}
        />
        {/* Gives the keyboard and screen readers what the pointer gets. */}
        <input
          type="range"
          aria-label={`Running profit, ${PERIOD_TEXT[period].name.toLowerCase()}`}
          aria-valuetext={`${markedTime}: ${signedMoney(points[marked]!.value)}, ${points[marked]!.count} settled in this step`}
          min={0}
          max={last}
          value={marked}
          onChange={(event) => setChosen(Number(event.target.value))}
          onBlur={() => setChosen(null)}
          className="peer pointer-events-none absolute inset-0 size-full opacity-0"
        />
        <span className="pointer-events-none absolute -inset-1 rounded outline-brand peer-focus-visible:outline-2" />
        {point && (
          <div
            className={`pointer-events-none absolute top-0 z-10 w-max rounded-md bg-surface-raised px-3 py-2 text-sm shadow-lg ${
              x(marked) > 50 ? '-translate-x-[calc(100%+0.75rem)]' : 'translate-x-3'
            }`}
            style={{ left: `${x(marked)}%` }}
          >
            <p className="font-display text-lg leading-tight font-extrabold tabular-nums">
              {signedMoney(point.value)}
            </p>
            <p className="text-muted">
              <LocalTime value={point.at} show={show} />
            </p>
            {point.count > 0 && (
              <p className="mt-1">
                {signedMoney(point.profit)} from {point.count} settled
              </p>
            )}
          </div>
        )}
      </div>
      <p aria-hidden className="col-start-2 mt-3 flex justify-between text-xs text-muted">
        <LocalTime value={startsAt} show={show} />
        <span>Now</span>
      </p>
    </figure>
  );
}
