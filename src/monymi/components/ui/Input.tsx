import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, icon, error, className = '', ...props }) => {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">{label}</label>}
      <div className="relative">
        {icon && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            {icon}
          </div>
        )}
        <input id={id} 
          className={`ui-field w-full p-3 rounded-xl border bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 transition-colors placeholder-slate-400
            ${icon ? 'pl-11' : ''}
            ${error 
              ? 'border-rose-500 focus:ring-rose-500' 
              : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'
            }`}
          {...props}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={[props['aria-describedby'], error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        />
      </div>
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
};
