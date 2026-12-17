import 'server-only';
import { getEvents } from '@/features/esports/data';
import { getLobby } from '@/features/lobby/data';
import type { Counts } from './side-navigation';

/** How many events are live and how many challenges are open. Nothing if they cannot be loaded. */
export async function getCounts(): Promise<Counts> {
  try {
    const [events, lobby] = await Promise.all([getEvents(), getLobby()]);
    return { live: countByGame(events.live), open: countByGame(lobby.open) };
  } catch {
    // The page itself reports a failure, so missing counts must not take the frame down.
    return { live: {}, open: {} };
  }
}

function countByGame<Game extends string>(items: { game: Game }[]): Partial<Record<Game, number>> {
  const counts: Partial<Record<Game, number>> = {};
  for (const { game } of items) counts[game] = (counts[game] ?? 0) + 1;
  return counts;
}
