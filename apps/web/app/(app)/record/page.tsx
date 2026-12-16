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
    <main className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-6 py-10 sm:px-12 lg:grid-cols-[1fr_1.2fr] lg:py-14">
      <div className="lg:col-span-2">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Your record</h1>
        <p className="mt-3 mb-8 text-muted">
          Finished rock-paper-scissors matches. Cancelled matches do not count.
        </p>
        <Totals record={record} />
      </div>
      {record.opponents.length > 0 && (
        <section aria-labelledby="head-to-head-heading">
          <h2 id="head-to-head-heading" className="mb-4 text-2xl font-semibold">
            Head-to-head
          </h2>
          <HeadToHeads opponents={record.opponents} />
          <p className="mt-3 text-sm text-muted">
            Your wins first. Matches won by a third player count for neither of you.
          </p>
        </section>
      )}
      <section aria-labelledby="matches-heading">
        <h2 id="matches-heading" className="mb-4 text-2xl font-semibold">
          Past matches
        </h2>
        <MatchPages
          page={page}
          isFirst={before === undefined}
          accountId={account.id}
          path="/record"
          empty="You have not finished a match. Open a room and challenge a friend."
        />
      </section>
    </main>
  );
}
