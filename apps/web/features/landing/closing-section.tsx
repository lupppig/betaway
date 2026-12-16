import { ButtonLink } from '@/components/button-link';
import { ChipFace } from '@/features/coin-toss/chip';

export function ClosingSection() {
  return (
    <section className="overflow-x-clip bg-amber px-6 py-24 text-ground sm:px-12 lg:py-36">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-12">
        <div>
          <h2 className="max-w-4xl text-[clamp(3rem,8vw,6rem)] leading-[0.92] font-bold tracking-[-0.04em]">
            Join Betaway
          </h2>
          <ButtonLink href="/register" tone="dark" className="mt-10">
            Create account
          </ButtonLink>
        </div>
        <ChipFace side="tails" className="chip-roll w-56 lg:w-80" />
      </div>
    </section>
  );
}
