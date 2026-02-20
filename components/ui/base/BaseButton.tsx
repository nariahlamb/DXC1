import React from 'react';
import { Loader2 } from 'lucide-react';

export interface BaseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'ghost' | 'glass' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const BaseButton: React.FC<BaseButtonProps> = ({
  children,
  className = '',
  variant = 'solid',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled,
  ...props
}) => {
  const baseStyles = `
    relative inline-flex items-center justify-center gap-2
    font-ui font-medium tracking-wide
    transition-all duration-200 ease-out
    disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
    overflow-hidden
    group
  `;

  const variants = {
    solid: `
      bg-surface-floating text-content-primary shadow-inner-glow shadow-panel-light
      hover:bg-[var(--color-hestia-blue-base)] hover:text-parchment-50
      hover:shadow-glow-blue active:scale-95
    `,
    outline: `
      bg-transparent shadow-inner-glow text-content-primary
      hover:bg-white/5 hover:border-white/40
      active:scale-[0.98]
    `,
    ghost: `
      bg-transparent text-content-secondary
      hover:text-parchment-50 hover:bg-white/5
      active:scale-95
    `,
    glass: `
      bg-white/5 border border-white/[0.03] text-content-primary
      backdrop-blur-md shadow-inner-glow
      hover:bg-white/10 hover:border-white/20 hover:shadow-panel-light
      active:scale-[0.98]
    `,
    danger: `
      bg-red-900/20 border border-red-500/30 text-red-400
      hover:bg-red-500/80 hover:text-parchment-50 hover:border-red-500 shadow-inner-glow
      active:scale-95
    `,
    gold: `
      bg-gradient-to-b from-[var(--color-guild-gold)]/20 to-amber-600/10 shadow-inner-glow
      border border-[var(--color-guild-gold)]/50 text-amber-200
      hover:text-parchment-50 hover:border-[var(--color-guild-gold)]
      hover:shadow-glow-gold
      active:scale-[0.98]
    `
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs rounded',
    md: 'h-10 px-4 text-sm rounded-md',
    lg: 'h-12 px-6 text-base rounded-lg',
    icon: 'h-10 w-10 p-0 rounded-md',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {/* Loading Spinner */}
      {isLoading && (
        <Loader2 className="w-4 h-4 animate-spin absolute" />
      )}

      {/* Content (Hidden when loading) */}
      <div className={`flex items-center gap-2 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
        {leftIcon && <span className="text-current opacity-80 group-hover:opacity-100">{leftIcon}</span>}
        {children}
        {rightIcon && <span className="text-current opacity-80 group-hover:opacity-100">{rightIcon}</span>}
      </div>

      {/* Shimmer Effect for Solid/Gold variants */}
      {(variant === 'solid' || variant === 'gold') && !disabled && (
        <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
      )}
    </button>
  );
};
