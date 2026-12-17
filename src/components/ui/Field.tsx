import React, { forwardRef } from 'react';

export type FieldBaseProps = {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
};

export type InputFieldProps = FieldBaseProps & React.InputHTMLAttributes<HTMLInputElement>;

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(function InputField(
  { label, error, hint, required, className = '', id, ...props },
  ref
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[#334155]">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        {...props}
        className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border rounded-lg text-[#0F172A] placeholder:text-slate-400 transition-colors shadow-sm ${
          error
            ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
            : 'border-[#94A3B8] hover:border-[#0752CE] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none'
        } ${props.disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed hover:border-[#94A3B8]' : ''}`}
      />
      {error && <p className="text-[11px] text-red-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
});

export type TextareaFieldProps = FieldBaseProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export function TextareaField({
  label,
  error,
  hint,
  required,
  className = '',
  id,
  ...props
}: TextareaFieldProps) {
  const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={textareaId} className="block text-xs font-semibold text-[#334155]">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      <textarea
        id={textareaId}
        {...props}
        className={`w-full min-h-[88px] px-3.5 py-2.5 text-sm bg-white border rounded-lg text-[#0F172A] placeholder:text-slate-400 transition-colors shadow-sm resize-y ${
          error
            ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
            : 'border-[#94A3B8] hover:border-[#0752CE] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none'
        } ${props.disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed hover:border-[#94A3B8]' : ''}`}
      />
      {error && <p className="text-[11px] text-red-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
}

export type SelectFieldProps = FieldBaseProps & React.SelectHTMLAttributes<HTMLSelectElement>;

export function SelectField({
  label,
  error,
  hint,
  required,
  className = '',
  id,
  children,
  ...props
}: SelectFieldProps) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-[#334155]">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      <select
        id={selectId}
        {...props}
        className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border rounded-lg text-[#0F172A] transition-colors shadow-sm ${
          error
            ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
            : 'border-[#94A3B8] hover:border-[#0752CE] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none'
        } ${props.disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed hover:border-[#94A3B8]' : ''}`}
      >
        {children}
      </select>
      {error && <p className="text-[11px] text-red-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
}
