'use client';

import type { MatchResponse } from '@betaway/contracts';
import { useSyncExternalStore } from 'react';
import { ShareLinks } from '@/components/share-links';
import { TextField } from '@/components/text-field';
import { challengeText } from '../games';

const subscribe = () => () => undefined;

export function ShareChallenge({ match }: { match: MatchResponse }) {
  // The server does not render the address, so the link appears once the page is live.
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => null,
  );
  if (origin === null) return null;
  const url = `${origin}/challenge/${match.id}`;
  return (
    <section aria-labelledby="share-heading" className="space-y-3">
      <h3 id="share-heading" className="font-bold">
        Send your challenge
      </h3>
      <TextField
        label="Challenge link"
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <ShareLinks url={url} text={challengeText(match)} />
    </section>
  );
}
