import type { MatchResponse } from '@betaway/contracts';
import { useEffect, useRef } from 'react';

/**
 * Says in the tab's title that the match has started, if it did so while the player was on
 * another tab. Someone who shared a challenge is often in the app they shared it in.
 */
export function useStartAlert(status: MatchResponse['status'] | undefined) {
  const before = useRef(status);
  useEffect(() => {
    const started = before.current === 'INVITING' && status === 'PLAYING';
    before.current = status;
    if (!started || document.visibilityState === 'visible') return;
    const title = document.title;
    document.title = 'Your game has started!';
    const restore = () => {
      document.title = title;
    };
    document.addEventListener('visibilitychange', restore, { once: true });
    return () => {
      document.removeEventListener('visibilitychange', restore);
      restore();
    };
  }, [status]);
}
