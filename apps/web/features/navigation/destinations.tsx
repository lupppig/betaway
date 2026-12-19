import {
  ChartBarIcon,
  ChartLineIcon,
  CheckerboardIcon,
  CrosshairIcon,
  CrownSimpleIcon,
  DiceFiveIcon,
  GridNineIcon,
  HandFistIcon,
  HorseIcon,
  LightningIcon,
  ReceiptIcon,
  SoccerBallIcon,
  SwordIcon,
  UsersThreeIcon,
  UserIcon,
  WalletIcon,
} from '@phosphor-icons/react/dist/ssr';
import type { Icon } from '@phosphor-icons/react';
import {
  ESPORTS_GAMES,
  GAMES,
  OFFERED_GAMES,
  SPORTS,
  type EventGame,
  type Game,
} from '@betaway/contracts';
import { GAME_NAMES } from '@/features/esports/text';
import { GAME_TEXT } from '@/features/matches/games';

export interface Destination {
  href: string;
  label: string;
  icon: Icon;
}

export const EVENT_ICONS: Record<EventGame, Icon> = {
  FOOTBALL: SoccerBallIcon,
  CS2: CrosshairIcon,
  VALORANT: LightningIcon,
  DOTA_2: SwordIcon,
  LEAGUE_OF_LEGENDS: CrownSimpleIcon,
};

export const GAME_ICONS: Record<Game, Icon> = {
  CHESS: HorseIcon,
  CHECKERS: CheckerboardIcon,
  LUDO: GridNineIcon,
  DICE_DUEL: DiceFiveIcon,
  ROCK_PAPER_SCISSORS: HandFistIcon,
};

export const MAIN: Destination[] = [
  { href: '/', label: 'Sports', icon: SoccerBallIcon },
  { href: '/games', label: 'Games', icon: DiceFiveIcon },
  { href: '/bets', label: 'My bets', icon: ReceiptIcon },
  { href: '/rooms', label: 'Rooms', icon: UsersThreeIcon },
  { href: '/account', label: 'Account', icon: UserIcon },
];

const toEvents = (game: EventGame) => ({
  game,
  href: `/?game=${game}`,
  label: GAME_NAMES[game],
  icon: EVENT_ICONS[game],
});
const offered = (games: readonly EventGame[]) =>
  games.filter((game) => OFFERED_GAMES.includes(game)).map(toEvents);
export const SPORT_EVENTS: (Destination & { game: EventGame })[] = offered(SPORTS);
/** Empty while esports is switched off. */
export const ESPORT_EVENTS: (Destination & { game: EventGame })[] = offered(ESPORTS_GAMES);

export const PLAYER_GAMES: (Destination & { game: Game })[] = GAMES.map((game) => ({
  game,
  href: `/games?game=${game}`,
  label: GAME_TEXT[game].name,
  icon: GAME_ICONS[game],
}));

export const YOURS: Destination[] = [
  { href: '/bets', label: 'My bets', icon: ReceiptIcon },
  { href: '/analysis', label: 'Analysis', icon: ChartLineIcon },
  { href: '/rooms', label: 'Rooms', icon: UsersThreeIcon },
  { href: '/record', label: 'Record', icon: ChartBarIcon },
  { href: '/wallet', label: 'Wallet', icon: WalletIcon },
];

/** Whether a page belongs to one of the main destinations. */
export function isWithin(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/live/');
  return pathname === href || pathname.startsWith(`${href}/`);
}
