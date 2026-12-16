import type { ReactNode } from 'react';

const TONES = {
  error: 'border-danger text-danger',
  success: 'border-positive text-positive',
};

interface NoticeProps {
  tone: keyof typeof TONES;
  children: ReactNode;
}

/** A message about the result of an action. Screen readers announce it when it appears. */
export function Notice({ tone, children }: NoticeProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-4 py-3 ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
