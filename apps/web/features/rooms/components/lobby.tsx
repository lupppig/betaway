import type { RoomResponse } from '@betaway/contracts';
import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import type { InviteLink } from '../data';
import type { CallDevices } from './call';
import { EndMembership } from './end-membership';
import { InviteLinkField } from './invite-link-field';
import { Seats } from './seats';

interface LobbyProps {
  room: RoomResponse;
  invite: InviteLink | null;
  isHost: boolean;
  devices: CallDevices;
  onDevicesChange: (devices: CallDevices) => void;
  joining: boolean;
  problem: string | null;
  match: ReactNode;
  chat: ReactNode;
  members: ReactNode;
  pastMatches: ReactNode;
  onJoin: () => void;
}

export function Lobby({
  room,
  invite,
  isHost,
  devices,
  onDevicesChange,
  joining,
  problem,
  match,
  chat,
  members,
  pastMatches,
  onJoin,
}: LobbyProps) {
  return (
    <main className="grid max-w-6xl *:min-w-0 gap-6 px-4 py-5 sm:px-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight break-words">{room.name}</h1>
          <Seats taken={room.members.length} />
        </div>
        {match}
        {pastMatches}
      </div>
      <div className="space-y-5">
        {chat}
        {members}
        <section aria-labelledby="call-heading" className="rounded-lg bg-surface p-5">
          <h2 id="call-heading" className="text-lg font-bold">
            Audio and video call
          </h2>
          <fieldset className="mt-3 space-y-1">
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
          <p className="mt-2 text-sm text-muted">
            Your camera starts off, so nobody sees your face unless you turn it on.
          </p>
          <div className="mt-3 space-y-4">
            {problem && <Notice tone="error">{problem}</Notice>}
            <Button className="w-full" pendingLabel={joining && 'Joining…'} onClick={onJoin}>
              Join call
            </Button>
          </div>
        </section>
        {invite && <InviteLinkField roomId={room.id} invite={invite} />}
        <EndMembership roomId={room.id} isHost={isHost} />
      </div>
    </main>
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
