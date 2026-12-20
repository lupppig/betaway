import { useId, type ComponentProps, type ReactNode } from 'react';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  hint?: string;
  error?: string;
  /** A control shown inside the right edge of the input. */
  action?: ReactNode;
}

export function TextField({ label, hint, error, action, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-semibold tracking-wide text-muted uppercase"
      >
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-0.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <div className="relative mt-2">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={`h-12 w-full rounded-sm border border-line bg-plate px-3.5 text-base text-ink caret-brand transition-colors duration-150 hover:border-control focus:border-brand aria-invalid:border-danger ${action ? 'pr-20' : ''}`}
          {...props}
        />
        {action && <div className="absolute inset-y-0 right-1.5 flex items-center">{action}</div>}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
