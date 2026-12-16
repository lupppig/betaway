'use client';

import type { MatchViewResponse, MediaAccessResponse, RoomResponse } from '@betaway/contracts';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { MatchPanel } from '@/features/matches/components/match-panel';
import { useMatch } from '@/features/matches/use-match';
import { useAction } from '@/lib/use-action';
import { requestMediaAccess } from '../api';
import type { InviteLink } from '../data';
import { useRoomEvents } from '../use-room-events';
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

interface RoomScreenProps {
  room: RoomResponse;
  invite: InviteLink | null;
  accountId: string;
  initialMatch: MatchViewResponse;
}

/** A room is either in its lobby or in its call. */
export function RoomScreen({ room, invite, accountId, initialMatch }: RoomScreenProps) {
  const router = useRouter();
  const [devices, setDevices] = useState<CallDevices>({ microphone: true, camera: true });
  const [access, setAccess] = useState<MediaAccessResponse | null>(null);
  const [callProblem, setCallProblem] = useState<string | null>(null);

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

  const match = useMatch(room.id, initialMatch);
  const connected = useRoomEvents(room.id, {
    onEvent(event) {
      if (event.type === 'match.updated') match.receiveUpdate(event.match);
      else router.refresh();
    },
    onConnect() {
      match.reload();
      router.refresh();
    },
  });
  const matchPanel = (
    <MatchPanel
      room={room}
      accountId={accountId}
      view={match.view}
      connected={connected}
      onChange={match.receive}
    />
  );

  if (access) {
    return (
      <Call
        roomName={room.name}
        access={access}
        devices={devices}
        match={matchPanel}
        onEnd={endCall}
      />
    );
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
      match={matchPanel}
      onJoin={join.run}
    />
  );
}
