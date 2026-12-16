import { ButtonLink } from '@/components/button-link';

export function ClosingSection() {
  return (
    <section className="bg-amber px-6 py-24 text-ground sm:px-12 lg:py-36">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-4xl text-[clamp(3rem,8vw,6rem)] leading-[0.92] font-bold tracking-[-0.04em]">
          Get your name before they do.
        </h2>
        <ButtonLink href="/register" tone="dark" className="mt-10">
          Claim your username
        </ButtonLink>
      </div>
    </section>
  );
}
