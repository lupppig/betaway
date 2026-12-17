import type { MatchResponse } from '@betaway/contracts';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { formatMoney } from '@/lib/money';

/** What is being played for. Shows nothing without a stake. */
export function Pot({ match }: { match: MatchResponse }) {
  if (match.stake === 0) return null;
  const split = match.prizeSplit;
  return (
    <div>
      <p className="font-semibold tabular-nums">
        Pot {formatMoney(match.pot)},{' '}
        {split.length === 1 ? 'winner takes all' : `shared ${split.join('/')}`}
      </p>
      <TestMoneyNotice />
    </div>
  );
}
