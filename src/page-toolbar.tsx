import type { ReactNode } from 'react';
import { Button, type ButtonProps } from './ui.tsx';

/** Compact icon action with an accessible name and native hover label. */
export function ToolbarAction({ label, icon, ...props }: Omit<ButtonProps, 'children' | 'iconOnly'> & { label: string; icon: ReactNode }) {
  return <Button variant="ghost" size="sm" {...props} icon={icon} iconOnly aria-label={label} title={label} />;
}

/** One compact action row per subsection. Titles remain in the breadcrumb. */
export function PageToolbar({ label, context, children, className = '' }: {
  label: string; context?: ReactNode; children?: ReactNode; className?: string;
}) {
  return <div className={`ui-page-toolbar ${className}`} role="group" aria-label={`Herramientas de ${label}`}>
    <div className="ui-toolbar-context">{context}</div>
    {children && <div className="ui-toolbar-actions">{children}</div>}
  </div>;
}
