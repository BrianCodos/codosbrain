import {InputControl, SelectControl} from './form-controls.tsx';
import { useState } from 'react';
import { CreditCard, Plus, Pencil } from 'lucide-react';
import type { FinanceRecord } from '../server/finance.ts';
import { Button, Surface, Badge } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import { Table } from './data-table.tsx';
import {BankCard} from './bank-card.tsx';
import {cardExample} from './card-example.ts';
export const cardLabel=(card:FinanceRecord)=>`${card.name} · ${card.bank} · •••• ${card.last4}`;
export function Cards({rows,accounts,save,onBusy}:{rows:FinanceRecord[];accounts:FinanceRecord[];save:(body:Record<string,unknown>)=>Promise<unknown>;onBusy?:(value:boolean)=>void}) {
 const [editing,setEditing]=useState<FinanceRecord|null|undefined>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState('');
 const visibleRows=rows.length?rows:[cardExample], active=visibleRows.find(r=>r.id===selected)??visibleRows[0];
 return <section aria-label="Mis tarjetas"><PageToolbar label="Mis tarjetas" context={`${visibleRows.length} ${visibleRows.length===1?'tarjeta':'tarjetas'}`}>
  {editing===undefined?<Button key="new" type="button" icon={<Plus/>} onClick={()=>{setEditing(null);setNotice('');}}>Nueva tarjeta</Button>:<><Button key="save" type="submit" form="card-form" disabled={busy}>Guardar tarjeta</Button><Button variant="ghost" disabled={busy} onClick={()=>setEditing(undefined)}>Cancelar</Button></>}
 </PageToolbar>{error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
 {editing!==undefined&&<Surface><form id="card-form" aria-label="Configurar tarjeta" key={editing?.id??'new'} onSubmit={async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);onBusy?.(true);setError('');try{await save({...body,...(editing?{id:editing.id,version:editing.version}:{})});setEditing(undefined);setNotice('Tarjeta guardada.');}catch(e){setError(e instanceof Error?e.message:'No se pudo guardar.');}finally{setBusy(false);onBusy?.(false);}}}>
  <fieldset disabled={busy} className="subscription-fields">
   <label>Nombre o alias<InputControl name="name" required maxLength={100} defaultValue={editing?.name??''}/></label><label>Banco<InputControl name="bank" required maxLength={100} defaultValue={editing?.bank??''}/></label>
   <label>Tipo<SelectControl name="type" defaultValue={editing?.type??'credit'}><option value="credit">Crédito</option><option value="debit">Débito</option></SelectControl></label>
   <label>Red<SelectControl name="network" defaultValue={editing?.network??'visa'}><option value="visa">Visa</option><option value="mastercard">Mastercard</option><option value="amex">American Express</option><option value="other">Otra</option></SelectControl></label>
   <label>Últimos cuatro dígitos<InputControl name="last4" required pattern="[0-9]{4}" maxLength={4} inputMode="numeric" autoComplete="off" defaultValue={editing?.last4??''}/></label>
   <label>Cuenta asociada<SelectControl name="accountId" defaultValue={editing?.accountId??''}><option value="">Sin cuenta asociada</option>{accounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</SelectControl></label>
   <label>Día de corte<InputControl name="closingDay" type="number" min={1} max={31} defaultValue={editing?.closingDay??''}/></label><label>Día de pago<InputControl name="paymentDay" type="number" min={1} max={31} defaultValue={editing?.paymentDay??''}/></label>
  </fieldset>
 </form></Surface>}
 <Surface className="card-showcase"><BankCard card={active}/><div className="card-showcase-details"><Badge>{active.type==='credit'?'Crédito':'Débito'}</Badge><h2>{active.name}</h2><p>{active.bank} · {active.network.toUpperCase()} · •••• {active.last4}</p><dl><div><dt>Corte</dt><dd>{active.closingDay?`Día ${active.closingDay}`:'—'}</dd></div><div><dt>Fecha de pago</dt><dd>{active.paymentDay?`Día ${active.paymentDay}`:'—'}</dd></div><div><dt>Cuenta asociada</dt><dd>{accounts.find(a=>a.id===active.accountId)?.name??'Sin cuenta asociada'}</dd></div></dl></div></Surface>
 <Table label="Mis tarjetas" data={visibleRows} rowKey={r=>r.id} emptyMessage="Añade una tarjeta para vincular tus suscripciones." columns={[
  {key:'name',header:'Tarjeta',filter:'text',value:r=>cardLabel(r),render:r=><Button variant="ghost" className="card-select" aria-pressed={active.id===r.id} onClick={()=>setSelected(r.id)}><span className="financial-identity"><CreditCard aria-hidden="true"/><span><strong>{r.name}</strong><small>{r.bank} · {r.network.toUpperCase()} · •••• {r.last4}</small></span></span></Button>},
  {key:'type',header:'Tipo',render:r=><Badge>{r.type==='credit'?'Crédito':'Débito'}</Badge>},
  {key:'account',header:'Cuenta',render:r=>accounts.find(a=>a.id===r.accountId)?.name??'—'},
  {key:'closing',header:'Corte',render:r=>r.closingDay?`Día ${r.closingDay}`:'—'},{key:'payment',header:'Pago',render:r=>r.paymentDay?`Día ${r.paymentDay}`:'—'},
  {key:'actions',header:'Acciones',render:r=>r===cardExample?null:<Button variant="ghost" icon={<Pencil/>} onClick={()=>{setEditing(r);setNotice('');}}>Editar</Button>},
 ]}/></section>;
}
