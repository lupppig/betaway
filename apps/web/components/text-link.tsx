import Link from 'next/link';
import type { ComponentProps } from 'react';

export function TextLink({ className = '', ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={`rounded-sm font-medium text-ink underline decoration-lime decoration-2 underline-offset-4 transition-colors duration-150 hover:text-lime ${className}`}
      {...props}
    />
  );
}
