import React from 'react';
import { Button as SharedButton } from '../../../ui.tsx';
import { LoadingSpinner } from './LoadingSpinner.tsx';
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg'; icon?: React.ReactNode; fullWidth?: boolean; iconOnly?: boolean; isLoading?: boolean;
}
/** Compatibility adapter: finance uses the same control as the rest of CodosBrain. */
export const Button: React.FC<ButtonProps> = ({ children, fullWidth, iconOnly, isLoading, icon, className = '', ...props }) => (
  <SharedButton {...props} className={`${fullWidth ? 'w-full' : ''} ${className}`} busy={isLoading} iconOnly={iconOnly}
    aria-label={props['aria-label'] ?? (iconOnly && typeof children === 'string' ? children : undefined)}
    icon={isLoading ? <LoadingSpinner size={16} colorClass="text-current" /> : icon}>
    {!iconOnly && children}
  </SharedButton>
);
