import { HandFistIcon, HandPalmIcon, HandPeaceIcon, type Icon } from '@phosphor-icons/react';
import type { Choice } from '@betaway/contracts';

export const CHOICE_NAMES: Record<Choice, string> = {
  ROCK: 'Rock',
  PAPER: 'Paper',
  SCISSORS: 'Scissors',
};

const HANDS: Record<Choice, Icon> = {
  ROCK: HandFistIcon,
  PAPER: HandPalmIcon,
  SCISSORS: HandPeaceIcon,
};

/** The hand that a player throws. Decorative: always shown with the choice's name. */
export function ChoiceSymbol({ choice, className = '' }: { choice: Choice; className?: string }) {
  const Hand = HANDS[choice];
  return <Hand aria-hidden weight="fill" className={className} />;
}
