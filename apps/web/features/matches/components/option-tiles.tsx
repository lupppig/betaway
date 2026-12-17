'use client';

interface OptionTilesProps<Value> {
  legend: string;
  name: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** Two wide for names, three for short numbers. */
  columns: 2 | 3;
  describedBy?: string;
}

/** A choice of one, shown as tiles. */
export function OptionTiles<Value extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  columns,
  describedBy,
}: OptionTilesProps<Value>) {
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="font-medium">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`grid min-h-12 cursor-pointer place-items-center rounded-md border border-control px-3 py-2 text-center has-checked:border-lime has-checked:bg-lime has-checked:text-ground has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-lime ${columns === 2 ? 'font-semibold' : 'font-display text-xl font-bold'}`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
