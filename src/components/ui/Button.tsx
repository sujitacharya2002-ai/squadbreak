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
  sm: 'h-[var(--sb-btn-h-sm)] px-[var(--sb-btn-px-sm)] text-[length:var(--sb-text-btn-sm)] gap-[var(--sb-gap-sm)]',
  md: 'h-[var(--sb-btn-h-md)] px-[var(--sb-btn-px-md)] text-[length:var(--sb-text-btn)] gap-[var(--sb-gap-sm)]',
  lg: 'h-[var(--sb-btn-h-lg)] px-[var(--sb-btn-px-lg)] text-[length:var(--sb-text-btn)] gap-[var(--sb-gap)]',
  full: 'w-full h-[var(--sb-btn-h-lg)] px-[var(--sb-btn-px-lg)] text-[length:var(--sb-text-btn)] gap-[var(--sb-gap)]',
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
        className={`inline-flex items-center justify-center font-display font-bold leading-none tracking-wide rounded-[var(--sb-radius)] whitespace-nowrap shrink-0 select-none transition-all duration-[var(--duration-fast)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-[#02081E] cursor-pointer disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98] ${variantStyles} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {leftIcon && (
          <span className="shrink-0 inline-flex items-center justify-center [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]">
            {leftIcon}
          </span>
        )}
        {children}
        {rightIcon && (
          <span className="shrink-0 inline-flex items-center justify-center [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]">
            {rightIcon}
          </span>
        )}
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
  sm: 'w-[var(--sb-btn-h-sm)] h-[var(--sb-btn-h-sm)] [&>svg]:w-[var(--sb-icon-sm)] [&>svg]:h-[var(--sb-icon-sm)]',
  md: 'w-[var(--sb-btn-h-md)] h-[var(--sb-btn-h-md)] [&>svg]:w-[var(--sb-icon-md)] [&>svg]:h-[var(--sb-icon-md)]',
  lg: 'w-[var(--sb-btn-h-lg)] h-[var(--sb-btn-h-lg)] [&>svg]:w-[var(--sb-icon-lg)] [&>svg]:h-[var(--sb-icon-lg)]',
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
        className={`inline-flex items-center justify-center rounded-[var(--sb-radius)] shrink-0 select-none transition-all duration-[var(--duration-fast)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-[#02081E] cursor-pointer disabled:opacity-45 disabled:pointer-events-none active:scale-[0.97] ${variantStyles} ${ICON_SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = 'IconButton';
