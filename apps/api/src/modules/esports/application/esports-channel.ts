import type { EsportsEventResponse } from '@betaway/contracts';

/** Pushes changes to clients. Delivery is not guaranteed, so save the change first. */
export abstract class EsportsChannel {
  abstract publish(event: EsportsEventResponse): void;
  /** Tells players that their own bets changed. */
  abstract betsChanged(userIds: string[]): void;
}
