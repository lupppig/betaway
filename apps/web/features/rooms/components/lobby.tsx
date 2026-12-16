import type { RoomMemberResponse, RoomResponse } from '@betaway/contracts';
import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import type { InviteLink } from '../data';
import { nameOf } from '@/lib/names';
import type { CallDevices } from './call';
import { EndMembership } from './end-membership';
import { InviteLinkField } from './invite-link-field';
import { Seats } from './seats';

interface LobbyProps {
  room: RoomResponse;
  invite: InviteLink | null;
  accountId: string;
  devices: CallDevices;
  onDevicesChange: (devices: CallDevices) => void;
  joining: boolean;
  problem: string | null;
  match: ReactNode;
  chat: ReactNode;
  pastMatches: ReactNode;
  onJoin: () => void;
}

export function Lobby({
  room,
  invite,
  accountId,
  devices,
  onDevicesChange,
  joining,
  problem,
  match,
  chat,
  pastMatches,
  onJoin,
}: LobbyProps) {
  return (
    <main className="mx-auto grid max-w-6xl *:min-w-0 gap-x-16 gap-y-12 px-6 py-10 sm:px-12 lg:grid-cols-[1.2fr_1fr] lg:py-14">
      <div>
        <h1 className="text-4xl font-bold tracking-tight break-words sm:text-6xl">{room.name}</h1>
        <div className="mt-5">
          <Seats taken={room.members.length} />
        </div>
        <div className="mt-8">{match}</div>
        <ul aria-label="Members" className="mt-8 divide-y divide-line border-y border-line">
          {room.members.map((member) => (
            <Member key={member.id} member={member} isYou={member.id === accountId} />
          ))}
        </ul>
        {pastMatches}
      </div>
      <div className="space-y-12">
        <section aria-labelledby="call-heading" className="rounded-md bg-surface p-6 sm:p-8">
          <h2 id="call-heading" className="text-2xl font-semibold">
            Audio and video call
          </h2>
          <fieldset className="mt-5 space-y-1">
            <legend className="sr-only">Join with</legend>
            <DeviceCheckbox
              label="Microphone on"
              checked={devices.microphone}
              onChange={(microphone) => onDevicesChange({ ...devices, microphone })}
            />
            <DeviceCheckbox
              label="Camera on"
              checked={devices.camera}
              onChange={(camera) => onDevicesChange({ ...devices, camera })}
            />
          </fieldset>
          <div className="mt-5 space-y-4">
            {problem && <Notice tone="error">{problem}</Notice>}
            <Button className="w-full" pendingLabel={joining && 'Joining…'} onClick={onJoin}>
              Join call
            </Button>
          </div>
        </section>
        {chat}
        {invite && <InviteLinkField roomId={room.id} invite={invite} />}
        <EndMembership roomId={room.id} isHost={invite !== null} />
      </div>
    </main>
  );
}

function Member({ member, isYou }: { member: RoomMemberResponse; isYou: boolean }) {
  return (
    <li className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-lg font-semibold break-words">
          {nameOf(member)}
          {isYou && <span className="font-normal text-muted"> (you)</span>}
        </p>
        {member.role === 'HOST' && <p className="text-sm text-muted">Host</p>}
      </div>
      <p className={member.connected ? 'shrink-0 font-semibold text-lime' : 'shrink-0 text-muted'}>
        {member.connected ? 'In the call' : 'Not in the call'}
      </p>
    </li>
  );
}

interface DeviceCheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function DeviceCheckbox({ label, checked, onChange }: DeviceCheckboxProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="size-5"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
