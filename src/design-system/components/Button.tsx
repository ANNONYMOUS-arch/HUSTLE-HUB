import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'highlight'
  | 'emerald'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0D0F12] text-white hover:bg-[#232730] active:bg-[#000000] border border-transparent shadow-xs',
  highlight:
    'bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] active:bg-[#EAB308] border border-transparent shadow-xs font-semibold',
  emerald:
    'bg-[#10B981] text-white hover:bg-[#059669] active:bg-[#047857] border border-transparent shadow-xs',
  secondary:
    'bg-[#F1F1EC] text-[#0D0F12] hover:bg-[#E5E5E0] active:bg-[#D4D4CC] border border-transparent',
  outline:
    'bg-white text-[#0D0F12] border border-[#E5E5E0] hover:bg-[#F8F8F6] hover:border-[#D4D4CC] shadow-xs',
  ghost:
    'bg-transparent text-[#0D0F12] hover:bg-[#F1F1EC] border border-transparent',
  danger:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent shadow-xs',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-4 py-1.5 text-xs rounded-full gap-1.5',
  md: 'min-h-[42px] px-5 py-2.5 text-sm rounded-full gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-sm rounded-full gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={[
        'inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0',
        'transition-colors duration-150 ease-out cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0F12]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {isLoading ? (
        <span
          aria-hidden="true"
          className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
        />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
}
