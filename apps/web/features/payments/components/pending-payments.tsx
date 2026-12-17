import type { PaymentResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { TextLink } from '@/components/text-link';
import { formatMoney } from '@/lib/money';
import { DIRECTION_NAMES } from '../names';

export function PendingPayments({ payments }: { payments: PaymentResponse[] }) {
  return (
    <section aria-labelledby="pending-heading">
      <h2 id="pending-heading" className="mb-2 text-lg font-bold">
        Waiting for a result
      </h2>
      <ul className="divide-y divide-line rounded-lg bg-surface">
        {payments.map(({ id, direction, amount, createdAt }) => (
          <li key={id} className="flex items-center justify-between gap-6 px-4 py-3">
            <div>
              <p className="font-semibold tabular-nums">
                {DIRECTION_NAMES[direction]} of {formatMoney(amount)}
              </p>
              <LocalTime value={createdAt} show="date-time" className="text-sm text-muted" />
            </div>
            <TextLink href={`/wallet/payments/${id}`}>Continue</TextLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
