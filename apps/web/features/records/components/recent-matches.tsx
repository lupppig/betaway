import type { PastMatchPageResponse } from '@betaway/contracts';
import { TextLink } from '@/components/text-link';
import { MatchList } from './match-list';

const SHOWN = 5;

interface RecentMatchesProps {
  page: PastMatchPageResponse;
  accountId: string;
  allHref: string;
}

/** The last few matches in a room. Shows nothing until one has finished. */
export function RecentMatches({ page, accountId, allHref }: RecentMatchesProps) {
  if (page.matches.length === 0) return null;
  return (
    <section aria-labelledby="past-matches-heading" className="mt-12">
      <div className="mb-4 flex items-baseline justify-between gap-6">
        <h2 id="past-matches-heading" className="text-2xl font-semibold">
          Past matches
        </h2>
        {page.matches.length > SHOWN && <TextLink href={allHref}>All matches</TextLink>}
      </div>
      <MatchList matches={page.matches.slice(0, SHOWN)} accountId={accountId} />
    </section>
  );
}
