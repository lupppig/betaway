'use client';

import { TEST_MONEY_GRANT } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { topUp } from '../api';

export function TopUpButton() {
  const router = useRouter();
  const add = useAction(async () => {
    await topUp();
    router.refresh();
  });
  return (
    <div className="space-y-3">
      <Button variant="secondary" pendingLabel={add.pending && 'Adding…'} onClick={add.run}>
        Add {formatMoney(TEST_MONEY_GRANT)} test money
      </Button>
      {add.error && <Notice tone="error">{add.error.message}</Notice>}
    </div>
  );
}
