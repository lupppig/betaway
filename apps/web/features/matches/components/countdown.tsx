'use client';

import { useEffect, useState } from 'react';

interface CountdownProps {
  /** Time left when this value was received. A new value restarts the countdown. */
  remainingMs: number;
  totalMs: number;
}

/** A shrinking bar with the seconds left. */
export function Countdown({ remainingMs, totalMs }: CountdownProps) {
  const [left, setLeft] = useState(remainingMs);

  useEffect(() => {
    const end = performance.now() + remainingMs;
    const update = () => setLeft(Math.max(0, end - performance.now()));
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [remainingMs]);

  const seconds = Math.ceil(left / 1_000);
  const urgent = seconds <= 5;
  return (
    <div role="timer" aria-label={`${seconds} seconds left`} className="flex items-center gap-4">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-raised">
        <div
          className={`h-full origin-left transition-transform duration-200 ease-linear ${urgent ? 'bg-amber' : 'bg-lime'}`}
          style={{ transform: `scaleX(${Math.min(1, left / totalMs)})` }}
        />
      </div>
      <span
        aria-hidden
        className={`w-8 text-right font-display text-2xl font-bold tabular-nums ${urgent ? 'text-amber' : ''}`}
      >
        {seconds}
      </span>
    </div>
  );
}
