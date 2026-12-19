'use client';

import { useId } from 'react';
import { useAmountInput } from '@/lib/use-amount-input';

interface StakeFieldProps {
  label: string;
  hint?: string;
  /** Naira without commas, as typed. The field shows them with commas. Callers accept whole naira only. */
  value: string;
  onChange: (value: string) => void;
  /** The most the add buttons go up to, in whole naira. */
  max: number;
}

const STEPS = [100, 500, 1_000, 5_000];
const count = new Intl.NumberFormat('en-NG');

/** An amount of whole naira, with buttons that add the usual ones. */
export function StakeField({ label, hint, value, onChange, max }: StakeFieldProps) {
  const id = useId();
  const amount = useAmountInput(value, onChange);
  const add = (step: number) => {
    const current = Number(value);
    onChange(String(Math.min(max, (Number.isFinite(current) ? current : 0) + step)));
  };
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <div className="relative mt-1.5">
        <span
          aria-hidden
          className="absolute inset-y-0 left-3.5 flex items-center font-display text-lg font-bold text-muted"
        >
          ₦
        </span>
        <input
          id={id}
          {...amount}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="h-12 w-full rounded-md border border-control bg-ground pr-3.5 pl-8 font-display text-lg font-bold tabular-nums caret-brand hover:border-ink"
        />
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {STEPS.map((step) => (
          <button
            key={step}
            type="button"
            aria-label={`Add ₦${count.format(step)}`}
            onClick={() => add(step)}
            className="press min-h-10 cursor-pointer rounded-md bg-surface-raised text-sm font-bold tabular-nums hover:bg-line"
          >
            +{count.format(step)}
          </button>
        ))}
      </div>
    </div>
  );
}
