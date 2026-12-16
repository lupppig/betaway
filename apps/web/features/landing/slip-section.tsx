import { ChallengeSlip } from './challenge-slip';

export function SlipSection() {
  return (
    <section className="overflow-x-clip px-6 py-24 sm:px-12 lg:py-36">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="text-5xl leading-none font-bold tracking-tight sm:text-6xl">
            Terms lock when both sides accept.
          </h2>
          <p className="mt-6 max-w-lg text-lg text-muted">
            Every challenge will be issued as a bet slip that states the opponents, game, format and
            stake. Once your opponent accepts, neither side can edit it.
          </p>
          <p className="mt-4 max-w-lg text-lg text-muted">
            Both stakes are locked when the slip is accepted. The winner is paid when the result is
            verified.
          </p>
        </div>
        <ChallengeSlip />
      </div>
    </section>
  );
}
