import type { AgentAction } from '../server/agent-store.ts';
import { Badge, Button, Surface } from './ui.tsx';
import { actionTitle, actionStatusLabel } from '../shared/agent-actions.ts';
const fields:Record<string,string>={text:'Recuerdo',title:'Título',start:'Inicio',end:'Fin',allDay:'Día completo',kind:'Tipo',location:'Lugar',notes:'Notas',concept:'Concepto',amountCop:'Importe',date:'Fecha',category:'Categoría',accountId:'Cuenta',budgetId:'Presupuesto',name:'Servicio',amount:'Precio',currency:'Moneda',cycle:'Frecuencia',renewal:'Renovación',cardId:'Tarjeta'};
const values:Record<string,string>={income:'Ingreso',expense:'Gasto',event:'Evento',reminder:'Recordatorio',medical:'Cita médica',exam:'Examen médico',bill:'Factura',meeting:'Reunión',weekly:'Semanal',monthly:'Mensual',quarterly:'Trimestral',yearly:'Anual'};
Object.assign(fields,{allocatedCop:'Asignado',limitCop:'Límite',group:'Grupo'});
const recordNames:Record<string,string>={categories:'Categoría',groups:'Grupo',budgets:'Presupuesto',notes:'Título',accounts:'Cuenta'};
export function AgentActionCard({action,busy,onDecide,referenceLabels={}}:{action:AgentAction;busy:boolean;onDecide?:(id:string,confirm:boolean)=>void;referenceLabels?:Record<string,string>}) {
 const label=(key:string)=>action.kind==='save_document'&&key==='text'?'Información':action.kind==='manage_record'&&key==='name'?recordNames[String(action.input.scope)]??fields[key]:fields[key]??key;
 const display=(key:string,value:unknown):string=>typeof value==='boolean'?(value?'Sí':'No'):value&&typeof value==='object'?Object.entries(value).map(([k,v])=>`${label(k)}: ${display(k,v)}`).join(' · '):['amountCop','allocatedCop','limitCop'].includes(key)&&/^\d+$/.test(String(value))?BigInt(String(value)).toLocaleString('es-CO')+' COP':referenceLabels[String(value)]??values[String(value)]??String(value);
 let details=action.input;if(action.kind==='manage_record'){try{details=JSON.parse(String(action.input.dataJson));}catch{details={};}}else if(action.kind==='resolve_action')details={};
 return <Surface className="agent-action" aria-label={actionTitle(action)}>
  <div className="agent-action-heading"><strong>{actionTitle(action)}</strong><Badge tone={action.status==='applied'?'success':'neutral'}>{actionStatusLabel(action)}</Badge></div>
  {action.title&&<p>{action.title}</p>}
  {action.status==='pending'&&action.authorization?.question&&<p>{action.authorization.question}</p>}
  <dl>{Object.entries(details).filter(([key,value])=>value!==''&&!['version','path','fileId'].includes(key)).map(([key,value])=><div key={key}><dt>{label(key)}</dt><dd>{display(key,value)}</dd></div>)}</dl>
  {action.status==='pending'&&<div className="agent-action-buttons"><Button size="sm" disabled={busy||!onDecide} onClick={()=>onDecide?.(action.id,true)}>Confirmar cambio</Button><Button size="sm" variant="ghost" disabled={busy||!onDecide} onClick={()=>onDecide?.(action.id,false)}>Cancelar propuesta</Button></div>}
 </Surface>;
}
