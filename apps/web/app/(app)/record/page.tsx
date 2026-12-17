import type { Metadata } from 'next';
import { requireAccount } from '@/features/accounts/session';
import { HeadToHeads } from '@/features/records/components/head-to-heads';
import { MatchPages } from '@/features/records/components/match-pages';
import { Totals } from '@/features/records/components/totals';
import { getPlayerMatches, getRecord, readBefore } from '@/features/records/data';

export const metadata: Metadata = { title: 'Your record' };

export default async function RecordPage({ searchParams }: PageProps<'/record'>) {
  const account = await requireAccount();
  const before = readBefore(await searchParams);
  const [record, page] = await Promise.all([getRecord(), getPlayerMatches(before)]);
  return (
    <main className="grid max-w-6xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="lg:col-span-2">
        <h1 className="text-2xl font-extrabold tracking-tight">Your record</h1>
        <p className="mt-1 mb-4 text-muted">
          Finished matches in every game. Cancelled matches do not count.
        </p>
        <Totals record={record} />
      </div>
      {record.opponents.length > 0 && (
        <section aria-labelledby="head-to-head-heading">
          <h2 id="head-to-head-heading" className="mb-2 text-lg font-bold">
            Head-to-head
          </h2>
          <HeadToHeads opponents={record.opponents} />
          <p className="mt-3 text-sm text-muted">
            Your wins first. Matches won by a third player count for neither of you.
          </p>
        </section>
      )}
      <section aria-labelledby="matches-heading">
        <h2 id="matches-heading" className="mb-2 text-lg font-bold">
          Past matches
        </h2>
        <MatchPages
          page={page}
          isFirst={before === undefined}
          accountId={account.id}
          path="/record"
          empty="You have not finished a match. Find an opponent in the games lobby."
        />
      </section>
    </main>
  );
}
