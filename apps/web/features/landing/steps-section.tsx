const STEPS = [
  ['Call them out', 'Send the slip. They accept it, or everyone sees that they didn’t.'],
  ['Face them', 'Play in a room with your friends watching, talking and taking sides.'],
  ['Settle it', 'The result goes on the record. Want it back? Ask for a rematch.'],
];

export function StepsSection() {
  return (
    <section className="bg-surface px-6 py-24 sm:px-12 lg:py-32">
      <div className="mx-auto max-w-6xl">
        <h2 className="text-xl font-semibold text-muted">How it will work</h2>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {STEPS.map(([title, text]) => (
            <li key={title} className="grid gap-3 py-9 md:grid-cols-2 md:items-baseline md:gap-12">
              <h3 className="font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">
                {title}
              </h3>
              <p className="max-w-md text-lg text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
