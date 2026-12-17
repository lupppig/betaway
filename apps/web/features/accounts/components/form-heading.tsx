'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface FormHeadingProps {
  title: string;
  children?: ReactNode;
  /** Set when this heading replaces a form, so keyboard and screen reader users follow. */
  takeFocus?: boolean;
}

export function FormHeading({ title, children, takeFocus = false }: FormHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) heading.current?.focus();
  }, [takeFocus]);

  return (
    <header className="mb-8">
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold tracking-tight">
        {title}
      </h1>
      {children && <p className="mt-2 text-muted">{children}</p>}
    </header>
  );
}
