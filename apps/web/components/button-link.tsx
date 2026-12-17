import Link from 'next/link';
import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-brand text-ground hover:bg-brand-bright',
  secondary: 'bg-surface-raised text-ink hover:bg-line',
};

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: keyof typeof VARIANTS;
}

/** A link that looks like a button, because it is an action of its section. */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return (
    <Link
      className={`press inline-flex min-h-11 items-center justify-center rounded-md px-4 font-bold whitespace-nowrap ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
