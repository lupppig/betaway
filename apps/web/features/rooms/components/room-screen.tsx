'use client';

import type { MediaAccessResponse, RoomResponse } from '@betaway/contracts';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAction } from '@/lib/use-action';
import { requestMediaAccess } from '../api';
import type { InviteLink } from '../data';
import type { CallDevices } from './call';
import { Lobby } from './lobby';

// The media library is large, so it loads only when someone joins a call.
const Call = dynamic(() => import('./call').then((module) => module.Call), {
  ssr: false,
  loading: () => (
    <p role="status" className="px-6 py-16 text-center text-xl text-muted">
      Loading the call…
    </p>
  ),
});

const LOBBY_REFRESH_MS = 10_000;

interface RoomScreenProps {
  room: RoomResponse;
  invite: InviteLink | null;
  accountId: string;
}

/** A room is either in its lobby or in its call. */
export function RoomScreen({ room, invite, accountId }: RoomScreenProps) {
  const router = useRouter();
  const [devices, setDevices] = useState<CallDevices>({ microphone: true, camera: true });
  const [access, setAccess] = useState<MediaAccessResponse | null>(null);
  const [callProblem, setCallProblem] = useState<string | null>(null);
  const inCall = access !== null;

  const join = useAction(async () => {
    setCallProblem(null);
    setAccess(await requestMediaAccess(room.id));
  });

  const endCall = useCallback(
    (problem: string | null) => {
      setAccess(null);
      setCallProblem(problem);
      router.refresh();
    },
    [router],
  );

  // Shows who has joined since the page loaded.
  useEffect(() => {
    if (inCall) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, LOBBY_REFRESH_MS);
    return () => clearInterval(timer);
  }, [inCall, router]);

  if (access) {
    return <Call roomName={room.name} access={access} devices={devices} onEnd={endCall} />;
  }
  return (
    <Lobby
      room={room}
      invite={invite}
      accountId={accountId}
      devices={devices}
      onDevicesChange={setDevices}
      joining={join.pending}
      problem={join.error?.message ?? callProblem}
      onJoin={join.run}
    />
  );
}
