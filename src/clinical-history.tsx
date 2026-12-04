import {useEffect,useState,type FormEvent} from 'react';
import {Upload,RefreshCw,FileText} from 'lucide-react';
import {request} from './api.ts';import {Button,Surface,EmptyState} from './ui.tsx';
import {Field,InputControl,TextareaControl} from './form-controls.tsx';
import {PageToolbar,ViewSwitcher} from './page-toolbar.tsx';import {LoadingState} from './loading.tsx';import {Table} from './data-table.tsx';
import {readClinicalFile} from './clinical-file.ts';
import {clinicalSections,type ClinicalHistory} from '../shared/clinical-history.ts';
export function ClinicalHistoryView({subject,name,api=request}:{subject:string;name:string;api?:typeof request}){
 const [history,setHistory]=useState<ClinicalHistory|null>(null),[view,setView]=useState('files'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[adding,setAdding]=useState(false),[consent,setConsent]=useState(false);
 const [file,setFile]=useState<Awaited<ReturnType<typeof readClinicalFile>>|null>(null),[text,setText]=useState(''),[date,setDate]=useState(''),[authorized,setAuthorized]=useState(false);
 useEffect(()=>{let active=true;api<ClinicalHistory>('/clinical?subject='+encodeURIComponent(subject)).then(data=>{if(active)setHistory(data);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api,subject]);
 const refresh=async()=>{setError('');try{setHistory(await api<ClinicalHistory>('/clinical?subject='+encodeURIComponent(subject)));}catch(e){setError((e as Error).message);}};
 async function mutate(path:string,body:object){setBusy(true);setError('');setNotice('');try{setHistory(await api<ClinicalHistory>('/clinical/'+path,{subject,...body}));return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}}
 async function upload(e:FormEvent){e.preventDefault();if(!file||busy)return;if(await mutate('upload',{file:file.upload,text,date,authorized})){setAdding(false);setFile(null);setText('');setDate('');setAuthorized(false);setNotice('Historia guardada.');}}
 const selected=history?.sources.filter(source=>source.authorized&&source.text.trim())??[];
 return <section className="clinical-history" aria-label={'Historia clínica de '+name}>
 <PageToolbar label="Historia clínica" context={name} filters={<ViewSwitcher value={view} options={[{value:'files',label:'Originales'},{value:'summary',label:'Resumen de CodosBrain'}]} onChange={setView} disabled={busy}/> }><Button icon={<Upload/>} disabled={busy} onClick={()=>{setAdding(true);setView('files');setNotice('');}}>Subir historia</Button></PageToolbar>
 {error&&<p role="alert" className="error">{error} {!history&&<Button variant="ghost" onClick={()=>void refresh()} icon={<RefreshCw/>}>Reintentar</Button>}</p>}{notice&&<p role="status">{notice}</p>}
 {!history&&!error&&<LoadingState label="Cargando historia clínica…"/>}
 {view==='files'&&<>{adding&&<Surface><h2>Nuevo documento · {name}</h2><form aria-label="Subir historia clínica" onSubmit={upload}><fieldset disabled={busy} className="clinical-upload">
 <Field label="Archivo original" hint="PDF, TXT o imagen de hasta 6 MB.">{binding=><InputControl {...binding} type="file" accept=".pdf,.txt,.png,.jpg,.jpeg,.webp" onChange={async e=>{const next=e.target.files?.[0];setFile(null);setText('');setAuthorized(false);if(!next)return;setBusy(true);setError('');try{const loaded=await readClinicalFile(next);setFile(loaded);setText(loaded.text);}catch(error){setError((error as Error).message);}finally{setBusy(false);}}}/>}</Field>
 {file&&<><p>{file.upload.name}</p>{file.warning&&<p role="status">{file.warning}</p>}<Field label="Fecha del documento">{binding=><InputControl {...binding} type="date" value={date} onChange={e=>setDate(e.target.value)}/>}</Field>
 <Field label="Texto revisado del documento" hint="Comprueba nombres, fechas, dosis y negaciones contra el original. Las imágenes y los PDF escaneados requieren una transcripción revisada; no se aplica OCR.">{binding=><TextareaControl {...binding} rows={10} maxLength={80000} value={text} onChange={e=>{setText(e.target.value);setAuthorized(false);}}/>}</Field>
 <label className="clinical-consent"><InputControl type="checkbox" checked={authorized} disabled={!text.trim()} onChange={e=>setAuthorized(e.target.checked)}/> He revisado el texto y autorizo usarlo en el resumen de {name}.</label></>}
 <div className="quick-actions"><Button type="submit" disabled={!file} busy={busy}>Guardar historia</Button><Button type="button" variant="secondary" onClick={()=>setAdding(false)}>Cancelar</Button></div>
 </fieldset></form></Surface>}
 {history&&<Table label={'Originales de '+name} data={history.sources} rowKey={source=>source.id} emptyMessage="Sube la primera historia clínica de esta persona." columns={[
 {key:'name',header:'Documento',render:source=><a href={'/api/documents/'+source.fileId+'/file'} target="_blank" rel="noopener noreferrer">{source.name}</a>},
 {key:'date',header:'Fecha',render:source=>source.date||'Sin fecha'},
 {key:'text',header:'Contenido revisado',render:source=>source.text?<details><summary>Consultar texto</summary><p className="clinical-source-text">{source.text}</p></details>:'Solo original'},
 {key:'authorization',header:'Resumen',render:source=><label className="clinical-consent"><InputControl type="checkbox" checked={source.authorized} disabled={busy||!source.text} onChange={e=>{setConsent(false);void mutate('authorize',{id:source.id,authorized:e.target.checked});}}/> Autorizar {source.name}</label>}
 ]}/>}</>}
 {view==='summary'&&history&&<><Surface><h2>Resumen documental · {name}</h2><p>{selected.length} documentos autorizados. La IA selecciona y organiza citas literales del texto revisado. No certifica el estado de salud actual ni sustituye los originales.</p>
 <label className="clinical-consent"><InputControl type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> Autorizo enviar el texto de estos documentos a Google Gemini para generar este resumen.</label>
 <Button disabled={!consent||!selected.length} busy={busy} onClick={async()=>{if(await mutate('summary',{consent:true})){setConsent(false);setNotice('Resumen guardado con sus fuentes.');}}}>Generar resumen</Button>
 </Surface>{history.summary?<div className="clinical-findings"><p className="muted">Generado el {new Date(history.summary.createdAt).toLocaleString('es-CO')} · {history.summary.sourceIds.length} fuentes. Revisa también la información omitida y posibles contradicciones en los originales.</p>
 {clinicalSections.map(section=>{const items=history.summary!.items.filter(item=>item.section===section);return items.length>0&&<Surface key={section}><h3>{section}</h3>{items.map((item,index)=>{const source=history.sources.find(row=>row.id===item.sourceId);return <div key={index} className="clinical-finding"><blockquote>{item.quote}</blockquote><a href={'/api/documents/'+source?.fileId+'/file'} target="_blank" rel="noopener noreferrer">{source?.name} {source?.date&&'· '+source.date}</a></div>;})}</Surface>;})}
 {history.summary.items.length===0&&<p>No se identificaron citas clínicas en las fuentes autorizadas.</p>}</div>:<EmptyState icon={<FileText/>} title="Aún no hay un resumen vigente" >Selecciona los documentos revisados y genera un resumen para esta persona.</EmptyState>}</>}
 </section>;
}
