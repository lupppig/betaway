import type { LobbyGameResponse } from '@betaway/contracts';
import { GAME_TEXT } from '@/features/matches/games';
import { GAME_ICONS } from '@/features/navigation/destinations';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';

/** Games that are being played or are over, with their pot. */
export function PublicGames({ games, label }: { games: LobbyGameResponse[]; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-line rounded-lg bg-surface">
      {games.map((game) => {
        const Icon = GAME_ICONS[game.game];
        const winner = game.players.find(({ id }) => id === game.winnerId);
        return (
          <li key={game.id} className="flex items-center gap-3 px-4 py-3">
            <Icon aria-hidden weight="fill" className="size-6 shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{game.players.map(nameOf).join(' v ')}</p>
              <p className="text-sm text-muted">{GAME_TEXT[game.game].name}</p>
            </div>
            <p className="min-w-0 text-right text-sm text-muted">
              <span className="block truncate">
                {label === 'Latest results' ? (winner ? `${nameOf(winner)} won` : 'Draw') : 'Pot'}
              </span>
              <span className="font-display text-lg leading-tight font-extrabold text-ink tabular-nums">
                {formatMoney(game.stake * game.players.length)}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
