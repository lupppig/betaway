'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { useAction } from '@/lib/use-action';
import { replaceInvite } from '../api';
import type { InviteLink } from '../data';

export function InviteLinkField({ roomId, invite }: { roomId: string; invite: InviteLink }) {
  const router = useRouter();
  const [copied, setCopied] = useState<{ url: string; ok: boolean } | null>(null);
  const replace = useAction(async () => {
    await replaceInvite(roomId);
    router.refresh();
  });
  const expired = invite.hoursLeft === 0;

  async function copy() {
    const ok = await navigator.clipboard.writeText(invite.url).then(
      () => true,
      () => false,
    );
    setCopied({ url: invite.url, ok });
  }

  // A replaced link has not been copied yet.
  const result = copied?.url === invite.url ? copied : null;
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
      <div className="flex flex-wrap gap-3">
        {!expired && (
          <Button onClick={() => void copy()}>{result?.ok ? 'Copied' : 'Copy link'}</Button>
        )}
        <Button
          variant="secondary"
          pendingLabel={replace.pending && 'Creating link…'}
          onClick={replace.run}
        >
          Create new link
        </Button>
      </div>
      {!expired && (
        <p className="text-sm text-muted">Creating a new link stops this one from working.</p>
      )}
      <p role="status" className="sr-only">
        {result?.ok && 'Invite link copied.'}
      </p>
      {result?.ok === false && (
        <Notice tone="error">The browser blocked copying. Select the link and copy it.</Notice>
      )}
      {replace.error && <Notice tone="error">{replace.error.message}</Notice>}
    </div>
  );
}
