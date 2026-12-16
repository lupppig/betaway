'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { closeRoom, leaveRoom } from '../api';

const COPY = {
  host: {
    action: 'Close room',
    pending: 'Closing…',
    warning: 'This ends the call for everyone. A closed room cannot be reopened.',
  },
  player: {
    action: 'Leave room',
    pending: 'Leaving…',
    warning: 'This frees your seat. You need an invite link to come back.',
  },
};

/** The host closes the room. Everyone else leaves it. Both ask for confirmation. */
export function EndMembership({ roomId, isHost }: { roomId: string; isHost: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { action, pending, warning } = COPY[isHost ? 'host' : 'player'];
  const end = useAction(async () => {
    await (isHost ? closeRoom : leaveRoom)(roomId);
    router.replace('/rooms');
    router.refresh();
  });

  if (!confirming) {
    return (
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        {action}
      </Button>
    );
  }
  return (
    <div className="space-y-4">
      <p role="alert">{warning}</p>
      {end.error && <Notice tone="error">{end.error.message}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button variant="danger" autoFocus pendingLabel={end.pending && pending} onClick={end.run}>
          {action}
        </Button>
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
