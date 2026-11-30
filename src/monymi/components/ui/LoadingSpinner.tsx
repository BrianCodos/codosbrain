import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  size?: number;
  className?: string;
  colorClass?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 24, 
  className = '', 
  colorClass = 'text-emerald-500' 
}) => {
  return (
    <Loader2 
      size={size} 
      className={`animate-spin ${colorClass} ${className}`} 
    />
  );
};
