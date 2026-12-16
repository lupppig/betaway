const STEPS = [
  ['Challenge', 'Send a bet slip to your opponent. It becomes binding only when they accept.'],
  ['Compete', 'Play the match in a room with live audio, video and text chat.'],
  ['Settle', 'The result is verified, the slip is settled and both match histories are updated.'],
];

export function StepsSection() {
  return (
    <section className="overflow-x-clip bg-surface px-6 py-24 sm:px-12 lg:py-32">
      <div className="mx-auto max-w-6xl">
        <h2 className="text-xl font-semibold text-muted">How a head-to-head will work</h2>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {STEPS.map(([title, text]) => (
            <li key={title} className="grid gap-3 py-9 md:grid-cols-2 md:items-baseline md:gap-12">
              <h3 className="step-title font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">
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
