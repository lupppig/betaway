import { GAMES } from './games';

const names = GAMES.map(({ name }) => name);

/** Two tickers running in opposite directions. Decorative: the games are listed further down. */
export function GameTape() {
  return (
    <div aria-hidden className="moving overflow-hidden font-display text-4xl font-bold sm:text-6xl">
      <Tape names={names} className="bg-ink text-ground" />
      <Tape names={[...names].reverse()} className="tape-reverse bg-surface-raised text-ink" />
    </div>
  );
}

function Tape({ names, className }: { names: string[]; className: string }) {
  // Two identical halves: the loop restarts when the second half reaches the first's place.
  return (
    <div className={`tape flex w-max py-4 whitespace-nowrap ${className}`}>
      {[0, 1].map((half) => (
        <div key={half} className="flex">
          {[...names, ...names].map((name, index) => (
            <span key={index} className="pr-[0.5em]">
              {name}
              <span className="pl-[0.5em] opacity-40">/</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
