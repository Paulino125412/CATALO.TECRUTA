import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
};

export function Button({
  variant = 'primary',
  isLoading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const getVariantStyles = () => {
    if (disabled) {
      return 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none';
    }
    switch (variant) {
      case 'primary':
        return 'bg-[#0752CE] hover:bg-[#0643A7] active:bg-[#05388C] text-white font-semibold shadow-sm border border-transparent';
      case 'secondary':
        return 'bg-white border border-[#CBD5E1] text-[#0752CE] hover:bg-blue-50/50 hover:border-[#0752CE] active:bg-blue-100/60 font-semibold shadow-sm';
      case 'danger':
        return 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 active:bg-rose-200 font-semibold shadow-sm';
      case 'ghost':
        return 'bg-transparent text-[#334155] hover:bg-slate-100 active:bg-slate-200 font-medium border border-transparent';
      default:
        return 'bg-[#0752CE] text-white font-semibold';
    }
  };

  return (
    <button
      disabled={disabled || isLoading}
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0752CE]/40 ${getVariantStyles()} ${className}`}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
}
