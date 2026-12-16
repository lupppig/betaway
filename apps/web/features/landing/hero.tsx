import { ButtonLink } from '@/components/button-link';
import { TextLink } from '@/components/text-link';
import { Wordmark } from '@/components/wordmark';
import { CoinToss } from '@/features/coin-toss/coin-toss';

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
            Somebody has to lose.
          </h1>
          <p className="mt-7 max-w-md text-lg text-muted">
            Betaway is a peer-to-peer (P2P) betting platform. Challenge a friend, agree the stake,
            and bet against each other instead of a bookmaker.
          </p>
          <ButtonLink href="/register" className="mt-9">
            Create account
          </ButtonLink>
          <p className="mt-4 text-muted">You can register now. Betting opens at launch.</p>
        </div>
      </div>
      <CoinToss
        messages={{ won: 'You win.', lost: 'You lose.' }}
        players={{ caller: 'Wins', opponent: 'Losses' }}
      />
    </div>
  );
}
