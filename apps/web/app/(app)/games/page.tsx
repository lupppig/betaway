import { GAMES, type LobbyGameResponse } from '@betaway/contracts';
import type { Metadata } from 'next';
import { RefreshEvery } from '@/components/refresh-every';
import { getAccount } from '@/features/accounts/session';
import { ChallengeForm } from '@/features/lobby/components/challenge-form';
import { OpenChallenges } from '@/features/lobby/components/open-challenges';
import { PublicGames } from '@/features/lobby/components/public-games';
import { getLobby } from '@/features/lobby/data';
import { GAME_TEXT } from '@/features/matches/games';
import { PLAYER_GAMES } from '@/features/navigation/destinations';
import { FilterBar } from '@/features/navigation/filter-bar';

export const metadata: Metadata = { title: 'Games for stakes' };

/** The public lobby, open to visitors. */
export default async function GamesPage({ searchParams }: PageProps<'/games'>) {
  const { game: asked } = await searchParams;
  const game = GAMES.find((option) => option === asked) ?? null;
  const [account, lobby] = await Promise.all([getAccount(), getLobby()]);
  const shown = (games: LobbyGameResponse[]) =>
    game ? games.filter((other) => other.game === game) : games;
  const isYours = ({ players }: LobbyGameResponse) => players.some(({ id }) => id === account?.id);
  const yours = [...lobby.open, ...lobby.playing].filter(isYours);
  const playing = shown(lobby.playing);
  const settled = shown(lobby.settled);

  return (
    <main className="px-4 py-5 sm:px-6">
      <RefreshEvery seconds={5} />
      <h1 className="text-2xl font-extrabold tracking-tight">
        {game ? `${GAME_TEXT[game].name} for stakes` : 'Games for stakes'}
      </h1>
      <p className="mt-1 mb-4 max-w-2xl text-muted">
        {game
          ? GAME_TEXT[game].rules
          : 'Play anyone online. Every stake is in escrow before the first move, and the winner takes the pot.'}
      </p>
      <FilterBar label="Games" all="/games" items={PLAYER_GAMES} selected={game} />
      <div className="mt-4 grid items-start gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        {/* The key applies a new filter to the form. */}
        <ChallengeForm key={game} initialGame={game ?? 'CHESS'} signedIn={account !== null} />
        <div className="min-w-0 space-y-7">
          {yours.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold">Your games</h2>
              <OpenChallenges games={yours} accountId={account?.id ?? null} />
            </section>
          )}
          <section>
            <h2 className="mb-2 text-lg font-bold">Open challenges</h2>
            <OpenChallenges
              games={shown(lobby.open).filter((other) => !isYours(other))}
              accountId={account?.id ?? null}
            />
          </section>
          {playing.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold">In play</h2>
              <PublicGames label="In play" games={playing} />
            </section>
          )}
          {settled.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold">Latest results</h2>
              <PublicGames label="Latest results" games={settled} />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
