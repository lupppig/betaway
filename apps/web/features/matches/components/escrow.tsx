import { LockKeyIcon } from '@phosphor-icons/react';
import type { MatchResponse } from '@betaway/contracts';
import { formatMoney } from '@/lib/money';

/** The stakes that are locked until the match is settled. Shows nothing without a stake. */
export function Escrow({ match }: { match: MatchResponse }) {
  if (match.stake === 0) return null;
  const split = match.prizeSplit;
  return (
    <div className="flex items-center gap-3 rounded-md bg-surface-raised px-4 py-3">
      <LockKeyIcon aria-hidden weight="fill" className="size-6 shrink-0 text-brand" />
      <div className="min-w-0">
        <p className="font-bold tabular-nums">{formatMoney(match.pot)} in escrow</p>
        <p className="text-sm text-muted">
          {split.length === 1 ? 'Winner takes all' : `Shared ${split.join('/')}`}, test money
        </p>
      </div>
    </div>
  );
}
