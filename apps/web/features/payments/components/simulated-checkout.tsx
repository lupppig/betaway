'use client';

import type { PaymentResponse, SimulatePaymentInput } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextLink } from '@/components/text-link';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { simulatePayment } from '../api';
import { DIRECTION_NAMES } from '../names';

const RESULTS = {
  DEPOSIT: {
    SUCCEEDED: 'Deposit approved. The test money is in your wallet.',
    FAILED: 'Deposit declined. Your balance has not changed.',
  },
  WITHDRAWAL: {
    SUCCEEDED: 'Withdrawal approved. The test money has left your wallet.',
    FAILED: 'Withdrawal declined. The test money is back in your wallet.',
  },
};

/** Stands in for the payment company's page. The player chooses how the payment ends. */
export function SimulatedCheckout({ payment: initial }: { payment: PaymentResponse }) {
  const router = useRouter();
  const [payment, setPayment] = useState(initial);
  const finish = useAction(async (outcome: SimulatePaymentInput['outcome']) => {
    setPayment(await simulatePayment(payment.id, { outcome }));
    // Updates the balance in the header.
    router.refresh();
  });
  const { direction, amount, status } = payment;

  return (
    <div className="space-y-6">
      <div className="rounded-md bg-ink p-5 text-ground sm:p-6">
        <p className="font-medium">{DIRECTION_NAMES[direction]}</p>
        <p className="mt-2 font-display text-5xl leading-none font-bold tabular-nums">
          {formatMoney(amount)}
        </p>
      </div>
      {status === 'PENDING' ? (
        <>
          <p className="text-muted">
            Betaway is not connected to a payment company yet, so you choose the result. No real
            money moves.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button
              pendingLabel={finish.pending && 'Sending…'}
              onClick={() => finish.run('SUCCEEDED')}
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              pendingLabel={finish.pending && 'Sending…'}
              onClick={() => finish.run('FAILED')}
            >
              Decline
            </Button>
          </div>
          {finish.error && <Notice tone="error">{finish.error.message}</Notice>}
        </>
      ) : (
        <Notice tone={status === 'SUCCEEDED' ? 'success' : 'error'}>
          {RESULTS[direction][status]}
        </Notice>
      )}
      <TextLink href="/wallet">Back to wallet</TextLink>
    </div>
  );
}
