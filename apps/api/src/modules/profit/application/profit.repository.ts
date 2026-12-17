import type { ProfitGroup } from '../domain/profit.js';

/** Where a period starts and how long its steps are. */
export interface Steps {
  startsAt: Date;
  steps: number;
  stepSeconds: number;
}

/** Reads the ledger. Nothing is stored twice, so a profit cannot disagree with the money. */
export abstract class ProfitRepository {
  /** Every result that the player ever had, added up by step and game. */
  abstract groups(userId: string, steps: Steps): Promise<ProfitGroup[]>;
}
