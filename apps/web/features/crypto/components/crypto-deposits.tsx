import type { CryptoDepositResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { formatMoney } from '@/lib/money';
import { STATUS_NAMES } from '../names';

const COINS: Record<CryptoDepositResponse['asset'], string> = {
  USDT_TRON: 'USDT on Tron',
  USDT_BSC: 'USDT on BNB Smart Chain',
  USDC_SOLANA: 'USDC on Solana',
};

/** The player's crypto deposits, the newest first. */
export function CryptoDeposits({ deposits }: { deposits: CryptoDepositResponse[] }) {
  return (
    <section aria-labelledby="crypto-deposits-heading">
      <h2 id="crypto-deposits-heading" className="mb-2 text-lg font-bold">
        Crypto deposits
      </h2>
      <ul className="divide-y divide-line rounded-lg bg-surface">
        {deposits.map(({ id, asset, cryptoAmount, status, credited, createdAt }) => (
          <li key={id} className="flex items-center justify-between gap-6 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold break-words tabular-nums">
                {cryptoAmount} {COINS[asset]}
              </p>
              <p className="text-sm text-muted">
                <LocalTime value={createdAt} show="date-time" />, {STATUS_NAMES[status]}
              </p>
            </div>
            {credited !== null && (
              <p className="shrink-0 font-display text-lg font-bold text-positive tabular-nums">
                +{formatMoney(credited)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
