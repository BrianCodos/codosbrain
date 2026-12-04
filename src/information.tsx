import {InputControl, SelectControl, TextareaControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { useEffect, useState } from 'react';
import { request } from './api.ts';
import type { InformationRow } from '../server/information.ts';
import { Badge, Button, Disclosure, EmptyState, Surface, WorkspaceSplit } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import type { Section } from './navigation.tsx';

const kinds: Record<string, string> = { bill: 'Finanzas', event: 'Agenda', task: 'Tareas', subscription: 'Suscripciones', order: 'Pedidos y reservas', memory: 'Memoria', other: 'Otra información' };
const states = { queued: 'En cola', saved: 'Incorporado', review: 'Por revisar', ignored: 'Omitido' };
export function Information({ api = request, onOpen }: { api?: typeof request; onOpen: (section: Section, page: string) => void }) {
  const [rows, setRows] = useState<InformationRow[] | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [filter, setFilter] = useState(''), [kind, setKind] = useState(''), [search, setSearch] = useState('');
  const [reviewing, setReviewing] = useState<InformationRow | null>(null), [note, setNote] = useState('');
  const [selected, setSelected] = useState('');
  async function refresh() { setRows((await api<{ rows: InformationRow[] }>('/information')).rows); }
  useEffect(() => { let current = true; const load = () => api<{ rows: InformationRow[] }>('/information').then(data => { if (current) setRows(data.rows); }).catch(e => { if (current) setError(e.message); }); void load(); const timer = setInterval(() => { void load(); }, 15000); return () => { current = false; clearInterval(timer); }; }, [api]);
  async function change(row: InformationRow, action: string) { setBusy(true); setError(''); try { await api(`/information/${row.key}/${action}`, {}); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); } }
  const visible = (rows ?? []).filter(row => (!filter || row.status === filter) && (!kind || row.items.some(i => i.kind === kind)) && `${row.mail.subject} ${row.mail.from} ${row.items.map(i => i.summary).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const current = visible.find(row => row.key === selected) ?? visible[0];
  return <div className="information-workspace">
    <PageToolbar label="Información" filters={<div className="information-filters"><label>Buscar información<InputControl value={search} onChange={e => setSearch(e.target.value)} type="search" /></label><label>Estado<SelectControl value={filter} onChange={e => setFilter(e.target.value)}><option value="">Todos</option>{Object.entries(states).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</SelectControl></label><label>Destino<SelectControl value={kind} onChange={e => setKind(e.target.value)}><option value="">Todos</option>{Object.entries(kinds).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</SelectControl></label></div>}><Button variant="secondary" onClick={() => onOpen('Configuración', 'Apps conectadas')}>Apps conectadas</Button></PageToolbar>
    {error && <p role="alert" className="error">{error}</p>}
    {reviewing && <Surface><form aria-label="Guardar nota revisada" className="connector-form" onSubmit={event => { event.preventDefault(); setBusy(true); setError(''); void api(`/information/${reviewing.key}/remember`, { text: note, version: reviewing.updatedAt }).then(async () => { await refresh(); setReviewing(null); }).catch(e => setError(e.message)).finally(() => setBusy(false)); }}><h2>Revisar información</h2><p>{reviewing.mail.subject}</p><label>Nota para memoria<TextareaControl required maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy} /></label><p>Se guardará una nota con el correo de origen. Puedes corregirla después en Memoria.</p><div className="quick-actions"><Button disabled={busy}>Guardar nota revisada</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setReviewing(null)}>Cancelar</Button></div></form></Surface>}

    {!rows ? error?<EmptyState title="Información no disponible"><Button variant="secondary" onClick={()=>void refresh().then(()=>setError('')).catch(e=>setError(e.message))}>Reintentar</Button></EmptyState>:<LoadingState label="Cargando información…"/> : !visible.length ? <EmptyState title={rows.length ? 'Sin coincidencias' : 'Tu información aparecerá aquí'}><p>Conecta Gmail y activa el análisis para organizar los mensajes nuevos con su procedencia.</p></EmptyState> : <WorkspaceSplit label="Detalle de información" detail={[current].map(row => <Surface as="article" key={row.key}>
      <div className="information-heading"><h2>{row.mail.subject || 'Correo sin asunto'}</h2><Badge tone={row.status === 'saved' ? 'success' : row.status === 'review' ? 'warning' : 'neutral'}>{states[row.status]}</Badge></div>
      <p className="muted">{row.mail.from} · {new Date(row.mail.receivedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</p>
      <p>{row.reason || 'Esperando análisis.'}</p>
      {row.items.map((item, index) => <section className="information-item" key={index}><Badge>{kinds[item.kind]}</Badge><h3>{item.title}</h3><p>{item.summary}</p><p>{item.date}{item.amount ? ` · ${item.currency} ${item.amount}` : ''}</p><Disclosure label="Evidencia del correo"><blockquote>{item.evidence}</blockquote></Disclosure></section>)}
      {row.links.length > 0 && <div className="quick-actions">{[...new Set(row.links.map(link => link.section))].map(section => <Button key={section} variant="secondary" onClick={() => onOpen(section === 'Memoria' ? 'Configuración' : 'Calendario', section === 'Memoria' ? 'Memoria' : 'Agenda')}>{section === 'Memoria' ? 'Abrir memoria' : 'Abrir agenda'}</Button>)}</div>}
      <Disclosure label="Ver correo de origen"><p>{row.mail.account} · ID {row.mail.id}</p><pre className="mail-plaintext">{row.mail.text}</pre>{row.mail.attachments && <p>Contiene adjuntos pendientes de análisis.</p>}{row.mail.truncated && <p>Texto recortado al límite de esta versión.</p>}</Disclosure>
      {row.status === 'review' && <div className="quick-actions"><Button disabled={busy} onClick={() => { setReviewing(row); setNote(row.items.map(i => i.summary).join('\n').slice(0, 2000)); }}>Revisar y guardar nota</Button><Button variant="secondary" disabled={busy} onClick={() => void change(row, 'retry')}>Reintentar análisis</Button><Button variant="ghost" disabled={busy} onClick={() => void change(row, 'dismiss')}>Omitir este correo</Button></div>}
    </Surface>)}><div className="record-list" aria-label="Correos analizados">{visible.map(row => <Button key={row.key} variant="ghost" className="record-select" aria-label={`Seleccionar ${row.mail.subject || 'Correo sin asunto'}`} aria-pressed={row.key === current.key} onClick={() => setSelected(row.key)}>
      <span className="information-heading"><span>{row.mail.subject || 'Correo sin asunto'}</span><Badge tone={row.status === 'saved' ? 'success' : row.status === 'review' ? 'warning' : 'neutral'}>{states[row.status]}</Badge></span>
      <small>{row.mail.from} · {new Date(row.mail.receivedAt).toLocaleDateString('es-CO', { timeZone:'America/Bogota' })}</small>
      <small>{row.reason || 'Esperando análisis.'}</small>
    </Button>)}</div></WorkspaceSplit>}
  </div>;
}
