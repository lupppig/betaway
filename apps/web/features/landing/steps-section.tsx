import { CasinoSymbol } from './casino-symbol';

const STEPS = [
  {
    title: 'Challenge',
    symbol: 'spade',
    text: 'Send a bet slip to your opponent. It becomes binding only when they accept.',
    tone: 'bg-surface text-ink',
  },
  {
    title: 'Compete',
    symbol: 'tails',
    text: 'Play the match in a room with live audio, video and text chat.',
    tone: 'bg-lime text-ground',
  },
  {
    title: 'Settle',
    symbol: 'diamond',
    text: 'The result is verified, the slip is settled and both match histories are updated.',
    tone: 'bg-amber text-ground',
  },
] as const;

/** Full-screen panels that slide sideways while the page scrolls. Stacked without motion. */
export function StepsSection() {
  return (
    <section className="slides" aria-labelledby="steps-heading">
      <div className="slides-frame">
        <h2
          id="steps-heading"
          className="bg-surface px-6 py-6 text-xl font-semibold text-ink sm:px-12 lg:px-16"
        >
          How a head-to-head will work
        </h2>
        <ol className="slides-track">
          {STEPS.map(({ title, symbol, text, tone }) => (
            <li
              key={title}
              className={`flex flex-col justify-end gap-6 px-6 py-12 sm:px-12 lg:px-16 ${tone}`}
            >
              <div aria-hidden className="slides-symbol mb-auto w-[min(26dvh,60vw)] self-end">
                <CasinoSymbol symbol={symbol} />
              </div>
              <h3 className="font-display pb-[0.12em] text-[clamp(3.5rem,min(17vw,22dvh),16rem)] leading-[0.85] font-bold tracking-[-0.04em]">
                {title}
              </h3>
              <p className="max-w-xl text-xl sm:text-2xl">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
