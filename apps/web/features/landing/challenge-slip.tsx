const TERMS = [
  ['Game', 'Chess, rapid'],
  ['Format', 'Best of three'],
  ['On the line', 'Bragging rights'],
  ['Status', 'Waiting for Tunde'],
];

/** Shows how a challenge will look. The people and terms are examples. */
export function ChallengeSlip() {
  return (
    <figure className="mx-auto w-full max-w-md">
      <div className="slip -rotate-2 bg-ink px-8 pt-10 pb-12 text-ground">
        <p className="font-display text-5xl leading-none font-bold tracking-tight">
          Ada
          <span className="my-2 block text-2xl font-medium">called out</span>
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
      <figcaption className="mt-8 text-center text-sm text-muted">
        Sample slip. Challenges are not open yet.
      </figcaption>
    </figure>
  );
}
