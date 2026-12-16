import Link from 'next/link';
import { LogoMark } from './logo-mark';

export function Wordmark() {
  return (
    <Link
      href="/"
      className="group flex items-center gap-2.5 rounded-sm font-display text-xl font-bold tracking-tight"
    >
      <LogoMark className="size-8 transition-transform duration-500 ease-out group-hover:rotate-180 motion-reduce:transition-none" />
      Betaway
    </Link>
  );
}
