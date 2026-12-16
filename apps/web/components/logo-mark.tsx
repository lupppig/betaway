/**
 * A chip split into two opposing sides. It does not use the name, which may change.
 * Keep it the same as app/icon.svg, which browsers show in tabs.
 */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <circle cx="50" cy="50" r="49" className="fill-lime" />
      <path
        className="fill-ground"
        d="M40.7 1.9A49 49 0 0 1 59.3 1.9L56.7 15.6A35 35 0 0 0 43.3 15.6ZM87.0 17.9A49 49 0 0 1 96.3 34.0L83.1 38.6A35 35 0 0 0 76.4 27.0ZM96.3 66.0A49 49 0 0 1 87.0 82.1L76.4 73.0A35 35 0 0 0 83.1 61.4ZM59.3 98.1A49 49 0 0 1 40.7 98.1L43.3 84.4A35 35 0 0 0 56.7 84.4ZM13.0 82.1A49 49 0 0 1 3.7 66.0L16.9 61.4A35 35 0 0 0 23.6 73.0ZM3.7 34.0A49 49 0 0 1 13.0 17.9L23.6 27.0A35 35 0 0 0 16.9 38.6Z"
      />
      <path className="fill-ground" d="M34 66A22.6 22.6 0 0 1 66 34Z" />
      <path className="fill-ink" d="M34 66A22.6 22.6 0 0 0 66 34Z" />
    </svg>
  );
}
