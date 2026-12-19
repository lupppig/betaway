'use client';

import type { BlockedPlayersResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { unblockPlayer } from '../api';

/** The players this user blocked, each with a way to unblock them. */
export function BlockedPlayers({ players }: { players: BlockedPlayersResponse }) {
  if (players.length === 0) {
    return <p className="text-muted">You have not blocked anyone.</p>;
  }
  return (
    <ul aria-label="Blocked players" className="divide-y divide-line rounded-lg bg-surface">
      {players.map((player) => (
        <BlockedPlayer key={player.id} player={player} />
      ))}
    </ul>
  );
}

function BlockedPlayer({ player }: { player: BlockedPlayersResponse[number] }) {
  const router = useRouter();
  const unblock = useAction(async () => {
    await unblockPlayer(player.id);
    router.refresh();
  });
  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 font-semibold wrap-anywhere">{player.name}</p>
        <Button
          variant="secondary"
          aria-label={`Unblock ${player.name}`}
          className="shrink-0"
          pendingLabel={unblock.pending && 'Saving…'}
          onClick={unblock.run}
        >
          Unblock
        </Button>
      </div>
      {unblock.error && <Notice tone="error">{unblock.error.message}</Notice>}
    </li>
  );
}
