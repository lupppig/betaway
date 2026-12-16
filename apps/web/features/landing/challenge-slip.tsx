const TERMS = [
  ['Game', 'Chess (rapid)'],
  ['Format', 'Best of 3'],
  ['Stake', '$20.00 each'],
  ['Status', 'Accepted'],
];

/** Shows how a challenge will look. The people and terms are examples. */
export function ChallengeSlip() {
  return (
    <figure className="mx-auto w-full max-w-md">
      <div className="slip-deal relative [transform:rotate(-2deg)]">
        <div className="slip bg-ink px-8 pt-10 pb-12 text-ground">
          <p className="font-display text-5xl leading-none font-bold tracking-tight">
            Ada
            <span className="my-2 block text-2xl font-medium">challenged</span>
            Tunde
          </p>
          <dl className="mt-8 border-t-2 border-dashed border-ground/40 pt-2">
            {TERMS.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-6 py-2.5">
                <dt>{term}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p
          aria-hidden
          className="slip-stamp absolute top-10 right-6 [transform:rotate(-12deg)] rounded-md border-4 border-ground px-3 py-1 font-display text-3xl font-bold tracking-tight text-ground"
        >
          LOCKED
        </p>
      </div>
      <figcaption className="mt-8 text-center text-sm text-muted">Sample bet slip</figcaption>
    </figure>
  );
}
