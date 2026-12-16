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
            Betaway is for friends who can’t let it go. Call them out, play them head to head, and
            make the result stick.
          </p>
          <ButtonLink href="/register" className="mt-9">
            Claim your username
          </ButtonLink>
          <p className="mt-4 text-muted">The games are not open yet. The good names are.</p>
        </div>
      </div>
      <CoinToss
        messages={{ won: 'You called it.', lost: 'Wrong call.' }}
        players={{ caller: 'You', opponent: 'The chip' }}
      />
    </div>
  );
}
