'use client';

import {
  isTrackReference,
  useIsMuted,
  useIsSpeaking,
  useParticipantInfo,
  VideoTrack,
  type TrackReferenceOrPlaceholder,
} from '@livekit/components-react';
import { Track } from 'livekit-client';

export function ParticipantTile({ camera }: { camera: TrackReferenceOrPlaceholder }) {
  const { participant } = camera;
  const speaking = useIsSpeaking(participant);
  const cameraOff = useIsMuted(camera);
  const microphoneOff = useIsMuted({ participant, source: Track.Source.Microphone });
  // Follows a change of name during the call.
  const name = useParticipantInfo({ participant }).name || 'Player';

  return (
    <li
      className={`relative isolate min-h-44 overflow-hidden rounded-md bg-surface-raised outline-3 -outline-offset-3 transition-[outline-color] duration-150 ${speaking ? 'outline-brand' : 'outline-transparent'}`}
    >
      {isTrackReference(camera) && !cameraOff ? (
        <VideoTrack
          trackRef={camera}
          aria-label={`Video of ${name}`}
          // People expect to see themselves as in a mirror.
          className={`absolute inset-0 -z-10 size-full object-cover ${participant.isLocal ? '-scale-x-100' : ''}`}
        />
      ) : (
        <p
          aria-hidden
          className="absolute inset-0 grid place-items-center font-display text-7xl font-bold text-control uppercase"
        >
          {Array.from(name)[0]}
        </p>
      )}
      <p className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded bg-ground px-2.5 py-1 text-sm font-semibold break-words">
        {name}
        {participant.isLocal && ' (you)'}
        {microphoneOff && <span className="font-normal text-amber"> Muted</span>}
      </p>
    </li>
  );
}
