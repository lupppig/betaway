import Link from 'next/link';
import { LogoMark } from './logo-mark';

export function Wordmark() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 rounded-sm font-display text-2xl font-extrabold tracking-wide uppercase"
    >
      <LogoMark className="size-7" />
      Betaway
    </Link>
  );
}
