import type { CSSProperties } from 'react';
import { ButtonLink } from '@/components/button-link';
import { TextLink } from '@/components/text-link';
import { Wordmark } from '@/components/wordmark';
import { CoinToss } from '@/features/coin-toss/coin-toss';

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;

export function Hero() {
  return (
    <div className="grid lg:min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-12 lg:px-16">
        <header className="flex items-center justify-between">
          <Wordmark />
          <TextLink href="/sign-in">Sign in</TextLink>
        </header>
        <div className="my-auto py-14">
          <h1 className="text-[clamp(3.25rem,7vw,6rem)] leading-[0.92] font-bold tracking-[-0.04em]">
            <span className="rise">
              <span>Somebody</span>
            </span>{' '}
            <span className="rise" style={delay(90)}>
              <span>has to lose.</span>
            </span>
          </h1>
          <p className="fade-up mt-7 max-w-md text-lg text-muted" style={delay(300)}>
            Betaway is a peer-to-peer (P2P) betting platform. Challenge a friend, agree the stake,
            and bet against each other instead of a bookmaker.
          </p>
          <div className="fade-up" style={delay(420)}>
            <ButtonLink href="/register" className="mt-9">
              Create account
            </ButtonLink>
            <p className="mt-4 text-muted">
              You can register and play with test money now. Real-money betting opens at launch.
            </p>
          </div>
        </div>
      </div>
      <CoinToss
        messages={{ won: 'You win.', lost: 'You lose.' }}
        players={{ caller: 'Wins', opponent: 'Losses' }}
      />
    </div>
  );
}
