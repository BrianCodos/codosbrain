import {InputControl} from './form-controls.tsx';
import { useId, useState, type ReactNode } from 'react';
import { Brain, Search } from 'lucide-react';
import { contextual, sections, sectionLabel, type Section } from './navigation.tsx';
import { Button } from './ui.tsx';
import { LogoutButton } from './access.tsx';

type Navigate = (section: Section, page: string) => void;
const destinations = sections.flatMap(section => contextual[section].map(page => ({ section, page })));
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function NavigationSearch({ onNavigate }: { onNavigate: Navigate }) {
  const [query, setQuery] = useState('');
  const id = useId();
  const matches = query.trim() ? destinations.filter(row => normalize(`${sectionLabel(row.section)} ${row.page}`).includes(normalize(query.trim()))).slice(0, 8) : [];
  const open = (row: typeof destinations[number]) => { onNavigate(row.section, row.page); setQuery(''); };
  return <form role="search" className="shell-search" onSubmit={event => { event.preventDefault(); if (matches[0]) open(matches[0]); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setQuery(''); }}
    onKeyDown={event => { if (event.key === 'Escape') { setQuery(''); event.currentTarget.querySelector('input')?.focus(); } }}>
    <Search aria-hidden="true" /><InputControl type="search" aria-label="Buscar sección" placeholder="Buscar sección…" value={query}
      aria-controls={query ? id : undefined} autoComplete="off" onChange={event => setQuery(event.target.value)} />
    {query && <div className="shell-search-results" id={id} aria-label="Resultados de navegación">
      {!matches.length && <p role="status">No hay secciones con ese nombre.</p>}
      {matches.map(row => <Button type="button" variant="ghost" key={`${row.section}/${row.page}`} onClick={() => open(row)}>{row.page}<small>{sectionLabel(row.section)}</small></Button>)}
    </div>}
  </form>;
}
export function AppHeader({ children, onNavigate }: { children: ReactNode; onNavigate: Navigate }) {
  return <header className="app-header">
    <a href="#contenido" className="brand" onClick={() => onNavigate('Mi espacio', 'Resumen')}><Brain aria-hidden="true" /><span>CodosBrain</span></a>
    <NavigationSearch onNavigate={onNavigate} />
    <div className="shell-location">{children}</div>
    <LogoutButton/>
  </header>;
}
