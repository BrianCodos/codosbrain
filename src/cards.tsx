import { useState } from 'react';
import { CreditCard, Plus, Pencil } from 'lucide-react';
import type { FinanceRecord } from '../server/finance.ts';
import { Button, Surface, Badge } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import { Table } from './data-table.tsx';
export const cardLabel=(card:FinanceRecord)=>`${card.name} · ${card.bank} · •••• ${card.last4}`;
export function Cards({rows,accounts,save,onBusy}:{rows:FinanceRecord[];accounts:FinanceRecord[];save:(body:Record<string,unknown>)=>Promise<unknown>;onBusy?:(value:boolean)=>void}) {
 const [editing,setEditing]=useState<FinanceRecord|null|undefined>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 return <section aria-label="Mis tarjetas"><PageToolbar label="Mis tarjetas" context={`${rows.length} tarjetas`}>
  {editing===undefined?<Button key="new" type="button" icon={<Plus/>} onClick={()=>{setEditing(null);setNotice('');}}>Nueva tarjeta</Button>:<><Button key="save" type="submit" form="card-form" disabled={busy}>Guardar tarjeta</Button><Button variant="ghost" disabled={busy} onClick={()=>setEditing(undefined)}>Cancelar</Button></>}
 </PageToolbar>{error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
 {editing!==undefined&&<Surface><form id="card-form" aria-label="Configurar tarjeta" key={editing?.id??'new'} onSubmit={async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);onBusy?.(true);setError('');try{await save({...body,...(editing?{id:editing.id,version:editing.version}:{})});setEditing(undefined);setNotice('Tarjeta guardada.');}catch(e){setError(e instanceof Error?e.message:'No se pudo guardar.');}finally{setBusy(false);onBusy?.(false);}}}>
  <fieldset disabled={busy} className="subscription-fields">
   <label>Nombre o alias<input name="name" required maxLength={100} defaultValue={editing?.name??''}/></label><label>Banco<input name="bank" required maxLength={100} defaultValue={editing?.bank??''}/></label>
   <label>Tipo<select name="type" defaultValue={editing?.type??'credit'}><option value="credit">Crédito</option><option value="debit">Débito</option></select></label>
   <label>Red<select name="network" defaultValue={editing?.network??'visa'}><option value="visa">Visa</option><option value="mastercard">Mastercard</option><option value="amex">American Express</option><option value="other">Otra</option></select></label>
   <label>Últimos cuatro dígitos<input name="last4" required pattern="[0-9]{4}" maxLength={4} inputMode="numeric" autoComplete="off" defaultValue={editing?.last4??''}/></label>
   <label>Cuenta asociada<select name="accountId" defaultValue={editing?.accountId??''}><option value="">Sin cuenta asociada</option>{accounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
   <label>Día de corte<input name="closingDay" type="number" min={1} max={31} defaultValue={editing?.closingDay??''}/></label><label>Día de pago<input name="paymentDay" type="number" min={1} max={31} defaultValue={editing?.paymentDay??''}/></label>
  </fieldset>
 </form></Surface>}
 <Table label="Mis tarjetas" data={rows} rowKey={r=>r.id} emptyMessage="Añade una tarjeta para vincular tus suscripciones." columns={[
  {key:'name',header:'Tarjeta',filter:'text',value:r=>cardLabel(r),render:r=><span className="financial-identity"><CreditCard aria-hidden="true"/><span><strong>{r.name}</strong><small>{r.bank} · {r.network.toUpperCase()} · •••• {r.last4}</small></span></span>},
  {key:'type',header:'Tipo',render:r=><Badge>{r.type==='credit'?'Crédito':'Débito'}</Badge>},
  {key:'account',header:'Cuenta',render:r=>accounts.find(a=>a.id===r.accountId)?.name??'—'},
  {key:'closing',header:'Corte',render:r=>r.closingDay?`Día ${r.closingDay}`:'—'},{key:'payment',header:'Pago',render:r=>r.paymentDay?`Día ${r.paymentDay}`:'—'},
  {key:'actions',header:'Acciones',render:r=><Button variant="ghost" icon={<Pencil/>} onClick={()=>{setEditing(r);setNotice('');}}>Editar</Button>},
 ]}/></section>;
}
