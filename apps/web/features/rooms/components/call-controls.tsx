'use client';

import { useLocalParticipant, useMediaDeviceSelect } from '@livekit/components-react';
import { MediaDeviceFailure } from 'livekit-client';
import { useId, useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import type { DeviceFailures } from './call';

interface CallControlsProps {
  failures: DeviceFailures;
  onLeave: () => void;
}

export function CallControls({ failures, onLeave }: CallControlsProps) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const [choosingDevices, setChoosingDevices] = useState(false);
  const devicesId = useId();

  return (
    <div className="sticky bottom-14 z-10 space-y-3 bg-ground px-3 py-4 sm:bottom-0 sm:px-12">
      {!isMicrophoneEnabled && failures.audioinput && (
        <Notice tone="error">{explain(failures.audioinput, 'microphone')}</Notice>
      )}
      {!isCameraEnabled && failures.videoinput && (
        <Notice tone="error">{explain(failures.videoinput, 'camera')}</Notice>
      )}
      {choosingDevices && (
        <div id={devicesId} className="grid gap-4 rounded-md bg-surface p-4 sm:grid-cols-3">
          <DeviceSelect kind="audioinput" label="Microphone" />
          <DeviceSelect kind="videoinput" label="Camera" />
          <DeviceSelect kind="audiooutput" label="Speaker" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:justify-center">
        <DeviceToggle
          labels={{ on: 'Mute', off: 'Unmute' }}
          on={isMicrophoneEnabled}
          onToggle={(on) => localParticipant.setMicrophoneEnabled(on)}
        />
        <DeviceToggle
          labels={{ on: 'Turn off camera', off: 'Turn on camera' }}
          on={isCameraEnabled}
          onToggle={(on) => localParticipant.setCameraEnabled(on)}
        />
        <Button
          variant="secondary"
          aria-expanded={choosingDevices}
          aria-controls={devicesId}
          onClick={() => setChoosingDevices(!choosingDevices)}
        >
          Devices
        </Button>
        <Button variant="danger" onClick={onLeave}>
          Leave call
        </Button>
      </div>
    </div>
  );
}

interface DeviceToggleProps {
  /** What the button does while the device is on, and while it is off. */
  labels: { on: string; off: string };
  on: boolean;
  onToggle: (on: boolean) => Promise<unknown>;
}

function DeviceToggle({ labels, on, onToggle }: DeviceToggleProps) {
  const [pending, setPending] = useState(false);
  const label = on ? labels.on : labels.off;

  async function toggle() {
    setPending(true);
    try {
      await onToggle(!on);
    } catch {
      // The room reports device failures, and the notice above explains them.
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant={on ? 'secondary' : 'primary'}
      pendingLabel={pending && label}
      onClick={() => void toggle()}
    >
      {label}
    </Button>
  );
}

/** Hidden when there is nothing to choose, as for speakers in browsers without support. */
function DeviceSelect({ kind, label }: { kind: MediaDeviceKind; label: string }) {
  const { devices, activeDeviceId, setActiveMediaDevice } = useMediaDeviceSelect({ kind });
  const id = useId();
  // Browsers hide the IDs and names of devices until permission is given.
  const choices = devices.filter(({ deviceId }) => deviceId !== '');
  if (choices.length === 0) return null;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <select
        id={id}
        value={activeDeviceId}
        onChange={(event) => void setActiveMediaDevice(event.target.value)}
        className="mt-2 h-12 w-full rounded-md border border-control bg-ground px-3 text-base text-ink"
      >
        {choices.map((device) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label || label}
          </option>
        ))}
      </select>
    </div>
  );
}

function explain(failure: MediaDeviceFailure, device: 'microphone' | 'camera'): string {
  switch (failure) {
    case MediaDeviceFailure.PermissionDenied:
      return `Your browser is blocking your ${device}. Allow it in the site settings, then try again.`;
    case MediaDeviceFailure.NotFound:
      return `No ${device} was found. Connect one, then try again.`;
    case MediaDeviceFailure.DeviceInUse:
      return `Another app is using your ${device}. Close that app, then try again.`;
    default:
      return `Your ${device} did not start. Try again.`;
  }
}
