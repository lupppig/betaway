'use client';

import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useTracks,
} from '@livekit/components-react';
import type { MediaAccessResponse } from '@betaway/contracts';
import {
  ConnectionError,
  ConnectionState,
  DisconnectReason,
  Track,
  type MediaDeviceFailure,
  type RoomOptions,
} from 'livekit-client';
import { useState, type ReactNode } from 'react';
import { CallControls } from './call-controls';
import { ParticipantTile } from './participant-tile';

export interface CallDevices {
  microphone: boolean;
  camera: boolean;
}

/** Why the browser did not provide a device, for each kind that failed. */
export type DeviceFailures = Partial<Record<MediaDeviceKind, MediaDeviceFailure>>;

// Sends and receives only the video quality that is on screen.
const ROOM_OPTIONS: RoomOptions = { adaptiveStream: true, dynacast: true };

const END_MESSAGES: Partial<Record<DisconnectReason, string>> = {
  [DisconnectReason.DUPLICATE_IDENTITY]:
    'You joined this call in another tab or on another device.',
  [DisconnectReason.PARTICIPANT_REMOVED]: 'You were removed from this call.',
  [DisconnectReason.ROOM_DELETED]: 'The host closed this room.',
};
const CONNECTION_LOST = 'The call was disconnected. Check your connection, then join again.';
const CONNECTION_FAILED =
  'We could not connect you to the call. Check your connection, then try again.';

interface CallProps {
  roomName: string;
  access: MediaAccessResponse;
  /** What to switch on when the call starts. */
  devices: CallDevices;
  /** Shown beside the videos, and above them on phones. */
  side: ReactNode;
  /** Called with a message if the call ended for any reason but the user leaving. */
  onEnd: (problem: string | null) => void;
}

export function Call({ roomName, access, devices, side, onEnd }: CallProps) {
  const [failures, setFailures] = useState<DeviceFailures>({});

  return (
    <LiveKitRoom
      serverUrl={access.url}
      token={access.token}
      audio={devices.microphone}
      video={devices.camera}
      options={ROOM_OPTIONS}
      onDisconnected={(reason) => {
        // Leaving is handled by its button. React also disconnects when it remounts this.
        if (reason === DisconnectReason.CLIENT_INITIATED) return;
        onEnd((reason !== undefined && END_MESSAGES[reason]) || CONNECTION_LOST);
      }}
      onError={(error) => {
        // Device errors arrive here too, and onMediaDeviceFailure handles them.
        if (error instanceof ConnectionError) onEnd(CONNECTION_FAILED);
      }}
      onMediaDeviceFailure={(failure, kind) => {
        if (kind) setFailures((current) => ({ ...current, [kind]: failure }));
      }}
    >
      <main className="flex min-h-[calc(100dvh-10.5rem)] flex-col sm:min-h-[calc(100dvh-5.5rem)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-4 sm:px-6">
          <h1 className="text-2xl font-extrabold tracking-tight break-words">{roomName}</h1>
          <CallStatus />
        </div>
        <div className="grid flex-1 *:min-w-0 gap-3 px-3 sm:px-6 lg:grid-cols-[1fr_26rem]">
          <div className="lg:order-last lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto">
            {side}
          </div>
          <Participants />
        </div>
        <CallControls failures={failures} onLeave={() => onEnd(null)} />
      </main>
      <RoomAudioRenderer />
      <StartAudio
        label="Turn on sound"
        className="fixed inset-x-6 top-24 z-20 mx-auto min-h-12 max-w-xs cursor-pointer rounded-md bg-brand px-5 font-semibold text-ground"
      />
    </LiveKitRoom>
  );
}

function CallStatus() {
  const state = useConnectionState();
  const participants = useCameras().length;
  const messages = {
    [ConnectionState.Connecting]: 'Connecting…',
    [ConnectionState.Disconnected]: 'Connecting…',
    [ConnectionState.Connected]: `${participants} in the call`,
    [ConnectionState.SignalReconnecting]: 'Reconnecting…',
    [ConnectionState.Reconnecting]: 'Reconnecting…',
  };
  return (
    <p
      role="status"
      className={
        state === ConnectionState.Connected ? 'text-muted tabular-nums' : 'font-semibold text-amber'
      }
    >
      {messages[state]}
    </p>
  );
}

function Participants() {
  const cameras = useCameras();
  return (
    <ul
      aria-label="People in the call"
      className="grid auto-rows-fr grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3"
    >
      {cameras.map((camera) => (
        <ParticipantTile key={camera.participant.identity} camera={camera} />
      ))}
    </ul>
  );
}

/** One entry for each participant, with a placeholder for those whose camera is off. */
function useCameras() {
  return useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], {
    onlySubscribed: false,
  });
}
