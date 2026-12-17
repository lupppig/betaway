import {
  ChartBarIcon,
  ChartLineIcon,
  CheckerboardIcon,
  CrosshairIcon,
  CrownSimpleIcon,
  DiceFiveIcon,
  GameControllerIcon,
  GridNineIcon,
  HandFistIcon,
  HorseIcon,
  LightningIcon,
  ReceiptIcon,
  SwordIcon,
  UsersThreeIcon,
  UserIcon,
  WalletIcon,
} from '@phosphor-icons/react/dist/ssr';
import type { Icon } from '@phosphor-icons/react';
import { ESPORTS_GAMES, GAMES, type EsportsGame, type Game } from '@betaway/contracts';
import { GAME_NAMES } from '@/features/esports/text';
import { GAME_TEXT } from '@/features/matches/games';

export interface Destination {
  href: string;
  label: string;
  icon: Icon;
}

export const ESPORTS_ICONS: Record<EsportsGame, Icon> = {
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
  { href: '/', label: 'Esports', icon: GameControllerIcon },
  { href: '/games', label: 'Games', icon: DiceFiveIcon },
  { href: '/bets', label: 'My bets', icon: ReceiptIcon },
  { href: '/rooms', label: 'Rooms', icon: UsersThreeIcon },
  { href: '/account', label: 'Account', icon: UserIcon },
];

export const ESPORTS: (Destination & { game: EsportsGame })[] = ESPORTS_GAMES.map((game) => ({
  game,
  href: `/?game=${game}`,
  label: GAME_NAMES[game],
  icon: ESPORTS_ICONS[game],
}));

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
