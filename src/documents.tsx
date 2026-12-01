import {useEffect,useState} from 'react';
import type {DocumentRecord} from '../server/documents.ts';
import {request} from './api.ts';
import {Button} from './ui.tsx';
import {Table} from './data-table.tsx';
import {PageToolbar} from './page-toolbar.tsx';
export function Documents({revision,onChat}:{revision:number;onChat:(doc:DocumentRecord)=>void}){
 const [rows,setRows]=useState<DocumentRecord[]>([]),[query,setQuery]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let cancelled=false;request<DocumentRecord[]>('/documents').then(r=>{if(!cancelled)setRows(r);}).catch(e=>{if(!cancelled)setError(e.message);});return()=>{cancelled=true;};},[revision]);
 return <section aria-label="Biblioteca de documentos"><PageToolbar label="Documentos" filters={<input type="search" aria-label="Buscar documentos" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar documentos…"/>}/>
  {error&&<p role="alert" className="error">{error}</p>}
  <Table label="Documentos guardados" data={rows.filter(r=>(r.title+' '+r.name+' '+r.text).toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')))} rowKey={r=>r.id} emptyMessage="Adjunta un archivo en el chat y pide guardarlo aquí." columns={[
   {key:'title',header:'Documento',render:r=><span><strong>{r.title}</strong><small className="document-filename">{r.name} · {Math.ceil(r.size/1024)} KB</small></span>},
   {key:'text',header:'Información',render:r=><details><summary>Ver información</summary><p className="document-summary">{r.text}</p></details>},
   {key:'date',header:'Fecha',render:r=>new Date(r.createdAt).toLocaleDateString('es-CO')},
   {key:'document-actions',header:'Acciones',render:r=><div className="document-actions"><a href={'/api/documents/'+r.id+'/file'} download>Descargar</a><Button type="button" variant="ghost" size="sm" onClick={()=>onChat(r)}>Consultar en chat</Button></div>},
  ]}/>
 </section>;
}
export async function readChatFile(file:File){
 if(!file.size||file.size>6*1024*1024)throw new Error('Cada archivo debe tener contenido y pesar hasta 6 MB.');
 const extension=file.name.split('.').at(-1)?.toLowerCase()??'';
 const mimeType=({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',txt:'text/plain',md:'text/markdown',csv:'text/csv'} as Record<string,string>)[extension];
 if(!mimeType)throw new Error('Puedes adjuntar PDF, PNG, JPG, WebP, TXT, Markdown o CSV.');
 const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('No pude leer '+file.name));reader.readAsDataURL(file);});
 return {name:file.name,mimeType,data,idempotencyKey:crypto.randomUUID()};
}
