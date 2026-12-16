'use client';

import { useSyncExternalStore } from 'react';

const OPTIONS = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const utc = new Intl.DateTimeFormat('en-GB', { ...OPTIONS, timeZone: 'UTC' });
const local = new Intl.DateTimeFormat('en-GB', OPTIONS);
const subscribe = () => () => undefined;

/** A date in the reader's time zone. The server does not know it, so it renders UTC first. */
export function LocalDate({ value, className }: { value: string; className?: string }) {
  const date = new Date(value);
  const text = useSyncExternalStore(
    subscribe,
    () => local.format(date),
    () => utc.format(date),
  );
  return (
    <time dateTime={value} className={className}>
      {text}
    </time>
  );
}
