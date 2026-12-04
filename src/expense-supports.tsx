import {InputControl} from './form-controls.tsx';
import {useRef,useState} from 'react';
import {Paperclip,FileText} from 'lucide-react';
import {Button} from './ui.tsx';
import {request,pendingKey} from './api.ts';
import {readChatFile} from './documents.tsx';
import {attachmentAccept} from '../shared/file-formats.ts';
import type {DocumentRecord} from '../server/documents.ts';
import type {FinanceRecord} from '../server/finance.ts';
export interface ExpenseSupport {id?:string;url:string;fileName:string;mimeType?:string}
const uploads=new WeakMap<File,ReturnType<typeof readChatFile>>();
export async function uploadExpenseSupport(file:File){let body=uploads.get(file);if(!body){body=readChatFile(file);uploads.set(file,body);body.catch(()=>uploads.delete(file));}return request<DocumentRecord>('/chat/attachments',await body);}
export async function linkExpenseSupport(row:FinanceRecord,file:File){const doc=await uploadExpenseSupport(file);const body={id:row.id,version:row.version,fileIds:[...new Set([...(row.fileIds??[]),doc.id])]};const pending=pendingKey('expense-supports',body);const saved=await request('/finance/expense-supports',{...body,idempotencyKey:pending.key});pending.complete();return saved;}
export function ExpenseSupports({receipts=[],expenseName,onUpload}:{receipts?:ExpenseSupport[];expenseName:string;onUpload?:(file:File)=>Promise<void>}){
 const input=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function upload(file?:File){if(!file||!onUpload)return;setBusy(true);setError('');try{await onUpload(file);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <span className="expense-supports" onClick={e=>e.stopPropagation()}>
  {receipts.map((r,i)=><a key={r.id??r.url} href={r.url} download title={'Ver soporte: '+r.fileName} aria-label={'Ver soporte '+r.fileName+' de '+expenseName}><FileText size={14} aria-hidden="true"/>{receipts.length>1&&<small>{i+1}</small>}</a>)}
  {onUpload&&receipts.length===0&&<><Button variant="ghost" size="sm" iconOnly icon={<Paperclip size={14}/>} busy={busy} aria-label={'Adjuntar soporte a '+expenseName} title="Adjuntar soporte" onClick={()=>input.current?.click()}/><InputControl ref={input} hidden type="file" accept={attachmentAccept} aria-label={'Archivo de soporte para '+expenseName} disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void upload(file);}}/></>}
  {error&&<span role="alert">{error}</span>}
 </span>;
}
