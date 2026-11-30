import type { ReactNode } from 'react';
import { Button, type ButtonProps } from './ui.tsx';

/** Section views belong in the toolbar; record actions remain with their record. */
export function ViewSwitcher<T extends string>({ label = 'Vistas', value, options, onChange, disabled }: {
  label?: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled?: boolean;
}) {
  return <div className="ui-view-switcher" role="group" aria-label={label}>{options.map(option =>
    <Button key={option.value} variant="ghost" size="sm" aria-pressed={value === option.value} disabled={disabled} onClick={() => onChange(option.value)}>{option.label}</Button>)}</div>;
}

/** Compact icon action with an accessible name and native hover label. */
export function ToolbarAction({ label, icon, ...props }: Omit<ButtonProps, 'children' | 'iconOnly'> & { label: string; icon: ReactNode }) {
  return <Button variant="ghost" size="sm" {...props} icon={icon} iconOnly aria-label={label} title={label} />;
}

/** One compact action row per subsection. Titles remain in the breadcrumb. */
export function PageToolbar({ label, context, children, filters, className = '' }: {
  label: string; context?: ReactNode; children?: ReactNode; filters?: ReactNode; className?: string;
}) {
  return <div className={`ui-page-toolbar ${className}`} role="group" aria-label={`Herramientas de ${label}`}>
    <div className="ui-toolbar-context">{context}</div>
    {children && <div className="ui-toolbar-actions">{children}</div>}
    {filters && <div className="ui-toolbar-filters">{filters}</div>}
  </div>;
}
