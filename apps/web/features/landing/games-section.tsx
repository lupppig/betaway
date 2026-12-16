const GAMES = [
  { name: 'Rock-paper-scissors', played: 'Hosted on Betaway' },
  { name: 'Chess', played: 'Hosted on Betaway' },
  { name: 'Ludo', played: 'Hosted on Betaway' },
  { name: 'Checkers', played: 'Hosted on Betaway' },
  { name: 'EA Sports FC', played: 'Played on console' },
  { name: 'Mortal Kombat', played: 'Played on console' },
  { name: 'Live sports', played: 'P2P betting market' },
];

export function GamesSection() {
  return (
    <section className="px-6 py-24 sm:px-12 lg:py-36">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl text-5xl leading-none font-bold tracking-tight sm:text-6xl">
          Games and markets in development
        </h2>
        <p className="mt-6 max-w-lg text-lg text-muted">
          You cannot play or bet on these yet. Release dates have not been announced.
        </p>
        <ul className="mt-12 divide-y divide-line border-y border-line">
          {GAMES.map(({ name, played }) => (
            <li key={name} className="flex items-baseline justify-between gap-6 py-4">
              <span className="font-display text-2xl font-semibold sm:text-3xl">{name}</span>
              <span className="shrink-0 text-muted">{played}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
