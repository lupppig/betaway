import type { PaymentResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { TextLink } from '@/components/text-link';
import { formatMoney } from '@/lib/money';
import { DIRECTION_NAMES } from '../names';

export function PendingPayments({ payments }: { payments: PaymentResponse[] }) {
  return (
    <section aria-labelledby="pending-heading" className="mt-12">
      <h2 id="pending-heading" className="mb-4 text-2xl font-semibold">
        Waiting for a result
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {payments.map(({ id, direction, amount, createdAt }) => (
          <li key={id} className="flex items-center justify-between gap-6 py-4">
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
