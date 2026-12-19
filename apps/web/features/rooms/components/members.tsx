'use client';

import type { RoomMemberResponse, RoomResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PlayerSafety } from '@/features/safety/components/player-safety';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { allowBack, removeMember } from '../api';
import { ShowName } from './show-name';

interface MembersProps {
  room: RoomResponse;
  accountId: string;
  isHost: boolean;
  /** Players the host cannot remove until the match ends. */
  committedIds: string[];
  /** Players this user blocked. */
  blockedIds: string[];
}

/** Everyone in the room and, for the host, the controls to remove them or let them back in. */
export function Members({ room, accountId, isHost, committedIds, blockedIds }: MembersProps) {
  const you = room.members.find(({ id }) => id === accountId);
  return (
    <div>
      {you && <ShowName roomId={room.id} you={you} />}
      <ul aria-label="Members" className="divide-y divide-line rounded-lg bg-surface">
        {room.members.map((member) => (
          <Member
            key={member.id}
            roomId={room.id}
            member={member}
            isYou={member.id === accountId}
            isBlocked={blockedIds.includes(member.id)}
            removal={
              !isHost || member.id === accountId
                ? 'hidden'
                : committedIds.includes(member.id)
                  ? 'locked'
                  : 'allowed'
            }
          />
        ))}
      </ul>
      {room.removed.length > 0 && (
        <section aria-labelledby="removed-heading" className="mt-8">
          <h2 id="removed-heading" className="font-semibold">
            Removed
          </h2>
          <p className="mt-1 text-sm text-muted">They cannot rejoin, even with an invite link.</p>
          <ul className="mt-3 divide-y divide-line rounded-lg bg-surface">
            {room.removed.map((person) => (
              <RemovedPerson key={person.id} roomId={room.id} person={person} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface MemberProps {
  roomId: string;
  member: RoomMemberResponse;
  isYou: boolean;
  isBlocked: boolean;
  removal: 'hidden' | 'locked' | 'allowed';
}

function Member({ roomId, member, isYou, isBlocked, removal }: MemberProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const remove = useAction(async () => {
    await removeMember(roomId, member.id);
    router.refresh();
  });
  const name = nameOf(member);

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <Avatar name={name} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="font-bold wrap-anywhere">
            {name}
            {isYou && <span className="font-normal text-muted"> (you)</span>}
            {isBlocked && <span className="font-normal text-muted"> (blocked)</span>}
          </p>
          <p className="text-sm text-muted first-letter:uppercase">
            {member.role === 'HOST' && 'Host, '}
            <span className={member.connected ? 'font-semibold text-positive' : ''}>
              {member.connected ? 'in the call' : 'not in the call'}
            </span>
          </p>
        </div>
        {removal === 'locked' && (
          <p className="shrink-0 text-right text-sm text-muted">Locked in until the match ends</p>
        )}
        {removal === 'allowed' && !confirming && (
          <Button
            variant="secondary"
            aria-label={`Remove ${name}`}
            className="shrink-0"
            onClick={() => setConfirming(true)}
          >
            Remove
          </Button>
        )}
      </div>
      {!isYou && !isBlocked && !confirming && (
        <PlayerSafety player={{ id: member.id, name }} roomId={roomId} />
      )}
      {/* Stays open if they accept a match meanwhile, so that the refusal can be read. */}
      {confirming && removal !== 'hidden' && (
        <div className="mt-4 space-y-4">
          <p role="alert">
            Remove {name}? They leave the call and cannot rejoin until you let them back in.
          </p>
          {remove.error && <Notice tone="error">{remove.error.message}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="danger"
              autoFocus
              pendingLabel={remove.pending && 'Removing…'}
              onClick={remove.run}
            >
              Remove {name}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

interface RemovedPersonProps {
  roomId: string;
  person: RoomResponse['removed'][number];
}

function RemovedPerson({ roomId, person }: RemovedPersonProps) {
  const router = useRouter();
  const allow = useAction(async () => {
    await allowBack(roomId, person.id);
    router.refresh();
  });
  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 font-semibold wrap-anywhere">{nameOf(person)}</p>
        <Button
          variant="secondary"
          aria-label={`Let ${nameOf(person)} back in`}
          className="shrink-0"
          pendingLabel={allow.pending && 'Saving…'}
          onClick={allow.run}
        >
          Let back in
        </Button>
      </div>
      {allow.error && <Notice tone="error">{allow.error.message}</Notice>}
    </li>
  );
}
