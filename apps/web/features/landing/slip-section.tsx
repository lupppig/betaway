import { ChallengeSlip } from './challenge-slip';

export function SlipSection() {
  return (
    <section className="px-6 py-24 sm:px-12 lg:py-36">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="text-5xl leading-none font-bold tracking-tight sm:text-6xl">
            No changing the terms after you lose.
          </h2>
          <p className="mt-6 max-w-lg text-lg text-muted">
            Every challenge will be a slip. Who, what, how many rounds and what’s on the line,
            agreed by both of you before anyone plays.
          </p>
          <p className="mt-4 max-w-lg text-lg text-muted">
            For now that means pride. Real money is switched off, and stays off until the legal and
            safety checks are in place.
          </p>
        </div>
        <ChallengeSlip />
      </div>
    </section>
  );
}
