/**
 * Two opposing sides that meet. It does not use the name, which may change.
 * Keep it the same as app/icon.svg, which browsers show in tabs.
 */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d="M14 0H100L86 100H0Z" className="fill-brand" />
      <path className="fill-plate" d="M26 22H58L44 78H14Z" />
      <path className="fill-plate" d="M74 78H44L58 22H88Z" opacity="0.45" />
    </svg>
  );
}
