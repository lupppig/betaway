import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'plate bg-brand px-6 text-plate hover:bg-brand-bright',
  secondary: 'bg-plate text-ink ring-1 ring-line ring-inset hover:bg-surface-raised',
  danger: 'plate bg-live px-6 text-ink hover:brightness-110',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
  /** Replaces the label and blocks further clicks while work is in progress. */
  pendingLabel?: string | false;
}

export function Button({
  variant = 'primary',
  pendingLabel = false,
  type = 'button',
  className = '',
  onClick,
  children,
  ...props
}: ButtonProps) {
  const pending = pendingLabel !== false;
  return (
    <button
      type={type}
      // Not `disabled`, which would drop keyboard focus in the middle of the action.
      aria-disabled={pending}
      onClick={pending ? (event) => event.preventDefault() : onClick}
      className={`press min-h-11 cursor-pointer rounded-sm px-4 font-display text-[1.05rem] font-bold tracking-wide uppercase aria-disabled:cursor-progress aria-disabled:opacity-70 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
