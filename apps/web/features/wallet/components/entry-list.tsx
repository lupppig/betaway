import type { WalletEntryResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { formatMoney } from '@/lib/money';

const KIND_NAMES: Record<WalletEntryResponse['kind'], string> = {
  GRANT: 'Test money added',
  STAKE: 'Stake placed',
  RETURN: 'Stake returned',
  PRIZE: 'Prize won',
  WINNINGS: 'Bet won',
  DEPOSIT: 'Deposit (simulated)',
  WITHDRAWAL: 'Withdrawal (simulated)',
  WITHDRAWAL_RETURN: 'Withdrawal returned',
};

export function EntryList({ entries }: { entries: WalletEntryResponse[] }) {
  return (
    <ol aria-label="Transactions" className="divide-y divide-line border-y border-line">
      {entries.map(({ id, kind, amount, createdAt }) => (
        <li key={id} className="flex items-center justify-between gap-6 py-4">
          <div>
            <p className="font-semibold">{KIND_NAMES[kind]}</p>
            <LocalTime value={createdAt} show="date-time" className="text-sm text-muted" />
          </div>
          <p
            className={`font-display text-xl font-bold tabular-nums ${kind === 'PRIZE' || kind === 'WINNINGS' ? 'text-lime' : ''}`}
          >
            {amount > 0 ? '+' : '−'}
            {formatMoney(Math.abs(amount))}
          </p>
        </li>
      ))}
    </ol>
  );
}
