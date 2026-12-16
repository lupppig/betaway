import Link from 'next/link';
import type { ComponentProps } from 'react';

const TONES = {
  lime: 'bg-lime text-ground hover:bg-lime-bright',
  dark: 'bg-ground text-ink hover:bg-surface-raised focus-visible:outline-ground',
};

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  tone?: keyof typeof TONES;
}

/** A link that is the main action of its section. */
export function ButtonLink({ tone = 'lime', className = '', ...props }: ButtonLinkProps) {
  return (
    <Link
      className={`inline-flex min-h-14 items-center rounded-md px-7 text-lg font-semibold transition-colors duration-150 ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}
