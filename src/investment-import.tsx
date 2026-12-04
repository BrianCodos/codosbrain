import {InputControl} from './form-controls.tsx';
import {useState} from 'react';
import {Button,Surface} from './ui.tsx';
import {pendingKey,request} from './api.ts';
type Snapshot={sourceKey:string;date:string;reportedTotalMinor:string;positions:{symbol:string;name:string;quantity:string;totalValueMinor:string;displayedPnlMinor:string;displayedPnlPercent:string}[]};
export function InvestmentImport({onDone,onCancel}:{onDone:()=>void;onCancel:()=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function read(file?:File){
  setSnapshot(undefined);setError('');if(!file)return;
  try{
   if(file.size>24000)throw new Error('El archivo supera 24 KB.');
   const raw=JSON.parse(await file.text());
   if(typeof raw.sourceKey!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(raw.date)||!/^\d+$/.test(raw.reportedTotalMinor)||!Array.isArray(raw.positions)||!raw.positions.length||raw.positions.length>50)throw new Error('Archivo de posiciones inválido.');
   const seen=new Set<string>();
   const positions=raw.positions.map((p:Snapshot['positions'][number])=>{
    if(!p||! /^[A-Z][A-Z0-9.-]{0,9}$/.test(p.symbol)||seen.has(p.symbol)||typeof p.name!=='string'||! /^(0|[1-9]\d{0,9})(\.\d{1,8})?$/.test(p.quantity)||Number(p.quantity)<=0||!/^\d+$/.test(p.totalValueMinor)||! /^-?\d+$/.test(p.displayedPnlMinor)||! /^-?\d+(\.\d+)?$/.test(p.displayedPnlPercent))throw new Error('Hay posiciones incompletas o duplicadas.');
    seen.add(p.symbol);return {symbol:p.symbol,name:p.name,quantity:p.quantity,totalValueMinor:p.totalValueMinor,displayedPnlMinor:p.displayedPnlMinor,displayedPnlPercent:p.displayedPnlPercent};
   });
   setSnapshot({sourceKey:raw.sourceKey,date:raw.date,reportedTotalMinor:raw.reportedTotalMinor,positions});
  }catch(e){setError((e as Error).message);}
 }
 async function save(){if(!snapshot)return;setBusy(true);setError('');try{const pending=pendingKey('investment-snapshot',snapshot);await request('/finance/investment-snapshot',{...snapshot,idempotencyKey:pending.key});pending.complete();onDone();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <Surface as="section" aria-label="Importar posiciones"><h2>Importar posiciones</h2><p>Selecciona un archivo JSON de posiciones de CodosBrain y revisa las cantidades antes de incorporarlo.</p>
  <label>Archivo de posiciones<InputControl type="file" accept=".json,application/json" disabled={busy} onChange={e=>void read(e.target.files?.[0])}/></label>
  {snapshot&&<><p>Referencia: {snapshot.date} · USD</p><ul>{snapshot.positions.map(p=><li key={p.symbol}><strong>{p.symbol}</strong> · {p.quantity} unidades</li>)}</ul><Button busy={busy} onClick={()=>void save()}>Importar {snapshot.positions.length} posiciones</Button></>}
  <Button variant="secondary" disabled={busy} onClick={onCancel}>Cancelar importación</Button>{error&&<p role="alert">{error}</p>}
 </Surface>;
}
