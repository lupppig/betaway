import type { ReactNode } from 'react';

const TONES = {
  error: 'border-danger/60 bg-danger/10 text-danger',
  success: 'border-positive/60 bg-positive/10 text-positive',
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
      className={`rounded-sm border px-4 py-3 ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
