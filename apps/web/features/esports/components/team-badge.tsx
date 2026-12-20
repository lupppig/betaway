import type { Outcome } from '@betaway/contracts';
import { teamCode } from '../text';

/**
 * A team's kit strip: its short code on a slanted plate in the colour of its side, as on a
 * score graphic. Decorative: always beside the team's name.
 */
export function TeamBadge({
  team,
  side,
  className = 'h-5 w-9 text-xs',
}: {
  team: string;
  side: Outcome;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`plate grid shrink-0 place-items-center font-display font-bold tracking-wide text-plate uppercase [--slant:0.3rem] ${side === 'HOME' ? 'bg-home' : 'bg-away'} ${className}`}
    >
      {teamCode(team)}
    </span>
  );
}
