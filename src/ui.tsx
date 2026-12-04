import {ActionControl} from './form-controls.tsx';
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg'; busy?: boolean; icon?: ReactNode; iconOnly?: boolean;
  ref?: Ref<HTMLButtonElement>;
};
/** Native semantics and form behavior; loading never removes the accessible name. */
export function Button({ variant, size = 'md', busy, disabled, icon, iconOnly, className = '', children, ...props }: ButtonProps) {
  const tone = variant ?? (className.split(/\s+/).includes('secondary') ? 'secondary' : 'primary');
  return <ActionControl {...props} className={`ui-button ${className}`} data-variant={tone} data-size={size}
    data-icon-only={iconOnly || undefined} disabled={disabled || busy} aria-busy={busy || undefined}>
    {icon && <span className="ui-button-icon" aria-hidden="true">{icon}</span>}
    {children}
  </ActionControl>;
}

export function NavItem({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {ref?:Ref<HTMLButtonElement>}) {
  return <ActionControl type="button" {...props} className={`ui-nav-item ${className}`} />;
}

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
export function Badge({ tone = 'neutral', className = '', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span {...props} className={`ui-badge ${className}`} data-tone={tone} />;
}

export function Surface({ as: Component = 'section', className = '', ...props }: HTMLAttributes<HTMLElement> & { as?: 'section' | 'article' | 'div' }) {
  return <Component {...props} className={`ui-surface ${className}`} />;
}

export function EmptyState({ title, children, icon, className = '' }: { title: string; children?: ReactNode; icon?: ReactNode; className?: string }) {
  return <div className={`ui-empty ${className}`}>
    {icon && <span className="ui-empty-icon" aria-hidden="true">{icon}</span>}
    <h3>{title}</h3>{children && <div className="ui-empty-description">{children}</div>}
  </div>;
}

export function Disclosure({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <details className={`ui-disclosure ${className}`}><summary>{label}</summary><div>{children}</div></details>;
}

export function SectionHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="ui-section-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{children && <div className="ui-header-actions">{children}</div>}</div>;
}

export const categoryStyle = (color: string): CSSProperties => ({ '--event-color': color } as CSSProperties);

/** Semantic data summary. Never use headings for numeric values. */
export function MetricCard({ label, value, hint, icon, action, tone = 'neutral', className = '' }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; action?: ReactNode; tone?: Tone; className?: string;
}) {
  return <Surface as="div" className={`ui-metric ${className}`} data-tone={tone}>
    {(icon || action) && <div className="ui-metric-actions">{icon && <span className="ui-metric-icon" aria-hidden="true">{icon}</span>}{action}</div>}
    <dl><dt>{label}</dt><dd>{value}</dd></dl>{hint && <div className="ui-metric-hint">{hint}</div>}
  </Surface>;
}

/** Main content precedes its inspector in reading and keyboard order. */
export function WorkspaceSplit({ children, detail, label, className = '' }: {
  children: ReactNode; detail?: ReactNode; label: string; className?: string;
}) {
  return <div className={`ui-workspace-split ${className}`} data-has-detail={!!detail}>
    <div className="ui-workspace-main">{children}</div>
    {detail && <aside className="ui-workspace-detail" aria-label={label}>{detail}</aside>}
  </div>;
}

export function CardGrid({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ui-card-grid ${className}`} />;
}
