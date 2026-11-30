import { contextual, sectionLabel, type Section } from './navigation.tsx';

export function BreadcrumbNav({ section, page, detail, busy, onNavigate, onBack }: {
  section: Section; page: string; detail?: string; busy: boolean;
  onNavigate: (section: Section, page: string) => void; onBack: () => void;
}) {
  const link = (label: string, target: Section, targetPage: string) => <a
    href={`#${encodeURIComponent(target)}/${encodeURIComponent(targetPage)}`}
    aria-disabled={busy || undefined} onClick={event => { event.preventDefault(); if (!busy) onNavigate(target, targetPage); }}>{label}</a>;
  return <nav className="breadcrumb-nav" aria-label="Ruta de navegación">
    <button className="breadcrumb-back" aria-label={detail ? 'Volver a presupuestos' : 'Volver al nivel anterior'} disabled={busy || (section === 'Mi espacio' && page === 'Resumen')} onClick={onBack}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14" /></svg>
    </button>
    <ol className="breadcrumbs">
      <li>{link('Personal', 'Mi espacio', 'Resumen')}</li>
      <li>{link(sectionLabel(section), section, contextual[section][0])}</li>
      <li><h1 className="page-title" aria-current={detail ? undefined : 'page'}>{link(page, section, page)}</h1></li>
      {detail && <li aria-current="page">{detail}</li>}
    </ol>
  </nav>;
}
