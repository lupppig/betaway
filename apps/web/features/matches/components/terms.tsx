import type { MatchResponse } from '@betaway/contracts';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { formatMoney } from '@/lib/money';
import { placeName, splitPot } from '../prizes';

/** The bet slip: what each player stakes, and what each place wins. */
export function Terms({ match }: { match: MatchResponse }) {
  if (match.stake === 0) return <p className="text-muted">No stake.</p>;
  const inviting = match.status === 'INVITING';
  // The pot so far would show prizes smaller than the stake, so this counts everyone who can play.
  const possible = match.players.filter(({ status }) => status !== 'DECLINED').length;
  const pot = inviting ? match.stake * possible : match.pot;
  const prizes = splitPot(pot, match.prizeSplit);
  return (
    <div className="space-y-2">
      <dl
        aria-label="Terms"
        className="divide-y divide-dashed divide-ground/25 rounded-md bg-ink px-4 py-1 text-ground tabular-nums"
      >
        <Row label="Stake each" value={formatMoney(match.stake)} />
        <Row label={inviting ? `Pot if all ${possible} play` : 'Pot'} value={formatMoney(pot)} />
        {prizes.map(({ percent, amount }, index) => (
          <Row
            key={index}
            label={`${placeName(index)} place, ${percent}%`}
            value={formatMoney(amount)}
          />
        ))}
      </dl>
      <TestMoneyNotice />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
