'use client';

import { useLayoutEffect, useRef, type ChangeEvent } from 'react';

/** Enough for any amount in naira, and short enough to stay a safe integer in kobo. */
const MAX_WHOLE_DIGITS = 12;
/** Kobo: two digits. */
const MAX_FRACTION_DIGITS = 2;

/** An amount with its whole part in groups of three, such as 1,250,000 or 1,250.50. */
export function groupDigits(amount: string): string {
  const [whole = '', ...fraction] = amount.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction.length ? `${grouped}.${fraction.join('')}` : grouped;
}

/**
 * Props for an amount input that shows commas while the person types. The amount itself stays
 * plain, such as "1250000", so callers read it with Number(). A decimal point is kept rather than
 * dropped, so 128.02 can never turn into 12,802: the form decides whether kobo are allowed.
 * The caret stays beside the character it was next to when a comma appears or goes, and deleting
 * a comma deletes the digit beside it, so the comma never gets in the way.
 */
export function useAmountInput(amount: string, onAmount: (amount: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  /** How many characters other than commas sit before the caret after the last change. */
  const caret = useRef<number | null>(null);
  const value = groupDigits(amount);

  useLayoutEffect(() => {
    const input = ref.current;
    const wanted = caret.current;
    caret.current = null;
    if (!input || wanted === null || document.activeElement !== input) return;
    const position = positionAfter(value, wanted);
    input.setSelectionRange(position, position);
  });

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value;
    const end = event.target.selectionStart ?? typed.length;
    let before = clean(typed.slice(0, end)).length;
    let next = clean(typed);
    // Backspace or delete on a comma removes only the comma, which comes straight back, so take
    // the digit next to it instead.
    if (next === amount) {
      const kind = (event.nativeEvent as InputEvent).inputType;
      if (kind === 'deleteContentBackward' && before > 0) {
        next = next.slice(0, before - 1) + next.slice(before);
        before -= 1;
      } else if (kind === 'deleteContentForward') {
        next = next.slice(0, before) + next.slice(before + 1);
      }
    }
    const [tidy, caretAt] = tidyWithCaret(next, before);
    // An unchanged amount renders nothing, so no layout effect would clear a pending caret.
    caret.current = tidy === amount ? null : caretAt;
    onAmount(tidy);
  }

  return { ref, value, onChange, type: 'text', inputMode: 'numeric', autoComplete: 'off' } as const;
}

/** Digits and the first decimal point; commas, spaces, currency signs and the rest go. */
function clean(text: string): string {
  const kept = text.replace(/[^\d.]/g, '');
  const point = kept.indexOf('.');
  return point === -1 ? kept : kept.slice(0, point + 1) + kept.slice(point + 1).replaceAll('.', '');
}

/**
 * Drops leading zeros, and digits past the caps on the whole part and on the kobo. Returns the
 * tidy amount and how many of its characters come before the caret, counting only what was
 * removed from before the caret.
 */
function tidyWithCaret(amount: string, before: number): [string, number] {
  const zeros = /^0+(?=\d)/.exec(amount)?.[0].length ?? 0;
  let tidy = '';
  let caretAt = 0;
  let whole = 0;
  let fraction: number | null = null;
  for (let index = zeros; index < amount.length; index += 1) {
    const character = amount[index]!;
    let keep: boolean;
    if (character === '.') {
      keep = true;
      fraction = 0;
    } else if (fraction === null) {
      keep = whole < MAX_WHOLE_DIGITS;
      if (keep) whole += 1;
    } else {
      keep = fraction < MAX_FRACTION_DIGITS;
      if (keep) fraction += 1;
    }
    if (!keep) continue;
    tidy += character;
    if (index < before) caretAt += 1;
  }
  return [tidy, caretAt];
}

/** The position in the grouped text just after its first `count` characters that are not commas. */
function positionAfter(grouped: string, count: number): number {
  if (count === 0) return 0;
  let seen = 0;
  for (let index = 0; index < grouped.length; index += 1) {
    if (grouped[index] !== ',') seen += 1;
    if (seen === count) return index + 1;
  }
  return grouped.length;
}
