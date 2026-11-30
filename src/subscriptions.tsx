import { SubscriptionImport } from './subscription-import.tsx';
import type { SubscriptionDraft } from '../server/subscription-import.ts';
import { cardLabel } from './cards.tsx';
import { useRef, useState } from 'react';
import { FileUp, Archive, ArchiveRestore, Pencil, Plus, RefreshCw } from 'lucide-react';
import type { FinanceRecord } from '../server/finance.ts';
import { Table } from './data-table.tsx';
import { PageToolbar, ToolbarAction } from './page-toolbar.tsx';
import { Badge, Button, Surface } from './ui.tsx';
import { bogotaDay } from './reminder-dates.ts';

const cycles: Record<string, string> = { weekly: 'Semanal', monthly: 'Mensual', quarterly: 'Trimestral', yearly: 'Anual' };
const decimal = (minor: string) => `${BigInt(minor) / 100n}.${(BigInt(minor) % 100n).toString().padStart(2, '0')}`;
const price = (row: FinanceRecord) => `${new Intl.NumberFormat('es-CO').format(BigInt(row.amountMinor) / 100n)},${(BigInt(row.amountMinor) % 100n).toString().padStart(2, '0')} ${row.currency}`;

export function Subscriptions({ rows, cards = [], page, save, refresh, onBusy }: {
  rows: FinanceRecord[]; cards?: FinanceRecord[]; page: string;
  save: (operation: string, body: Record<string, unknown>) => Promise<unknown>;
  refresh: () => Promise<void>; onBusy?: (value: boolean) => void;
}) {
  const [importSource,setImportSource]=useState<{sourceFile:string;sourceHash:string}|null>(null);
  const [importing,setImporting]=useState(false);
  const [draft,setDraft]=useState<SubscriptionDraft|null>(null);
  const [editor, setEditor] = useState<FinanceRecord | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const today = bogotaDay();
  const visible = rows.filter(row => page === 'Archivadas' ? row.archived : !row.archived);
  async function run(work: () => Promise<unknown>, message: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); onBusy?.(true); setError(''); setNotice('');
    try { await work(); setNotice(message); }
    catch (error) { setError(error instanceof Error ? error.message : 'No se pudo guardar.'); }
    finally { lock.current = false; setBusy(false); onBusy?.(false); }
  }
  const current = editor && editor !== 'new' ? editor : null;
  return <section className="subscriptions" aria-label="Suscripciones">
    <PageToolbar label="Suscripciones" context={`${visible.length} ${page.toLocaleLowerCase('es')}`}>
      <Button icon={<Plus size={16} />} disabled={busy} onClick={() => { setDraft(null);setImportSource(null); setEditor('new'); setError(''); setNotice(''); }}>Nueva suscripción</Button>
      <Button variant="secondary" icon={<FileUp/>} disabled={busy} onClick={()=>setImporting(value=>!value)}>{importing?'Cerrar importación':'Importar archivo'}</Button>
      <ToolbarAction label="Actualizar suscripciones" icon={<RefreshCw />} disabled={busy} onClick={() => void run(refresh, 'Suscripciones actualizadas.')} />
    </PageToolbar>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    {importing && <SubscriptionImport onBusy={value=>{setBusy(value);onBusy?.(value);}} onChoose={(value,source)=>{setImportSource(source?{sourceFile:source.sourceFile,sourceHash:source.sourceHash}:null);setDraft(value);setEditor('new');setNotice('');}}/>}
    {editor && <Surface className="subscription-editor">
      <form key={current?.id ?? JSON.stringify(draft) ?? 'new'} aria-label={current ? 'Editar suscripción' : 'Nueva suscripción'} onSubmit={event => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => { await save('subscriptions', { ...body, ...(!current&&importSource?importSource:{}), ...(current ? { id: current.id, version: current.version } : {}) }); setEditor(null); }, 'Suscripción guardada.');
      }}>
        <h2>{current ? 'Editar suscripción' : 'Nueva suscripción'}</h2>
        <fieldset disabled={busy} className="subscription-fields">
          <label>Servicio<input name="name" defaultValue={current?.name ?? draft?.name ?? ''} required maxLength={100} autoFocus /></label>
          <label>Precio por cobro<input name="amount" defaultValue={current ? decimal(current.amountMinor) : draft?.amount ?? ''} required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="0,00" /></label>
          <label>Moneda<select required name="currency" defaultValue={current?.currency ?? draft?.currency ?? 'COP'}><option value="">Seleccionar</option><option>COP</option><option>USD</option></select></label>
          <label>Frecuencia<select required name="cycle" defaultValue={current?.cycle ?? draft?.cycle ?? 'monthly'}><option value="">Seleccionar</option>{Object.entries(cycles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Próxima renovación<input name="renewal" type="date" defaultValue={current?.renewal ?? draft?.renewal ?? ''} required /></label>
          <label>Tarjeta de pago<select name="cardId" defaultValue={current?.cardId ?? ''}><option value="">Sin tarjeta asignada</option>{cards.map(card=><option key={card.id} value={card.id}>{cardLabel(card)}</option>)}</select></label>
          <label>Notas<input name="notes" defaultValue={current?.notes ?? draft?.notes ?? ''} maxLength={1000} placeholder="Plan, cuenta o detalles opcionales" /></label>
        </fieldset>
        <div className="subscription-actions"><Button type="submit" busy={busy}>Guardar suscripción</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setEditor(null)}>Cancelar</Button></div>
      </form>
    </Surface>}
    <Table label="Suscripciones" data={visible} rowKey={row => row.id} emptyMessage={page === 'Archivadas' ? 'No hay suscripciones archivadas.' : 'Aún no has registrado suscripciones.'} columns={[
      { key: 'name', header: 'Servicio', value: row => row.name, filter: 'text', render: row => <><strong>{row.name}</strong>{row.notes && <small className="subscription-notes">{row.notes}</small>}</> },
      { key: 'amount', header: 'Precio por cobro', value: row => decimal(row.amountMinor), filter: 'number', align: 'right', render: price },
      { key: 'currency', header: 'Moneda', value: row => row.currency, filter: 'text', render: row => row.currency },
      { key:'card', header:'Tarjeta de pago', render:row=>{const card=cards.find(c=>c.id===row.cardId);return card?cardLabel(card):'—';} },
      { key: 'cycle', header: 'Frecuencia', value: row => cycles[row.cycle], filter: 'text', render: row => cycles[row.cycle] },
      { key: 'renewal', header: 'Renovación', value: row => row.renewal, filter: 'date', render: row => <>{row.renewal}{!row.archived && row.renewal <= today && <small><Badge tone="warning">{row.renewal === today ? 'Hoy' : 'Revisar fecha'}</Badge></small>}</> },
      { key: 'actions', header: 'Acciones', render: row => <div className="subscription-actions">
        {!row.archived && <Button variant="ghost" iconOnly icon={<Pencil size={16} />} aria-label={`Editar ${row.name}`} title="Editar" disabled={busy} onClick={() => { setEditor(row); setError(''); setNotice(''); }} />}
        <Button variant="ghost" iconOnly icon={row.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />} aria-label={`${row.archived ? 'Restaurar' : 'Archivar'} ${row.name}`} title={row.archived ? 'Restaurar registro' : 'Archivar registro'} disabled={busy} onClick={() => void run(async () => { await save('subscription-archive', { id: row.id, version: row.version, archived: !row.archived }); if (current?.id === row.id) setEditor(null); }, row.archived ? 'Suscripción restaurada.' : 'Registro archivado. El servicio no se ha cancelado.')} />
      </div> },
    ]} />
  </section>;
}
