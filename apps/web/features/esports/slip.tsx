'use client';

import type { EsportsEventResponse, Outcome } from '@betaway/contracts';
import { createContext, useContext, useState, type ReactNode } from 'react';

/** What the player is about to bet on. */
export interface Selection {
  /** As it was when they chose. The slip follows it from there. */
  event: EsportsEventResponse;
  marketId: string;
  outcome: Outcome;
}

interface Slip {
  selection: Selection | null;
  select: (selection: Selection | null) => void;
}

const SlipContext = createContext<Slip | null>(null);

/** Keeps the selection while the player moves between pages. */
export function SlipProvider({ children }: { children: ReactNode }) {
  const [selection, select] = useState<Selection | null>(null);
  return <SlipContext value={{ selection, select }}>{children}</SlipContext>;
}

export function useSlip(): Slip {
  const slip = useContext(SlipContext);
  if (!slip) throw new Error('useSlip needs a SlipProvider above it');
  return slip;
}
