const GAMES = [
  { name: 'Rock-paper-scissors', played: 'On Betaway' },
  { name: 'Chess', played: 'On Betaway' },
  { name: 'Ludo', played: 'On Betaway' },
  { name: 'Checkers', played: 'On Betaway' },
  { name: 'EA Sports FC', played: 'On your console' },
  { name: 'Mortal Kombat', played: 'On your console' },
  { name: 'Live sport', played: 'Pick a side' },
];

export function GamesSection() {
  return (
    <section className="px-6 py-24 sm:px-12 lg:py-36">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl text-5xl leading-none font-bold tracking-tight sm:text-6xl">
          Pick what you’d put your name on.
        </h2>
        <p className="mt-6 max-w-lg text-lg text-muted">
          These are planned. None is open yet, and the order may change.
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
