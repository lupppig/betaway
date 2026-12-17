'use client';

import { useEffect, useState } from 'react';

/**
 * Counts down from the time that was left when `remainingMs` was received. A new value
 * restarts it, and while `running` is false it stands still.
 */
export function useTimeLeft(remainingMs: number, running = true): number {
  const [left, setLeft] = useState(remainingMs);

  useEffect(() => {
    const end = performance.now() + remainingMs;
    const update = () => setLeft(running ? Math.max(0, end - performance.now()) : remainingMs);
    update();
    if (!running) return;
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [remainingMs, running]);

  return left;
}
