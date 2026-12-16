'use client';

import type { RoomInvitePreviewResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { FormHeading } from '@/features/accounts/components/form-heading';
import { useAction } from '@/lib/use-action';
import { joinRoom } from '../api';
import { nameOf } from '@/lib/names';
import { Seats } from './seats';

interface JoinRoomProps {
  token: string;
  preview: RoomInvitePreviewResponse;
}

export function JoinRoom({ token, preview }: JoinRoomProps) {
  const router = useRouter();
  const join = useAction(async () => {
    const room = await joinRoom({ token });
    router.replace(`/rooms/${room.id}`);
  });

  return (
    <>
      <FormHeading title={preview.roomName}>{nameOf(preview.host)} invited you.</FormHeading>
      <div className="space-y-5">
        <Seats taken={preview.memberCount} />
        {join.error && <Notice tone="error">{join.error.message}</Notice>}
        <Button className="w-full" pendingLabel={join.pending && 'Joining…'} onClick={join.run}>
          Join room
        </Button>
      </div>
    </>
  );
}
