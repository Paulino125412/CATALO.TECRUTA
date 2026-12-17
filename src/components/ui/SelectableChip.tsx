import React from 'react';
import { Check } from 'lucide-react';

export type SelectableChipProps = {
  selected: boolean;
  onClick: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
};

export function SelectableChip({
  selected,
  onClick,
  title,
  subtitle,
  icon,
  badge,
  className = '',
}: SelectableChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex items-center justify-between gap-3 p-3.5 min-h-[44px] rounded-xl border text-left transition-all ${
        selected
          ? 'bg-blue-50/60 border-2 border-[#0752CE] text-[#0752CE] shadow-sm'
          : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0752CE] hover:bg-slate-50 shadow-sm'
      } ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              selected ? 'bg-[#0752CE] text-white' : 'bg-slate-100 text-[#64748B]'
            }`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold truncate ${selected ? 'text-[#0752CE]' : 'text-[#0F172A]'}`}>
              {title}
            </span>
            {badge}
          </div>
          {subtitle && <p className="text-[11px] text-[#64748B] truncate mt-0.5">{subtitle}</p>}
        </div>
      </div>

      <div
        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
          selected
            ? 'bg-[#0752CE] border-[#0752CE] text-white'
            : 'bg-white border-slate-300 text-transparent'
        }`}
      >
        <Check className="w-3.5 h-3.5 stroke-[3]" />
      </div>
    </button>
  );
}
