import Link from 'next/link';
import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'plate bg-brand px-6 text-plate hover:bg-brand-bright',
  secondary: 'bg-plate text-ink ring-1 ring-line ring-inset hover:bg-surface-raised',
};

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: keyof typeof VARIANTS;
}

/** A link that looks like a button, because it is an action of its section. */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return (
    <Link
      className={`press inline-flex min-h-11 items-center justify-center rounded-sm px-4 font-display text-[1.05rem] font-bold tracking-wide whitespace-nowrap uppercase ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
