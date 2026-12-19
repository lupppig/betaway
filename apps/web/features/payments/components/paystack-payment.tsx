import type { PaymentResponse } from '@betaway/contracts';
import { ButtonLink } from '@/components/button-link';
import { Notice } from '@/components/notice';
import { RefreshEvery } from '@/components/refresh-every';
import { TextLink } from '@/components/text-link';
import { formatMoney } from '@/lib/money';
import { DIRECTION_NAMES } from '../names';

const RESULTS = {
  SUCCEEDED: 'Deposit received. The test money is in your wallet.',
  FAILED: 'Deposit not completed. Your balance has not changed.',
};

/**
 * A deposit that Paystack handles, in test mode. Loading this page asks Paystack for the result,
 * so the player sees it on their return from the checkout.
 */
export function PaystackPayment({ payment }: { payment: PaymentResponse }) {
  const { direction, amount, status, checkoutUrl } = payment;
  return (
    <div className="space-y-6">
      <div className="rounded-lg bg-surface p-5">
        <p className="font-medium">{DIRECTION_NAMES[direction]}</p>
        <p className="mt-2 font-display text-4xl leading-none font-extrabold tabular-nums">
          {formatMoney(amount)}
        </p>
      </div>
      {status === 'PENDING' ? (
        <>
          <RefreshEvery seconds={5} />
          <p className="text-muted">
            Waiting for Paystack. Paystack is in test mode: pay with one of its test cards, and no
            real money moves. This page updates when Paystack confirms.
          </p>
          {checkoutUrl && (
            <ButtonLink href={checkoutUrl} className="w-full">
              Pay with Paystack
            </ButtonLink>
          )}
        </>
      ) : (
        <Notice tone={status === 'SUCCEEDED' ? 'success' : 'error'}>{RESULTS[status]}</Notice>
      )}
      <TextLink href="/wallet">Back to wallet</TextLink>
    </div>
  );
}
