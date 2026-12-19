'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { ShareLinks } from '@/components/share-links';
import { TextField } from '@/components/text-field';
import { useAction } from '@/lib/use-action';
import { replaceInvite } from '../api';
import type { InviteLink } from '../data';

export function InviteLinkField({ roomId, invite }: { roomId: string; invite: InviteLink }) {
  const router = useRouter();
  const replace = useAction(async () => {
    await replaceInvite(roomId);
    router.refresh();
  });
  const expired = invite.hoursLeft === 0;

  const hours = invite.hoursLeft === 1 ? '1 hour' : `${invite.hoursLeft} hours`;

  return (
    <div className="space-y-4">
      <TextField
        label="Invite link"
        hint={
          expired
            ? 'This link has expired. Create a new one.'
            : `Anyone with a Betaway account can join with it. Expires in ${hours}.`
        }
        readOnly
        value={invite.url}
        onFocus={(event) => event.currentTarget.select()}
      />
      {!expired && <ShareLinks url={invite.url} text="Join my room on Betaway." />}
      <Button
        variant="secondary"
        pendingLabel={replace.pending && 'Creating link…'}
        onClick={replace.run}
      >
        Create new link
      </Button>
      {!expired && (
        <p className="text-sm text-muted">Creating a new link stops this one from working.</p>
      )}
      {replace.error && <Notice tone="error">{replace.error.message}</Notice>}
    </div>
  );
}
