'use client';

import { useSyncExternalStore } from 'react';

const FORMATS = {
  date: formatters({ day: 'numeric', month: 'short', year: 'numeric' }),
  time: formatters({ hour: '2-digit', minute: '2-digit' }),
  'date-time': formatters({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
};
const subscribe = () => () => undefined;

interface LocalTimeProps {
  value: string;
  show: keyof typeof FORMATS;
  className?: string;
}

/** A time in the reader's time zone. The server does not know it, so it renders UTC first. */
export function LocalTime({ value, show, className }: LocalTimeProps) {
  const date = new Date(value);
  const text = useSyncExternalStore(
    subscribe,
    () => FORMATS[show].local.format(date),
    () => FORMATS[show].utc.format(date),
  );
  return (
    <time dateTime={value} className={className}>
      {text}
    </time>
  );
}

function formatters(options: Intl.DateTimeFormatOptions) {
  return {
    local: new Intl.DateTimeFormat('en-GB', options),
    utc: new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }),
  };
}
