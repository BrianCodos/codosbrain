import {InputControl, SelectControl, TextareaControl} from './form-controls.tsx';
import { useState, type FormEvent } from 'react';
import { Plus, FileUp, Landmark } from 'lucide-react';
import type { FinanceRecord } from '../server/finance.ts';
import { debtSchedule, loanTypes, validateDebtTerms, type DebtTerms } from '../shared/debt-terms.ts';
import { previewDebt } from './preview-debt.ts';
import { emptyDebtDraft, type DebtDraft } from './debt-import.ts';
import { readDebtFile } from './debt-file.ts';
import { PageToolbar, ViewSwitcher } from './page-toolbar.tsx';
import { Button, Surface, Badge, MetricCard } from './ui.tsx';
import { Table } from './data-table.tsx';
import { money, Progress } from './finance-ui.tsx';

const fields: {key:keyof DebtDraft;label:string;type?:string;optional?:boolean}[] = [
 {key:'creditor',label:'Acreedor'},{key:'concept',label:'Concepto'},{key:'principalCop',label:'Capital COP'},
 {key:'date',label:'Fecha de desembolso',type:'date'},{key:'firstDueDate',label:'Primera cuota',type:'date'},
 {key:'termMonths',label:'Plazo en meses',type:'number'},{key:'monthlyRatePercent',label:'Tasa efectiva mensual (%)'},
 {key:'monthlyFeeCop',label:'Seguro y cargos mensuales COP'},{key:'reference',label:'Número de crédito',optional:true},
];
export function DebtWorkspace({debts,payments,onSave,onPay,onEdit,onBusy,readFile=readDebtFile}: {
 debts:FinanceRecord[];payments:FinanceRecord[];onSave:(body:Record<string,unknown>)=>Promise<any>;
 onPay:(row:FinanceRecord)=>void;onEdit:(row:FinanceRecord)=>void;onBusy?:(busy:boolean)=>void;readFile?:typeof readDebtFile;
}) {
 const rows=[...debts,previewDebt], [selected,setSelected]=useState('');
 const [view,setView]=useState<'summary'|'schedule'|'history'>('summary');
 const [draft,setDraft]=useState<DebtDraft|null>(null),[importing,setImporting]=useState(false);
 const [source,setSource]=useState<{sourceFile:string;sourceHash:string;text:string}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const row=rows.find(r=>r.id===selected)??rows[0], terms=row.terms as DebtTerms|undefined;
 const schedule=terms?debtSchedule(row.principalCop,terms):[];
 const history=payments.filter(p=>p.debtId===row.id);
 const sum=(key:'interestCop'|'totalCop')=>schedule.reduce((n,r)=>n+BigInt(r[key]),0n);
 function start(importFile=false){setDraft({...emptyDebtDraft(),monthlyFeeCop:importFile?'':'0'});setSource(null);setImporting(importFile);setNotice('');setError('');}
 async function work(action:()=>Promise<void>){setBusy(true);onBusy?.(true);setError('');try{await action();}catch(e){setError(e instanceof Error?e.message:'No se pudo completar la operación.');}finally{setBusy(false);onBusy?.(false);}}
 function save(event:FormEvent){event.preventDefault();if(!draft||busy)return;void work(async()=>{
  const terms=validateDebtTerms({...draft,termMonths:Number(draft.termMonths),monthlyRatePercent:draft.monthlyRatePercent.replace(',','.')},draft.date);
  debtSchedule(draft.principalCop,terms);
  const saved=await onSave({creditor:draft.creditor,concept:draft.concept,principalCop:draft.principalCop,date:draft.date,terms,...(source?{sourceFile:source.sourceFile,sourceHash:source.sourceHash}:{})});
  setDraft(null);setSource(null);setSelected(saved.id);setView('summary');setNotice('Deuda guardada.');
 });}
 return <div className="debt-workspace">
  <PageToolbar label="Deudas" context={draft?'Registrar deuda':`${rows.length} ${rows.length === 1 ? 'crédito' : 'créditos'}`}>
   {draft?<><Button form="debt-form" type="submit" disabled={busy}>Guardar deuda</Button><Button variant="ghost" disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancelar</Button></>:<>
    <Button icon={<Plus/>} disabled={busy} onClick={()=>start()}>Nueva deuda</Button><Button variant="secondary" icon={<FileUp/>} disabled={busy} onClick={()=>start(true)}>Importar archivo</Button>
    {selected&&<><Button variant="ghost" onClick={()=>setSelected('')}>Volver a la tabla</Button><ViewSwitcher value={view} onChange={setView} options={[{value:'summary',label:'Resumen'},{value:'schedule',label:'Cuotas'},{value:'history',label:'Abonos'}]}/></>}
    {selected&&!row.demo&&<><Button variant="ghost" onClick={()=>onPay(row)} disabled={row.remainingCop==='0'}>Registrar abono</Button><Button variant="ghost" onClick={()=>onEdit(row)}>Editar</Button></>}
   </>}
  </PageToolbar>
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
  {draft?<Surface className="debt-editor">
   <form id="debt-form" aria-label="Registrar deuda" onSubmit={save}><fieldset disabled={busy}>
    {importing&&<section className="debt-import"><h3>Crear desde un archivo</h3><p>Selecciona un PDF con texto o TXT, hasta 10 MB. Revisa y completa los campos antes de guardar.</p>
     <label>Archivo de crédito<InputControl type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={e=>{const file=e.target.files?.[0];if(file)void work(async()=>{const result=await readFile(file);setDraft(result.draft);setSource(result);});e.target.value='';}}/></label>
     <div className="chat-operation-status" role="status">{busy?'Procesando archivo o guardando cambios…':''}</div>
     <a href="/templates/credito.txt" download>Descargar formato TXT</a>
     {source&&<details><summary>Texto de {source.sourceFile}</summary><pre>{source.text}</pre></details>}
    </section>}
    <h3>{source?'Revisar datos del crédito':'Condiciones del crédito'}</h3>
    <div className="debt-fields">{fields.map(field=><label key={field.key}>{field.label}<InputControl required={!field.optional} type={field.type??'text'} min={field.key==='termMonths'?1:undefined} max={field.key==='termMonths'?360:undefined} maxLength={field.key==='reference'?100:200} value={draft[field.key]} onChange={e=>setDraft({...draft,[field.key]:e.target.value})}/></label>)}
     <label>Tipo de crédito<SelectControl value={draft.loanType} onChange={e=>setDraft({...draft,loanType:e.target.value})}>{Object.entries(loanTypes).map(([id,name])=><option key={id} value={id}>{name}</option>)}</SelectControl></label>
    </div>
    <label>Notas<TextareaControl rows={2} maxLength={2000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
    <p className="muted">COP · Cuota fija mensual · Tasa mensual constante · Seguro y cargos por separado. Introduce importes enteros sin separadores; usa 0 si no aplica.</p>
   </fieldset></form>
  </Surface>:!selected?<Table label="Deudas" data={rows} rowKey={r=>r.id} onRowClick={r=>{setSelected(r.id);setView('summary');}} columns={[
   {key:'concept',header:'Crédito',value:r=>r.concept,filter:'text',render:r=><strong>{r.concept}</strong>},
   {key:'creditor',header:'Acreedor',value:r=>r.creditor,filter:'text',render:r=>r.creditor},
   {key:'capital',header:'Capital pendiente',value:r=>BigInt(r.remainingCop),align:'right',render:r=>money(r.remainingCop)},
   {key:'rate',header:'Tasa mensual',render:r=>r.terms?`${r.terms.monthlyRatePercent} %`:'—'},
   {key:'term',header:'Plazo',render:r=>r.terms?`${r.terms.termMonths} meses`:'—'},
   {key:'status',header:'Estado',render:r=><Badge tone={r.remainingCop==='0'?'success':'accent'}>{r.remainingCop==='0'?'Saldada':'Activa'}</Badge>},
   {key:'actions',header:'Detalle',render:r=><Button variant="ghost" size="sm" aria-label={`Ver ${r.concept}`} onClick={()=>{setSelected(r.id);setView('summary');}}>Ver detalle</Button>},
  ]}/>:<>
   <div className="debt-metrics"><MetricCard label="Capital pendiente" value={money(row.remainingCop)} hint={row.creditor} tone="accent"/>
    <MetricCard label="Cuota mensual inicial" value={schedule[0]?money(schedule[0].totalCop):'—'} hint={terms?`${terms.termMonths} cuotas · ${terms.monthlyRatePercent} % mensual`:'Sin plan de cuotas'}/>
    <MetricCard label="Intereses del plan" value={terms?money(sum('interestCop')):'—'} hint={terms?`Total del plan: ${money(sum('totalCop'))}`:undefined}/></div>
   <Surface className="debt-detail"><div className="debt-heading"><div><span className="debt-eyebrow"><Landmark size={16}/>{row.creditor} {terms?.reference&&`· ${terms.reference}`}</span><h2>{row.concept}</h2></div><Badge tone={row.remainingCop==='0'?'success':'accent'}>{row.remainingCop==='0'?'Saldada':'Activa'}</Badge></div>
    {view==='summary'&&<><dl className="debt-facts">{[
      ['Capital inicial',money(row.principalCop)],['Desembolso',row.date],['Tipo',terms?loanTypes[terms.loanType as keyof typeof loanTypes]:'Otro'],
      ['Primera cuota',terms?.firstDueDate??'—'],['Última cuota',schedule.at(-1)?.dueDate??'—'],['Seguro y cargos mensuales',terms?money(terms.monthlyFeeCop):'—'],
    ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="debt-progress"><span>Capital abonado</span><strong>{money(BigInt(row.principalCop)-BigInt(row.remainingCop))}</strong><Progress value={BigInt(row.principalCop)-BigInt(row.remainingCop)} total={row.principalCop} label="Capital abonado"/></div>
    {terms?.notes&&<p>{terms.notes}</p>}{row.sourceFile&&<p className="muted">Archivo de origen: {row.sourceFile}</p>}</>}
    {view==='schedule'&&<><p className="muted">Plan original · Cuota fija en COP · Última cuota ajustada. Los abonos a capital se consultan en su propia vista.</p><Table label="Plan de cuotas" data={schedule} rowKey={r=>String(r.number)} emptyMessage="Este crédito no tiene condiciones de cuotas registradas." columns={[
      {key:'number',header:'#',value:r=>r.number,render:r=>r.number}, {key:'date',header:'Vencimiento',value:r=>r.dueDate,render:r=>r.dueDate},
      ...([{key:'capitalCop',label:'Capital'},{key:'interestCop',label:'Interés'},{key:'feeCop',label:'Seguro / cargos'},{key:'totalCop',label:'Cuota'},{key:'balanceCop',label:'Saldo'}] as const).map(c=>({key:c.key,header:c.label,align:'right' as const,value:(r:typeof schedule[number])=>BigInt(r[c.key]),render:(r:typeof schedule[number])=>money(r[c.key])})),
    ]}/></>}
    {view==='history'&&<Table label="Abonos de capital" data={history} rowKey={r=>r.id} emptyMessage="Aún no hay abonos registrados." columns={
     [{key:'date',header:'Fecha',value:r=>r.date,render:r=>r.date},{key:'amount',header:'Capital abonado',align:'right',value:r=>BigInt(r.amountCop),render:r=>money(r.amountCop)},{key:'account',header:'Registro',render:r=>r.movementId?'Vinculado a cuenta':'Abono informativo'}]}/>
    }
   </Surface>
  </>}
 </div>;
}
