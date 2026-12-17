import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RefreshEvery } from '@/components/refresh-every';
import { getAccount } from '@/features/accounts/session';
import { SharedChallenge } from '@/features/lobby/components/shared-challenge';
import { getChallenge } from '@/features/lobby/data';
import { challengeText, GAME_TEXT } from '@/features/matches/games';
import { nameOf } from '@/lib/names';

/** Other apps show this, with the picture beside this file, when someone posts the link. */
export async function generateMetadata({
  params,
}: PageProps<'/challenge/[id]'>): Promise<Metadata> {
  const challenge = await getChallenge((await params).id);
  if (!challenge) return { title: 'Challenge' };
  const [poster] = challenge.players;
  const title = `${poster ? nameOf(poster) : 'A player'} challenges you to ${GAME_TEXT[challenge.game].name.toLowerCase()}`;
  const description = challengeText(challenge);
  return {
    metadataBase: new URL(process.env.WEB_ORIGIN!),
    title,
    description,
    openGraph: { title, description, siteName: 'Betaway', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
    robots: { index: false },
  };
}

/** The page behind a shared link, open to visitors. */
export default async function ChallengePage({ params }: PageProps<'/challenge/[id]'>) {
  const [challenge, account] = await Promise.all([getChallenge((await params).id), getAccount()]);
  if (!challenge) notFound();
  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-10">
      {challenge.state === 'OPEN' && <RefreshEvery seconds={5} />}
      <SharedChallenge challenge={challenge} accountId={account?.id ?? null} />
    </main>
  );
}
