import type { Outcome } from '@betaway/contracts';

/** A team's initials in the colour of its side. Decorative: always beside the team's name. */
export function TeamBadge({
  team,
  side,
  className = 'size-6 text-[0.65rem]',
}: {
  team: string;
  side: Outcome;
  className?: string;
}) {
  const words = team.split(/\s+/);
  const initials = words.length > 1 ? words.map((word) => word[0]).join('') : team;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-[22%] font-display font-extrabold text-ground uppercase ${side === 'HOME' ? 'bg-home' : 'bg-away'} ${className}`}
    >
      {initials.slice(0, 2)}
    </span>
  );
}
