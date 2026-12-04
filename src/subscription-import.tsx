import {InputControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { request } from './api.ts';
import { Button, Surface } from './ui.tsx';
import { readDebtFile } from './debt-file.ts';
import { Table } from './data-table.tsx';
import type { SubscriptionDraft } from '../server/subscription-import.ts';
type Source={text:string;sourceFile:string;sourceHash:string};
const read=readDebtFile;
const analyzeText=(text:string)=>request<{items:SubscriptionDraft[]}>('/subscriptions/analyze',{text});
export function SubscriptionImport({onChoose,onBusy,readFile=read,analyze=analyzeText}:{onChoose:(draft:SubscriptionDraft,source?:Source)=>void;onBusy?:(busy:boolean)=>void;readFile?:(file:File)=>Promise<Source>;analyze?:(text:string)=>Promise<{items:SubscriptionDraft[]}>}) {
 const [source,setSource]=useState<Source|null>(null),[rows,setRows]=useState<SubscriptionDraft[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 async function run(work:()=>Promise<void>){setBusy(true);onBusy?.(true);setError('');try{await work();}catch(e){setError((e as Error).message);}finally{setBusy(false);onBusy?.(false);}}
 return <Surface className="subscription-import"><h2>Importar suscripciones</h2><label>Archivo de suscripciones<InputControl type="file" accept=".pdf,.txt" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(!file)return;setSource(null);setRows([]);setDone(false);void run(async()=>{const value=await readFile(file);if(value.text.length>40000)throw new Error('El archivo supera 40.000 caracteres. Divide el documento antes de analizarlo.');setSource(value);});}}/></label><small>PDF con texto o TXT · hasta 10 MB</small>
 {source&&<><p><strong>{source.sourceFile}</strong></p><details><summary>Texto que se enviará a Gemini</summary><pre className="import-source-text">{source.text}</pre></details><Button icon={<FileUp/>} disabled={busy} busy={busy} onClick={()=>void run(async()=>{setDone(false);const result=await analyze(source.text);setRows(result.items);setDone(true);})}>Analizar con Gemini</Button></>}
 {busy&&!rows.length&&<LoadingState label={source?'Analizando suscripciones…':'Leyendo archivo…'}/>}
 {error&&<p role="alert" className="error">{error}</p>}{done&&!rows.length&&<p role="status">No se encontraron suscripciones en el archivo.</p>}
 {!!rows.length&&<Table label="Suscripciones extraídas" data={rows} rowKey={(_,i)=>String(i)} columns={[
 {key:'name',header:'Servicio',render:r=>r.name},{key:'amount',header:'Precio',render:r=>`${r.amount||'Por completar'} ${r.currency}`},{key:'evidence',header:'Texto de origen',render:r=>r.evidence},
 {key:'actions',header:'Revisar',render:r=><Button variant="secondary" disabled={busy} onClick={()=>onChoose(r,source??undefined)} aria-label={`Revisar ${r.name}`}>Revisar y completar</Button>},
 ]}/>}
 </Surface>;
}
