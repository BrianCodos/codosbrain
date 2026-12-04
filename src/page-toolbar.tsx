import {createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';

const ToolsTarget = createContext<HTMLDivElement | null>(null);

/** Filters that belong immediately above a content canvas, without portal placement. */
export function SectionFilters({label,children}:{label:string;children:ReactNode}) {
  return <div className="ui-section-filters" role="group" aria-label={label}>{children}</div>;
}

export function SectionTools({breadcrumb, children}:{breadcrumb:ReactNode; children:ReactNode}) {
  const [target,setTarget]=useState<HTMLDivElement|null>(null);
  return <ToolsTarget.Provider value={target}>
    <div className="section-context-bar">{breadcrumb}<div className="section-tools-slot" ref={setTarget}/></div>
    {children}
  </ToolsTarget.Provider>;
}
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
  const target = useContext(ToolsTarget);
  const anchor = useRef<HTMLSpanElement>(null);
  const [placement,setPlacement] = useState<{theme:string; disabled:boolean} | null>(null);
  useLayoutEffect(() => {
    const parent = anchor.current?.parentElement;
    if (!target || !parent) return;
    function sync() {
      if (!parent || parent.closest('[hidden], form, dialog, details')) { setPlacement(null); return; }
      const theme = parent.closest('.monymi-app') ? 'monymi-app dark' : parent.closest('.pappy-app') ? 'pappy-app' : '';
      const disabled = Boolean(parent.closest('fieldset:disabled'));
      setPlacement(old => old?.theme === theme && old.disabled === disabled ? old : {theme,disabled});
    }
    sync();
    const observer = new MutationObserver(sync);
    for (let ancestor:HTMLElement|null=parent; ancestor; ancestor=ancestor.parentElement)
      observer.observe(ancestor,{attributes:true,attributeFilter:['hidden','disabled']});
    return () => observer.disconnect();
  }, [target]);
  const tools = <div className={`ui-page-toolbar ${className}`} role="group" aria-label={`Herramientas de ${label}`}>
    <div className="ui-toolbar-context">{context}</div>
    {children && <div className="ui-toolbar-actions">{children}</div>}
    {filters && <div className="ui-toolbar-filters">{filters}</div>}
  </div>;
  if (!target) return tools;
  return <><span hidden ref={anchor}/>{placement ? createPortal(<fieldset disabled={placement.disabled} className={'section-tools-group '+placement.theme}>{tools}</fieldset>,target) : tools}</>;
}
