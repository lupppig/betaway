'use client';

import { MAX_PAYMENT, MIN_PAYMENT, MINOR_UNITS, type CreatePaymentInput } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { createId } from '@/lib/create-id';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { startPayment } from '../api';

type Direction = CreatePaymentInput['direction'];

/** One amount, to deposit or to withdraw. */
export function PaymentForm() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();
  const [direction, setDirection] = useState<Direction>('DEPOSIT');
  /** The last payment tried. Trying it again keeps its ID, so it cannot be paid twice. */
  const attempt = useRef<CreatePaymentInput | null>(null);

  const start = useAction(async (next: Direction, amount: number) => {
    if (attempt.current?.direction !== next || attempt.current.amount !== amount) {
      attempt.current = { id: createId(), direction: next, amount };
    }
    const { checkoutUrl } = await startPayment(attempt.current);
    attempt.current = null;
    router.push(checkoutUrl);
  });

  function submit(next: Direction) {
    const amount = readNaira(text);
    if (amount === null || amount < MIN_PAYMENT || amount > MAX_PAYMENT) {
      setProblem(
        `Enter a whole amount from ${formatMoney(MIN_PAYMENT)} to ${formatMoney(MAX_PAYMENT)}.`,
      );
      return;
    }
    setProblem(undefined);
    setDirection(next);
    start.run(next, amount);
  }

  return (
    <form
      noValidate
      aria-label="Deposit or withdraw"
      className="mt-8 max-w-md space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!start.pending) submit('DEPOSIT');
      }}
    >
      <TextField
        label="Amount, in naira"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={problem}
      />
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="submit"
          pendingLabel={start.pending && direction === 'DEPOSIT' && 'Starting…'}
        >
          Deposit
        </Button>
        <Button
          variant="secondary"
          pendingLabel={start.pending && direction === 'WITHDRAWAL' && 'Starting…'}
          onClick={() => {
            if (!start.pending) submit('WITHDRAWAL');
          }}
        >
          Withdraw
        </Button>
      </div>
      {start.error && <Notice tone="error">{start.error.message}</Notice>}
    </form>
  );
}

/** Whole naira as kobo, such as 5000 or 5,000. Null for anything else. */
function readNaira(text: string): number | null {
  const digits = text.trim();
  if (!/^(\d{1,9}|\d{1,3}(,\d{3}){1,2})$/.test(digits)) return null;
  return Number(digits.replaceAll(',', '')) * MINOR_UNITS;
}
