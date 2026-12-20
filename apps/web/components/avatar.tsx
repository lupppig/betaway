const TONES = ['bg-home', 'bg-away', 'bg-positive', 'bg-amber', 'bg-brand', 'bg-muted'];

/** Stands for a person: the first letter of their name on a colour that stays theirs. Decorative. */
export function Avatar({ name, className = 'size-8' }: { name: string; className?: string }) {
  const sum = [...name].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-display text-base font-bold text-plate uppercase ${TONES[sum % TONES.length]} ${className}`}
    >
      {[...name][0]}
    </span>
  );
}
