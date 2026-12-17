import { useState } from 'react';
import { round2 } from '../../lib/salesNote';

export type SmartNumberInputProps = {
  id?: string;
  value: number;
  min?: number;
  max?: number;
  integer?: boolean;
  ariaLabel?: string;
  className?: string;
  onValueChange: (next: number) => void;
};

/**
 * Controlled numeric input that eliminates the "sticky zero" issue:
 * selects text on focus, lets users clear/type decimals freely, and clamps safely on blur.
 */
export function SmartNumberInput({
  id,
  value,
  min = 0,
  max = 10_000_000,
  integer = false,
  ariaLabel,
  className,
  onValueChange,
}: SmartNumberInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = focused ? draft : String(value);

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      aria-label={ariaLabel}
      value={displayValue}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        const inputEl = e.currentTarget;
        requestAnimationFrame(() => inputEl.select());
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(',', '.');
        if (raw === '' || (integer ? /^\d*$/.test(raw) : /^\d*\.?\d*$/.test(raw))) {
          if (raw !== '' && raw !== '.') {
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              const clamped = Math.min(
                max,
                Math.max(0, integer ? Math.floor(parsed) : round2(parsed))
              );
              setDraft(parsed > max ? String(clamped) : raw);
              onValueChange(clamped);
              return;
            }
          }
          setDraft(raw);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        const safe = Number.isFinite(parsed)
          ? Math.min(max, Math.max(min, integer ? Math.floor(parsed) : round2(parsed)))
          : min;
        onValueChange(safe);
      }}
      className={className}
    />
  );
}
