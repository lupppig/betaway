import type { Metadata } from 'next';
import { TextLink } from '@/components/text-link';
import { Wordmark } from '@/components/wordmark';
import { ClosingSection } from '@/features/landing/closing-section';
import { GameTape } from '@/features/landing/game-tape';
import { GamesSection } from '@/features/landing/games-section';
import { Hero } from '@/features/landing/hero';
import { SlipSection } from '@/features/landing/slip-section';
import { StepsSection } from '@/features/landing/steps-section';

export const metadata: Metadata = {
  title: { absolute: 'Betaway: somebody has to lose' },
  description:
    'A peer-to-peer betting platform. Challenge a friend, agree the stake, and bet against each other.',
};

export default function LandingPage() {
  return (
    <>
      <main>
        <Hero />
        <GameTape />
        <SlipSection />
        <StepsSection />
        <GamesSection />
        <ClosingSection />
      </main>
      <footer className="px-6 py-10 text-muted sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-4">
          <Wordmark />
          <TextLink href="/sign-in">Sign in</TextLink>
        </div>
      </footer>
    </>
  );
}
