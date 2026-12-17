import React from 'react';
import { Check } from 'lucide-react';

export type CheckboxFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
};

export function CheckboxField({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = '',
  id,
}: CheckboxFieldProps) {
  const checkboxId = id || (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : 'checkbox');

  return (
    <label
      htmlFor={checkboxId}
      className={`flex items-start gap-3 cursor-pointer select-none py-1 ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
    >
      <div className="relative flex items-center pt-0.5">
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <div
          className={`w-[22px] h-[22px] rounded-md border transition-all flex items-center justify-center ${
            checked
              ? 'bg-[#0752CE] border-[#0752CE] text-white shadow-sm'
              : 'bg-white border-[#94A3B8] hover:border-[#0752CE]'
          } peer-focus-visible:ring-2 peer-focus-visible:ring-[#0752CE]/40`}
        >
          {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </div>
      </div>
      <div className="min-w-0">
        <span className="text-xs font-semibold text-[#0F172A] block">{label}</span>
        {description && <span className="text-[11px] text-[#64748B] block mt-0.5">{description}</span>}
      </div>
    </label>
  );
}

export type RadioFieldProps = {
  checked: boolean;
  onChange: () => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
};

export function RadioField({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = '',
  id,
  name,
}: RadioFieldProps) {
  const radioId = id || (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : 'radio');

  return (
    <label
      htmlFor={radioId}
      className={`flex items-start gap-3 cursor-pointer select-none py-1 ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
    >
      <div className="relative flex items-center pt-0.5">
        <input
          id={radioId}
          type="radio"
          name={name}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          className="sr-only peer"
        />
        <div
          className={`w-[22px] h-[22px] rounded-full border transition-all flex items-center justify-center ${
            checked
              ? 'border-[#0752CE] bg-white text-[#0752CE]'
              : 'border-[#94A3B8] bg-white hover:border-[#0752CE]'
          } peer-focus-visible:ring-2 peer-focus-visible:ring-[#0752CE]/40`}
        >
          {checked && <div className="w-3 h-3 rounded-full bg-[#0752CE]" />}
        </div>
      </div>
      <div className="min-w-0">
        <span className="text-xs font-semibold text-[#0F172A] block">{label}</span>
        {description && <span className="text-[11px] text-[#64748B] block mt-0.5">{description}</span>}
      </div>
    </label>
  );
}
