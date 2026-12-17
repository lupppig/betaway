'use client';

import type { BetResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { BetList } from './bet-list';

/** The player's bets on every event. The page loads them, so a change loads the page again. */
export function RecentBets({ bets }: { bets: BetResponse[] }) {
  const router = useRouter();
  return <BetList bets={bets} showEvent onChange={() => router.refresh()} />;
}
