import { GAMES } from './games';
import { Reels } from './reels';

export function GamesSection() {
  return (
    <section className="px-6 py-24 sm:px-12 lg:py-36">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h2 className="max-w-2xl text-5xl leading-none font-bold tracking-tight sm:text-6xl">
            Five games are open
          </h2>
          <p className="mt-6 max-w-lg text-lg text-muted">
            Play chess, checkers, Ludo, rock-paper-scissors or a dice duel with friends in a room,
            and stake test money on the result. Or bet test money against other players on simulated
            esports matches, pre-match and in-play. Real matches, the other games and real-money
            betting are in development.
          </p>
          <ul className="mt-12 divide-y divide-line border-y border-line">
            {GAMES.map(({ name, played }) => (
              <li key={name} className="board-row">
                <div className="flex items-baseline justify-between gap-6 py-4 transition-[background-color,color,padding] duration-200 hover:bg-lime hover:px-5 hover:text-ground">
                  <span className="font-display text-2xl font-semibold sm:text-3xl">{name}</span>
                  <span className="shrink-0 opacity-75">{played}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Reels />
      </div>
    </section>
  );
}
