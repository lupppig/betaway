import { HandshakeIcon, LockKeyIcon, PercentIcon } from '@phosphor-icons/react/dist/ssr';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/wordmark';

const FACTS = [
  {
    icon: HandshakeIcon,
    title: 'You bet against people',
    text: 'Another player takes the other side of every bet and every game. Betaway never does.',
  },
  {
    icon: LockKeyIcon,
    title: 'Stakes are held in escrow',
    text: 'Both stakes are locked before play starts, and released to the winner when it is settled.',
  },
  {
    icon: PercentIcon,
    title: 'No fee',
    text: 'The whole pot is paid out to players. Betaway takes nothing from it.',
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-5 py-5 sm:px-12">
        <Wordmark />
        <main className="mx-auto w-full max-w-sm py-12 lg:my-auto">{children}</main>
      </div>
      <aside className="hidden border-l border-line bg-plate p-16 lg:flex lg:flex-col lg:justify-center">
        <p className="max-w-lg font-display text-7xl leading-[0.9] font-extrabold uppercase">
          Bet against people,{' '}
          <span className="plate mt-2 inline-block bg-brand px-4 text-plate">not the house</span>
        </p>
        {/* Each fact arrives as a lower third, as captions do on air. */}
        <ul className="mt-14 max-w-md space-y-6">
          {FACTS.map(({ icon: Icon, title, text }, index) => (
            <li
              key={title}
              className="lower-third"
              style={{ animationDelay: `${150 + index * 120}ms` }}
            >
              <p className="flex items-center gap-3 font-display text-2xl font-bold uppercase">
                <span className="plate-start grid h-9 w-12 shrink-0 place-items-center bg-brand">
                  <Icon aria-hidden weight="fill" className="size-6 text-plate" />
                </span>
                {title}
              </p>
              <p className="mt-1.5 pl-15 text-muted">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-14 text-sm text-muted">
          Betaway runs on test money today. Real-money betting opens at launch.
        </p>
      </aside>
    </div>
  );
}
