import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button-link';
import { RefreshEvery } from '@/components/refresh-every';
import { requireAccount } from '@/features/accounts/session';
import { ByGame } from '@/features/analysis/components/by-game';
import { Figures } from '@/features/analysis/components/figures';
import { PeriodTabs } from '@/features/analysis/components/period-tabs';
import { ProfitChart } from '@/features/analysis/components/profit-chart';
import { getProfit, readPeriod } from '@/features/analysis/data';
import { PERIOD_TEXT, signedMoney, toneOf } from '@/features/analysis/text';

export const metadata: Metadata = { title: 'Analysis' };

export default async function AnalysisPage({ searchParams }: PageProps<'/analysis'>) {
  await requireAccount();
  const period = readPeriod(await searchParams);
  const profit = await getProfit(period);
  const { previousProfit, allTimeProfit } = profit;
  return (
    <main className="max-w-5xl space-y-6 px-4 py-5 sm:px-6">
      <RefreshEvery seconds={15} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Profit and loss</h1>
        <PeriodTabs selected={period} />
      </div>
      <section aria-label={PERIOD_TEXT[period].name} className="rounded-lg bg-surface p-4 sm:p-6">
        <p className="text-sm font-semibold text-muted">{PERIOD_TEXT[period].name}</p>
        <p
          className={`font-display text-5xl leading-tight font-extrabold ${toneOf(profit.profit)}`}
        >
          {signedMoney(profit.profit)}
        </p>
        <p className="mb-6 text-sm text-muted">
          {previousProfit !== null && `Period before: ${signedMoney(previousProfit)}. `}
          All time: {signedMoney(allTimeProfit)}.
        </p>
        {profit.count === 0 ? (
          <div className="border-t border-line pt-6">
            <p className="mb-4 text-muted">
              Nothing was settled in this period. Finished games and settled bets appear here.
            </p>
            <ButtonLink href="/bets" variant="secondary">
              My bets
            </ButtonLink>
          </div>
        ) : (
          <ProfitChart profit={profit} />
        )}
      </section>
      {profit.count > 0 && (
        <>
          <Figures profit={profit} />
          <section aria-labelledby="by-game-heading">
            <h2 id="by-game-heading" className="mb-2 text-lg font-bold">
              By game
            </h2>
            <ByGame games={profit.games} />
          </section>
        </>
      )}
      <p className="text-sm text-muted">
        Test money. Draws, void bets and cancelled games are left out, because the stake comes back.
        Return is profit as a share of what you staked.
      </p>
    </main>
  );
}
