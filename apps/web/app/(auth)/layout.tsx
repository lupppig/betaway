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
      <aside className="versus hidden p-16 lg:flex lg:flex-col lg:justify-center">
        <p className="max-w-lg font-display text-5xl leading-none font-extrabold tracking-tight text-balance">
          Bet against people, not the house
        </p>
        <ul className="mt-12 max-w-md space-y-7">
          {FACTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <Icon aria-hidden weight="fill" className="mt-0.5 size-7 shrink-0 text-brand" />
              <div>
                <p className="text-lg font-bold">{title}</p>
                <p className="mt-0.5">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-12 text-sm text-ink/80">
          Betaway runs on test money today. Real-money betting opens at launch.
        </p>
      </aside>
    </div>
  );
}
