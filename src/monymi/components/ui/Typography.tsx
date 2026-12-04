import React from 'react';
import { cn } from '../../utils/cn.ts';

type TypographyVariant = 'h1' | 'h2' | 'h3' | 'body' | 'muted' | 'label';

interface TypographyProps {
  variant?: TypographyVariant;
  children: React.ReactNode;
  className?: string;
  as?: React.ElementType;
}

// Compatibility adapter: typography resolves to the shared Marfil tokens.
const styles: Record<TypographyVariant, string> = {
  h1: "text-[length:var(--text-page)] font-bold text-slate-900 dark:text-white",
  h2: "text-[length:var(--text-section)] font-bold text-slate-900 dark:text-white",
  h3: "text-[length:var(--text-title)] font-semibold text-slate-900 dark:text-white",
  body: "text-[length:var(--text-body)] font-medium text-slate-900 dark:text-white",
  muted: "text-[length:var(--text-small)] font-medium text-slate-500 dark:text-slate-400",
  label: "text-[length:var(--text-small)] font-medium text-slate-700 dark:text-slate-300"
};

export const Typography: React.FC<TypographyProps> = ({
  variant = 'body',
  children,
  className = '',
  as
}) => {
  const Component = as || (
    variant === 'h1' ? 'h1' :
    variant === 'h2' ? 'h2' :
    variant === 'h3' ? 'h3' :
    variant === 'label' ? 'label' :
    variant === 'muted' ? 'span' : 'p'
  );

  return (
    <Component className={cn(styles[variant], className)}>
      {children}
    </Component>
  );
};
