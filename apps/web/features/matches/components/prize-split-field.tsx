'use client';

import { useState } from 'react';
import { placeName } from '../prizes';

const PRESETS = [
  { name: 'Winner takes all', split: [100] },
  { name: 'Top two', split: [70, 30] },
  { name: 'Top three', split: [60, 30, 10] },
];

interface PrizeSplitFieldProps {
  /** How many could play, which limits the paid places. */
  players: number;
  value: number[];
  onChange: (split: number[]) => void;
}

/** Chooses how the pot is shared: a preset, or any percentages that add up to 100. */
export function PrizeSplitField({ players, value, onChange }: PrizeSplitFieldProps) {
  const [custom, setCustom] = useState(
    () => !PRESETS.some(({ split }) => split.join() === value.join()),
  );
  const total = value.reduce((sum, share) => sum + share, 0);
  const setShare = (index: number, share: number) =>
    onChange(value.map((old, position) => (position === index ? share : old)));

  return (
    <fieldset>
      <legend className="font-medium">Prizes</legend>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {PRESETS.filter(({ split }) => split.length <= players).map(({ name, split }) => (
          <Option
            key={name}
            checked={!custom && split.join() === value.join()}
            onSelect={() => {
              setCustom(false);
              onChange(split);
            }}
            name={name}
            detail={split.map((share) => `${share}%`).join(' / ')}
          />
        ))}
        <Option
          checked={custom}
          onSelect={() => setCustom(true)}
          name="Custom"
          detail="Set each share"
        />
      </div>
      {custom && (
        <div className="mt-4 space-y-3">
          {value.map((share, index) => (
            <label key={index} className="flex items-center justify-between gap-4">
              {placeName(index)} place
              <span className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  value={share || ''}
                  onChange={(event) => setShare(index, Number(event.target.value))}
                  className="h-11 w-20 rounded-md border border-control bg-ground px-3 text-right tabular-nums"
                />
                %
              </span>
            </label>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              className={`font-semibold tabular-nums ${total === 100 ? 'text-brand' : 'text-amber'}`}
            >
              Total {total}%
            </p>
            <div className="flex gap-2">
              {value.length > 1 && (
                <PlaceButton onClick={() => onChange(value.slice(0, -1))}>Remove place</PlaceButton>
              )}
              {value.length < players && (
                <PlaceButton onClick={() => onChange([...value, Math.max(0, 100 - total)])}>
                  Add place
                </PlaceButton>
              )}
            </div>
          </div>
        </div>
      )}
    </fieldset>
  );
}

interface OptionProps {
  checked: boolean;
  onSelect: () => void;
  name: string;
  detail: string;
}

function Option({ checked, onSelect, name, detail }: OptionProps) {
  return (
    <label className="cursor-pointer rounded-md border border-control px-3 py-2.5 has-checked:border-brand has-checked:bg-brand has-checked:text-ground has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-brand">
      <input type="radio" name="prizes" className="sr-only" checked={checked} onChange={onSelect} />
      <span className="block font-semibold">{name}</span>
      <span className="block text-sm tabular-nums opacity-80">{detail}</span>
    </label>
  );
}

function PlaceButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press min-h-11 cursor-pointer rounded-md border border-control px-3 text-sm font-semibold hover:bg-surface-raised"
    >
      {children}
    </button>
  );
}
