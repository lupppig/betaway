import type { PastMatchPageResponse } from '@betaway/contracts';
import { TextLink } from '@/components/text-link';
import { MatchList } from './match-list';

interface MatchPagesProps {
  page: PastMatchPageResponse;
  /** Whether this is the first page, with the newest matches. */
  isFirst: boolean;
  accountId: string;
  /** The address of this list, without a page. */
  path: string;
  /** Shown when there are no matches at all. */
  empty: string;
}

/** One page of finished matches, with links to the others. */
export function MatchPages({ page, isFirst, accountId, path, empty }: MatchPagesProps) {
  if (page.matches.length === 0) {
    return (
      <p className="rounded-lg bg-surface px-4 py-6 text-muted">
        {isFirst ? empty : 'There are no older matches.'}
      </p>
    );
  }
  return (
    <>
      <MatchList matches={page.matches} accountId={accountId} />
      {(!isFirst || page.next) && (
        <nav aria-label="Match pages" className="mt-6 flex justify-between gap-6">
          {isFirst ? <span /> : <TextLink href={path}>Newest matches</TextLink>}
          {page.next && <TextLink href={`${path}?before=${page.next}`}>Older matches</TextLink>}
        </nav>
      )}
    </>
  );
}
