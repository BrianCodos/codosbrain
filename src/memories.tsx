import {InputControl, SelectControl, TextareaControl} from './form-controls.tsx';
import {PageToolbar} from './page-toolbar.tsx';
import { Button, CardGrid, Surface, WorkspaceSplit, EmptyState, Badge } from './ui.tsx';
import { useState } from 'react';
import type { Memory } from '../server/store.ts';
import type { MemoryEdit } from './memory-edit.ts';

export function Memories({ memories, editing, setEditing, submit, busy, page }: {
  memories: Memory[]; editing: MemoryEdit | null; setEditing: (value: Memory | null) => void;
  submit: (event: React.FormEvent<HTMLFormElement>) => void; busy: boolean; page: string;
}) {
  const [, redraw] = useState(0);
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const visible = memories.filter(memory => (page !== 'Procedencia' || !source || memory.source === source) && `${memory.text} ${memory.source}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const current = visible.find(memory => memory.id === selected) ?? visible[0];
  const date = (value: string) => new Date(value).toLocaleString('es-CO', { timeZone:'America/Bogota' });
  return <div>
    <section hidden={page !== 'Crear'} className="panel ui-form-panel">
      <h2>{editing ? 'Corregir memoria' : 'Crear memoria'}</h2>
      <form key={editing?.base.id ?? 'new'} onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>Texto de la memoria<TextareaControl name="text" required maxLength={4000} rows={5}
            {...(editing ? { value: editing.draft.text, onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => {
              editing.draft.text = event.target.value; redraw(value => value + 1);
            } } : { defaultValue: '' })} /></label>
          <label>Procedencia<InputControl name="source" required maxLength={200}
            {...(editing ? { value: editing.draft.source, onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              editing.draft.source = event.target.value; redraw(value => value + 1);
            } } : { defaultValue: 'Formulario explícito del usuario' })} /></label>
          <Button disabled={editing?.needsReview}>Guardar memoria</Button>
          {editing?.needsReview && <div role="alert" className="error">
            <p>Conflicto o guardado sin confirmar. Tu borrador se conserva. Actualiza los datos y revisa la versión guardada.</p>
            {editing.latest && <>
              <p>Versión guardada {editing.latest.version}: {editing.latest.text}</p>
              <p>Procedencia guardada: {editing.latest.source}</p>
              <Button type="button" onClick={() => { editing.reconcile(); redraw(value => value + 1); }}>
                He revisado: conservar mi borrador para corregir esta versión
              </Button>
            </>}
          </div>}
          {editing && <Button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar edición</Button>}
        </fieldset>
      </form>
    </section>
    <section hidden={page === 'Crear'}>
      <h2>{page === 'Procedencia' ? 'Memorias por procedencia' : 'Todas las memorias'}</h2>
      <PageToolbar label="Memorias" filters={<div className="memory-tools"><label>Buscar en tu memoria<InputControl type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      {page === 'Procedencia' && <label>Filtrar procedencia<SelectControl value={source} onChange={event => setSource(event.target.value)}>
        <option value="">Todas las procedencias</option>
        {[...new Set(memories.map(memory => memory.source))].map(value => <option key={value}>{value}</option>)}
      </SelectControl></label>}</div>}/>
      {!visible.length ? <EmptyState title={memories.length ? 'Sin coincidencias' : 'Aún no hay memorias'}>Tú eliges qué conservar.</EmptyState> : <WorkspaceSplit label="Detalle de memoria" detail={<Surface>
        <h2>Memoria seleccionada</h2><p>{current.text}</p>
        <dl><dt>Procedencia</dt><dd>{current.source}</dd><dt>Creada</dt><dd>{date(current.createdAt)}</dd><dt>Actualizada</dt><dd>{date(current.updatedAt)} · Versión {current.version}</dd></dl>
        <Button variant="secondary" disabled={busy || !!editing} onClick={() => setEditing(current)}>Editar memoria</Button>
      </Surface>}><CardGrid className="memory-grid">{visible.map(memory =>
        <Surface as="article" className="memory" key={memory.id}>
          <p>{memory.text}</p><Badge>{memory.source}</Badge><small>{date(memory.updatedAt)} · Versión {memory.version}</small>
          <Button variant="ghost" aria-pressed={current.id === memory.id} aria-label={`Ver memoria: ${memory.text}`} onClick={() => setSelected(memory.id)}>Ver detalle</Button>
        </Surface>)}</CardGrid></WorkspaceSplit>}
    </section>
  </div>;
}
