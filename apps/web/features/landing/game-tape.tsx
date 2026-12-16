import { GAMES } from './games';

const names = [...GAMES, ...GAMES, ...GAMES].map(({ name }) => name);

/** Decorative: the same games are listed as text further down the page. */
export function GameTape() {
  return (
    <div aria-hidden className="overflow-hidden font-display text-4xl font-bold sm:text-6xl">
      <p className="tape w-max bg-ink py-4 whitespace-nowrap text-ground">{names.join('  /  ')}</p>
      <p className="tape tape-reverse w-max bg-surface-raised py-4 whitespace-nowrap text-ink">
        {[...names].reverse().join('  /  ')}
      </p>
    </div>
  );
}
