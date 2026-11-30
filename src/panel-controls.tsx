import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button, NavItem } from './ui.tsx';
import { PanelLeftClose, PanelLeftOpen, Maximize2, Minimize2 } from 'lucide-react';

export function usePanelLayout() {
  const [panels, setPanels] = useState(() => {
    try { const value = JSON.parse(window.localStorage.getItem('codosbrain:panels:marfil:v1') ?? '{}'); return { primary: value.primary !== false, context: value.context === true }; }
    catch { return { primary: true, context: false }; }
  });
  const [focused, setFocused] = useState(false);
  const focusButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { try { window.localStorage.setItem('codosbrain:panels:marfil:v1', JSON.stringify(panels)); } catch { /* Layout remains usable when storage is unavailable. */ } }, [panels]);
  useEffect(() => {
    if (!focused) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) { setFocused(false); focusButton.current?.focus(); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [focused]);
  return { panels, focused, focusButton, toggle: (panel: 'primary' | 'context') => setPanels(previous => ({ ...previous, [panel]: !previous[panel] })), toggleFocus: () => setFocused(previous => !previous) };
}

export function PanelToggle({ collapsed, onClick, context = false }: { collapsed: boolean; onClick: () => void; context?: boolean }) {
  const label = `${collapsed ? 'Expandir' : 'Plegar'} menú ${context ? 'contextual' : 'principal'}`;
  return <Button type="button" variant="ghost" size="sm" iconOnly className="panel-toggle" aria-label={label} title={label}
    aria-expanded={!collapsed} aria-controls={context ? 'context-sidebar' : 'primary-sidebar'} onClick={onClick}>
    {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
  </Button>;
}
export function FocusToggle({ layout }: { layout: ReturnType<typeof usePanelLayout> }) {
  const label = layout.focused ? 'Salir de pantalla completa' : 'Pantalla completa';
  return <Button ref={layout.focusButton} type="button" variant="ghost" iconOnly className="focus-toggle" aria-label={label}
    title={layout.focused ? 'Restaurar paneles (Esc)' : 'Pantalla completa · ocultar paneles'} aria-pressed={layout.focused}
    aria-controls="primary-sidebar context-sidebar" onClick={layout.toggleFocus}>
    {layout.focused ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
  </Button>;
}

/** Portal labels stay visible outside scrollable rails; keyboard and pointer share behavior. */
export function SidebarNavItem({ label, icon, collapsed = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: ReactNode; collapsed?: boolean }) {
  const id = useId();
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clear = () => { clearTimeout(hideTimer.current); };
  const hide = () => { clear(); setAnchor(null); };
  const show = (element: HTMLButtonElement) => {
    clear(); if (!collapsed) return;
    const rect = element.getBoundingClientRect();
    setAnchor({ left: Math.min(rect.right + 10, window.innerWidth - 190), top: Math.max(8, Math.min(rect.top + rect.height / 2, window.innerHeight - 32)) });
  };
  const leave = () => { clear(); hideTimer.current = setTimeout(() => setAnchor(null), 120); };
  useEffect(() => { hide(); }, [collapsed, label]);
  useEffect(() => {
    if (!anchor) return;
    window.addEventListener('scroll', hide, true); window.addEventListener('resize', hide);
    return () => { window.removeEventListener('scroll', hide, true); window.removeEventListener('resize', hide); };
  }, [!!anchor]);
  useEffect(() => () => clear(), []);
  return <><NavItem {...props} aria-label={label} aria-describedby={anchor ? id : undefined}
    onMouseEnter={event => show(event.currentTarget)} onMouseLeave={leave} onFocus={event => show(event.currentTarget)} onBlur={hide}
    onKeyDown={event => { if (event.key === 'Escape') { hide(); event.stopPropagation(); } props.onKeyDown?.(event); }}
    onClick={event => { hide(); props.onClick?.(event); }}>
    {icon}<span className="nav-label" aria-hidden="true">{label}</span>
  </NavItem>{anchor && collapsed && createPortal(<span id={id} role="tooltip" className="nav-tooltip" style={anchor}
    onMouseEnter={clear} onMouseLeave={leave}>{label}</span>, document.body)}</>;
}
