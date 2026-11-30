import React from 'react';
import { LoadingSpinner } from './LoadingSpinner.tsx';

interface LoadingViewProps {
  message?: string;
  className?: string;
}

export const LoadingView: React.FC<LoadingViewProps> = ({ 
  message = 'Cargando...',
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center justify-center min-h-[50vh] p-8 space-y-4 bg-transparent ${className}`}>
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center justify-center gap-3 w-full max-w-xs text-center">
        <LoadingSpinner size={32} />
        <p className="text-slate-500 dark:text-slate-400 font-medium">{message}</p>
      </div>
    </div>
  );
};
