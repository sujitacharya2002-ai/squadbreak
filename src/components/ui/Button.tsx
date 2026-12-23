import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'ghost' | 'danger' | 'chip';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'full';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-blue-400/75 bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_6px_18px_rgba(37,99,235,0.38)] hover:from-[#3B82F6] hover:to-[#2563EB]',
  secondary:
    'border border-blue-400/40 bg-[#081F56]/90 text-blue-50 hover:bg-[#0D2B72] hover:border-blue-300/70',
  gold:
    'border border-amber-200/80 bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1D0F02] shadow-[0_6px_18px_rgba(245,158,11,0.36)] hover:from-[#FEF08A] hover:to-[#F59E0B]',
  ghost:
    'border border-white/15 bg-white/5 text-blue-100 hover:bg-white/15 hover:text-white',
  danger:
    'border border-red-400/70 bg-gradient-to-b from-[#E11D38] to-[#9F1239] text-white shadow-[0_6px_18px_rgba(225,29,56,0.38)] hover:from-[#F43F5E] hover:to-[#BE123C]',
  chip:
    'border border-blue-400/35 bg-[#051438]/85 text-blue-100 hover:bg-[#0A235C] hover:border-blue-300/65',
};

const ACTIVE_CHIP_CLASSES =
  'border-amber-300/85 bg-[#12337E] text-[#FEF08A] shadow-[0_0_12px_rgba(253,224,71,0.28)]';

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[var(--sb-btn-h-sm)] px-3 text-xs gap-1.5',
  md: 'min-h-[var(--sb-btn-h-md)] px-4 text-sm gap-2',
  lg: 'min-h-[var(--sb-btn-h-lg)] px-5 text-sm sm:text-base gap-2',
  full: 'w-full min-h-[var(--sb-btn-h-md)] px-4 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      active = false,
      leftIcon,
      rightIcon,
      className = '',
      children,
      type = 'button',
      disabled,
      ...rest
    },
    ref
  ) => {
    const variantStyles =
      variant === 'chip' && active
        ? ACTIVE_CHIP_CLASSES
        : VARIANT_CLASSES[variant];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        className={`inline-flex items-center justify-center font-display font-bold tracking-wide rounded-[var(--radius-control)] whitespace-nowrap shrink-0 select-none transition-all duration-[var(--duration-fast)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-[#02081E] cursor-pointer disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98] ${variantStyles} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>}
        {children}
        {rightIcon && <span className="shrink-0 inline-flex items-center">{rightIcon}</span>}
      </button>
    );
  }
);
Button.displayName = 'Button';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
}

const ICON_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-8 min-w-[var(--sb-btn-h-sm)] min-h-[var(--sb-btn-h-sm)]',
  md: 'w-10 h-10 min-w-[var(--sb-btn-h-md)] min-h-[var(--sb-btn-h-md)]',
  lg: 'w-12 h-12 min-w-[var(--sb-btn-h-lg)] min-h-[var(--sb-btn-h-lg)]',
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      label,
      variant = 'secondary',
      size = 'md',
      active = false,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const variantStyles =
      variant === 'chip' && active
        ? ACTIVE_CHIP_CLASSES
        : VARIANT_CLASSES[variant];

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={rest.title ?? label}
        className={`inline-flex items-center justify-center rounded-[var(--radius-control)] shrink-0 select-none transition-all duration-[var(--duration-fast)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-[#02081E] cursor-pointer disabled:opacity-45 disabled:pointer-events-none active:scale-[0.97] ${variantStyles} ${ICON_SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = 'IconButton';
