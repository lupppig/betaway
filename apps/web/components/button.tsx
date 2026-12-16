import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-lime text-ground hover:bg-lime-bright',
  secondary: 'border border-control text-ink hover:bg-surface-raised',
  danger: 'bg-danger text-ground hover:brightness-110',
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
      className={`min-h-12 cursor-pointer rounded-md px-5 font-semibold press aria-disabled:cursor-progress aria-disabled:opacity-70 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
