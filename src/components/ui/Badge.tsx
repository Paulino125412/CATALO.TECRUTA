import React from 'react';

export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'flat';

export type BadgeProps = {
  variant?: BadgeVariant;
  flat?: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
};

export function Badge({
  variant = 'neutral',
  flat = false,
  children,
  icon,
  className = '',
}: BadgeProps) {
  const getVariantStyles = () => {
    if (flat) {
      switch (variant) {
        case 'success':
          return 'bg-emerald-100 text-emerald-800';
        case 'warning':
          return 'bg-amber-100 text-amber-800';
        case 'danger':
          return 'bg-rose-100 text-rose-800';
        case 'primary':
          return 'bg-blue-100 text-[#0752CE]';
        case 'neutral':
        default:
          return 'bg-slate-100 text-slate-700';
      }
    }

    switch (variant) {
      case 'primary':
        return 'bg-blue-50 text-[#0752CE] border border-blue-200';
      case 'success':
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
      case 'warning':
        return 'bg-amber-50 text-amber-700 border border-amber-200';
      case 'danger':
        return 'bg-rose-50 text-rose-700 border border-rose-200';
      case 'neutral':
      default:
        return 'bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0]';
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md ${
        flat ? 'border-0 shadow-none' : ''
      } ${getVariantStyles()} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

export type ReadonlyDataBoxProps = {
  label: string;
  value: React.ReactNode;
  className?: string;
};

export function ReadonlyDataBox({ label, value, className = '' }: ReadonlyDataBoxProps) {
  return (
    <div className={`bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3 ${className}`}>
      <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block mb-0.5">
        {label}
      </span>
      <div className="text-sm font-semibold text-[#0F172A]">{value}</div>
    </div>
  );
}
