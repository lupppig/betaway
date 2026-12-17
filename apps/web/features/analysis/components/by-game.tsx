import type { ProfitResponse } from '@betaway/contracts';
import { GAME_NAMES } from '@/features/esports/text';
import { GAME_TEXT } from '@/features/matches/games';
import { formatMoney } from '@/lib/money';
import { returnText, signedMoney, toneOf, winRateText } from '../text';

type Game = ProfitResponse['games'][number]['game'];

const nameOf = (game: Game): string => {
  if (game === null) return 'Deleted matches';
  return game in GAME_TEXT
    ? GAME_TEXT[game as keyof typeof GAME_TEXT].name
    : GAME_NAMES[game as keyof typeof GAME_NAMES];
};

/** Where the profit and the losses came from. */
export function ByGame({ games }: { games: ProfitResponse['games'] }) {
  return (
    <div className="rounded-lg bg-surface px-4">
      <table className="w-full text-right tabular-nums">
        <thead className="text-sm text-muted">
          <tr className="[&>th]:py-3 [&>th]:font-semibold">
            <th scope="col" className="text-left">
              Game
            </th>
            <th scope="col" className="hidden sm:table-cell">
              Settled
            </th>
            <th scope="col" className="hidden sm:table-cell">
              Win rate
            </th>
            <th scope="col">Staked</th>
            <th scope="col" className="hidden sm:table-cell">
              Return
            </th>
            <th scope="col">Profit</th>
          </tr>
        </thead>
        <tbody>
          {games.map((row) => (
            <tr key={row.game} className="border-t border-line [&>*]:py-3">
              <th scope="row" className="text-left font-bold">
                {nameOf(row.game)}
                <span className="block text-sm font-normal text-muted sm:hidden">
                  Won {row.won} of {row.count}
                </span>
              </th>
              <td className="hidden sm:table-cell">{row.count}</td>
              <td className="hidden sm:table-cell">{winRateText(row)}</td>
              <td>{formatMoney(row.staked)}</td>
              <td className="hidden sm:table-cell">{returnText(row)}</td>
              <td className={`font-display font-extrabold ${toneOf(row.profit)}`}>
                {signedMoney(row.profit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
