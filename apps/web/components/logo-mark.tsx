/**
 * Two opposing sides that meet. It does not use the name, which may change.
 * Keep it the same as app/icon.svg, which browsers show in tabs.
 */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <rect width="100" height="100" rx="22" className="fill-brand" />
      <path className="fill-ground" d="M18 22H56L40 78H18Z" />
      <path className="fill-ground" d="M82 78H48L64 22H82Z" opacity="0.45" />
    </svg>
  );
}
