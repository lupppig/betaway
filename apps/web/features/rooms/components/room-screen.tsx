'use client';

import type {
  MatchResponse,
  MatchViewResponse,
  MediaAccessResponse,
  MessagePageResponse,
  RoomResponse,
} from '@betaway/contracts';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useState, type ReactNode } from 'react';
import { ChatPanel } from '@/features/chat/components/chat-panel';
import { useChat } from '@/features/chat/use-chat';
import { committedPlayerIds } from '@/features/matches/commitment';
import { MatchPanel } from '@/features/matches/components/match-panel';
import { useMatch } from '@/features/matches/use-match';
import { useAction } from '@/lib/use-action';
import { requestMediaAccess } from '../api';
import type { InviteLink } from '../data';
import { useRoomEvents } from '../use-room-events';
import type { CallDevices } from './call';
import { CallSide } from './call-side';
import { Lobby } from './lobby';
import { Members } from './members';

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
  initialMessages: MessagePageResponse;
  /** Players this user blocked: their chat is hidden. */
  blockedIds: string[];
  pastMatches: ReactNode;
}

/** Stakes move while players accept, and when a match is cancelled. */
const movesMoney = ({ stake, status }: MatchResponse) =>
  stake > 0 && (status === 'INVITING' || status === 'CANCELLED');

/** A room is either in its lobby or in its call. */
export function RoomScreen({
  room,
  invite,
  accountId,
  initialMatch,
  initialMessages,
  blockedIds,
  pastMatches,
}: RoomScreenProps) {
  const router = useRouter();
  const [devices, setDevices] = useState<CallDevices>({ microphone: true, camera: false });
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
  const chat = useChat(room.id, initialMessages);
  const connected = useRoomEvents(room.id, {
    onEvent(event) {
      switch (event.type) {
        case 'room.updated':
          router.refresh();
          break;
        case 'match.updated':
          match.receiveUpdate(event.match);
          // Adds a finished match to the past ones, and updates the balance in the header.
          if (event.match.status === 'FINISHED' || movesMoney(event.match)) router.refresh();
          break;
        case 'message.posted':
          chat.add(event.message);
          break;
        case 'message.deleted':
          chat.remove(event.messageId);
      }
    },
    onConnect() {
      match.reload();
      chat.reload();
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

  const isHost = invite !== null;
  const chatPanel = (
    <ChatPanel
      roomId={room.id}
      accountId={accountId}
      isHost={isHost}
      chat={chat}
      hiddenAuthorIds={blockedIds}
    />
  );
  const members = (
    <Members
      room={room}
      accountId={accountId}
      isHost={isHost}
      committedIds={committedPlayerIds(match.view.match)}
      blockedIds={blockedIds}
    />
  );

  if (access) {
    return (
      <Call
        roomName={room.name}
        access={access}
        devices={devices}
        onEnd={endCall}
        side={
          <CallSide
            match={matchPanel}
            chat={chatPanel}
            members={members}
            turn={match.view.match && `${match.view.match.id} ${match.view.match.play?.turn}`}
            messages={chat.messages}
            accountId={accountId}
          />
        }
      />
    );
  }
  // A challenge has a link of its own. Someone who joins by the room's link gets no seat.
  const { seats, status } = match.view.match ?? {};
  const hasSeatsLink = typeof seats === 'number' && (status === 'INVITING' || status === 'PLAYING');
  return (
    <Lobby
      room={room}
      invite={hasSeatsLink ? null : invite}
      isHost={isHost}
      devices={devices}
      onDevicesChange={setDevices}
      joining={join.pending}
      problem={join.error?.message ?? callProblem}
      match={matchPanel}
      chat={chatPanel}
      members={members}
      pastMatches={pastMatches}
      onJoin={join.run}
    />
  );
}
