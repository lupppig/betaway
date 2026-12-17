import type { WalletEntryResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { formatMoney } from '@/lib/money';

const KIND_NAMES: Record<WalletEntryResponse['kind'], string> = {
  GRANT: 'Test money added',
  STAKE: 'Stake into escrow',
  RETURN: 'Stake returned from escrow',
  PRIZE: 'Prize paid from escrow',
  WINNINGS: 'Bet won, paid from escrow',
  DEPOSIT: 'Deposit (simulated)',
  WITHDRAWAL: 'Withdrawal (simulated)',
  WITHDRAWAL_RETURN: 'Withdrawal returned',
};

export function EntryList({ entries }: { entries: WalletEntryResponse[] }) {
  return (
    <ol aria-label="Transactions" className="divide-y divide-line rounded-lg bg-surface">
      {entries.map(({ id, kind, amount, createdAt }) => (
        <li key={id} className="flex items-center justify-between gap-6 px-4 py-3">
          <div>
            <p className="font-bold">{KIND_NAMES[kind]}</p>
            <LocalTime value={createdAt} show="date-time" className="text-sm text-muted" />
          </div>
          <p
            className={`font-display text-lg font-extrabold tabular-nums ${kind === 'PRIZE' || kind === 'WINNINGS' ? 'text-positive' : ''}`}
          >
            {amount > 0 ? '+' : '−'}
            {formatMoney(Math.abs(amount))}
          </p>
        </li>
      ))}
    </ol>
  );
}
