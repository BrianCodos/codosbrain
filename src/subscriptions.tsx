import {InputControl, SelectControl} from './form-controls.tsx';
import { SubscriptionImport } from './subscription-import.tsx';
import type { SubscriptionDraft } from '../server/subscription-import.ts';
import { cardLabel } from './cards.tsx';
import { useRef, useState } from 'react';
import { FileUp, Archive, ArchiveRestore, Pencil, Plus, RefreshCw, Check, CalendarDays } from 'lucide-react';
import {billingCycles} from '../shared/billing.ts';
import type { FinanceRecord } from '../server/finance.ts';
import { Table } from './data-table.tsx';
import { PageToolbar, ToolbarAction } from './page-toolbar.tsx';
import { Badge, Button, Surface } from './ui.tsx';
import { bogotaDay } from './reminder-dates.ts';

const cycles=billingCycles;
const decimal = (minor: string) => `${BigInt(minor) / 100n}.${(BigInt(minor) % 100n).toString().padStart(2, '0')}`;
const price = (row: FinanceRecord) => `${new Intl.NumberFormat('es-CO').format(BigInt(row.amountMinor) / 100n)},${(BigInt(row.amountMinor) % 100n).toString().padStart(2, '0')} ${row.currency}`;

export function Subscriptions({ rows, cards = [], page, save, refresh, onBusy, onCalendar }: {
  rows: FinanceRecord[]; cards?: FinanceRecord[]; page: string;
  save: (operation: string, body: Record<string, unknown>) => Promise<unknown>;
  onCalendar?:()=>void; refresh: () => Promise<void>; onBusy?: (value: boolean) => void;
}) {
  const [importSource,setImportSource]=useState<{sourceFile:string;sourceHash:string}|null>(null);
  const [importing,setImporting]=useState(false);
  const [draft,setDraft]=useState<SubscriptionDraft|null>(null);
  const [editor, setEditor] = useState<FinanceRecord | 'new' | null>(null);
  const [newType,setNewType]=useState<'bill'|'subscription'>('subscription');
  const [paying,setPaying]=useState<FinanceRecord|null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const today = bogotaDay();
  const visible = rows.filter(row => page === 'Archivadas' ? row.archived : !row.archived && (page==='Facturas'?row.recordType==='bill':page==='Suscripciones'?row.recordType!=='bill':true));
  async function run(work: () => Promise<unknown>, message: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); onBusy?.(true); setError(''); setNotice('');
    try { await work(); setNotice(message); }
    catch (error) { setError(error instanceof Error ? error.message : 'No se pudo guardar.'); }
    finally { lock.current = false; setBusy(false); onBusy?.(false); }
  }
  const current = editor && editor !== 'new' ? editor : null;
  const recordLabel=(current?.recordType??newType)==='bill'?'factura':'suscripción';
  return <section className="subscriptions" aria-label="Suscripciones y facturas">
    <PageToolbar label="Suscripciones y facturas" context={`${visible.length} registros`}>
      <Button icon={<Plus size={16} />} disabled={busy} onClick={() => { setNewType('subscription');setDraft(null);setImportSource(null); setEditor('new'); setError(''); setNotice(''); }}>Nueva suscripción</Button>
      <Button variant="secondary" icon={<Plus/>} disabled={busy} onClick={()=>{setNewType('bill');setDraft(null);setImportSource(null);setEditor('new');setError('');}}>Nueva factura</Button>
      {onCalendar&&<Button variant="ghost" icon={<CalendarDays/>} onClick={onCalendar}>Ver calendario</Button>}
      <Button variant="secondary" icon={<FileUp/>} disabled={busy} onClick={()=>setImporting(value=>!value)}>{importing?'Cerrar importación':'Importar archivo'}</Button>
      <ToolbarAction label="Actualizar suscripciones" icon={<RefreshCw />} disabled={busy} onClick={() => void run(refresh, 'Suscripciones actualizadas.')} />
    </PageToolbar>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    {importing && <SubscriptionImport onBusy={value=>{setBusy(value);onBusy?.(value);}} onChoose={(value,source)=>{setNewType('subscription');setImportSource(source?{sourceFile:source.sourceFile,sourceHash:source.sourceHash}:null);setDraft(value);setEditor('new');setNotice('');}}/>}
    {paying&&<Surface aria-label="Confirmar pago registrado"><h2>Registrar pago de {paying.name}</h2><p>{price(paying)} · Vencimiento {paying.renewal}</p><p>{paying.cycle==='once'?'La factura quedará pagada.':'Se avanzará al siguiente vencimiento.'} Este registro no mueve dinero ni crea un gasto.</p><Button busy={busy} onClick={()=>void run(async()=>{await save('subscription-paid',{id:paying.id,version:paying.version});setPaying(null);},'Pago registrado. Calendario actualizado.')}>Confirmar pago registrado</Button><Button variant="ghost" disabled={busy} onClick={()=>setPaying(null)}>Cancelar</Button></Surface>}
    {editor && <Surface className="subscription-editor">
      <form key={current?.id ?? newType+JSON.stringify(draft)} aria-label={(current ? 'Editar ' : 'Nueva ')+recordLabel} onSubmit={event => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => { await save('subscriptions', { ...body, ...(!current&&importSource?importSource:{}), ...(current ? { id: current.id, version: current.version } : {}) }); setEditor(null); }, 'Vencimiento guardado y conectado al calendario.');
      }}>
        <h2>{(current ? 'Editar ' : 'Nueva ')+recordLabel}</h2>
        <fieldset disabled={busy} className="subscription-fields">
          <label>Tipo<SelectControl name="recordType" defaultValue={current?.recordType??newType}><option value="subscription">Suscripción</option><option value="bill">Factura de servicio</option></SelectControl></label>
          <label>Servicio<InputControl name="name" defaultValue={current?.name ?? draft?.name ?? ''} required maxLength={100} autoFocus /></label>
          <label>Precio por cobro<InputControl name="amount" defaultValue={current ? decimal(current.amountMinor) : draft?.amount ?? ''} required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="0,00" /></label>
          <label>Moneda<SelectControl required name="currency" defaultValue={current?.currency ?? draft?.currency ?? 'COP'}><option value="">Seleccionar</option><option>COP</option><option>USD</option></SelectControl></label>
          <label>Frecuencia<SelectControl required name="cycle" defaultValue={current?.cycle ?? draft?.cycle ?? (newType==='bill'?'once':'monthly')}><option value="">Seleccionar</option>{Object.entries(cycles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectControl></label>
          <label>Próximo vencimiento<InputControl name="renewal" type="date" defaultValue={current?.renewal ?? draft?.renewal ?? ''} required /></label>
          <label>Tarjeta de pago<SelectControl name="cardId" defaultValue={current?.cardId ?? ''}><option value="">Sin tarjeta asignada</option>{cards.map(card=><option key={card.id} value={card.id}>{cardLabel(card)}</option>)}</SelectControl></label>
          <label>Notas<InputControl name="notes" defaultValue={current?.notes ?? draft?.notes ?? ''} maxLength={1000} placeholder="Plan, cuenta o detalles opcionales" /></label>
        </fieldset>
        <div className="subscription-actions"><Button type="submit" busy={busy}>Guardar registro</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setEditor(null)}>Cancelar</Button></div>
      </form>
    </Surface>}
    <Table label="Suscripciones y facturas" data={visible} rowKey={row => row.id} emptyMessage={page === 'Archivadas' ? 'No hay registros archivados.' : 'Registra una factura o suscripción para ver sus vencimientos.'} columns={[
      { key: 'name', header: 'Servicio', value: row => row.name, filter: 'text', render: row => <><strong>{row.name}</strong>{row.notes && <small className="subscription-notes">{row.notes}</small>}</> },
      {key:'recordType',header:'Tipo',render:row=>row.recordType==='bill'?'Factura':'Suscripción'},
      { key: 'amount', header: 'Precio por cobro', value: row => decimal(row.amountMinor), filter: 'number', align: 'right', render: price },
      { key: 'currency', header: 'Moneda', value: row => row.currency, filter: 'text', render: row => row.currency },
      { key:'card', header:'Tarjeta de pago', render:row=>{const card=cards.find(c=>c.id===row.cardId);return card?cardLabel(card):'—';} },
      { key: 'cycle', header: 'Frecuencia', value: row => cycles[row.cycle], filter: 'text', render: row => cycles[row.cycle] },
      { key: 'renewal', header: 'Vencimiento', value: row => row.renewal, filter: 'date', render: row => <>{row.renewal}{row.settled&&<Badge tone="success">Pagada</Badge>}{!row.archived && !row.settled && row.renewal <= today && <small><Badge tone="warning">{row.renewal === today ? 'Hoy' : 'Revisar fecha'}</Badge></small>}</> },
      { key: 'actions', header: 'Acciones', render: row => <div className="subscription-actions">
        {!row.archived&&!row.settled&&<Button variant="ghost" iconOnly icon={<Check/>} aria-label={'Registrar pago de '+row.name} title="Registrar como pagado" disabled={busy} onClick={()=>setPaying(row)}/>}
        {!row.archived && <Button variant="ghost" iconOnly icon={<Pencil size={16} />} aria-label={`Editar ${row.name}`} title="Editar" disabled={busy} onClick={() => { setEditor(row); setError(''); setNotice(''); }} />}
        <Button variant="ghost" iconOnly icon={row.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />} aria-label={`${row.archived ? 'Restaurar' : 'Archivar'} ${row.name}`} title={row.archived ? 'Restaurar registro' : 'Archivar registro'} disabled={busy} onClick={() => void run(async () => { await save('subscription-archive', { id: row.id, version: row.version, archived: !row.archived }); if (current?.id === row.id) setEditor(null); }, row.archived ? 'Suscripción restaurada.' : 'Registro archivado. El servicio no se ha cancelado.')} />
      </div> },
    ]} />
  </section>;
}
