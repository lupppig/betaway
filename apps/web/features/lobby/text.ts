import { CLOCK_INCREMENT_SECONDS, type LobbyGameResponse } from '@betaway/contracts';

/** The terms besides the stake, such as "5 min + 3 s". */
export function formatOf({ totalRounds, clockMinutes, seats }: LobbyGameResponse): string {
  const parts = [
    totalRounds !== null && `${totalRounds} rounds`,
    clockMinutes !== null && `${clockMinutes} min + ${CLOCK_INCREMENT_SECONDS} s`,
    clockMinutes === null && `${seats} players`,
  ];
  return parts.filter(Boolean).join(', ');
}
