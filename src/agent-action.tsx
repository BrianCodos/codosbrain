import type { AgentAction } from '../server/agent-store.ts';
import { Badge, Button, Surface } from './ui.tsx';
const titles:Record<string,string>={remember:'Guardar recuerdo',create_event:'Crear evento',record_movement:'Registrar movimiento',create_subscription:'Crear suscripción'};
const fields:Record<string,string>={text:'Recuerdo',title:'Título',start:'Inicio',end:'Fin',allDay:'Día completo',kind:'Tipo',location:'Lugar',notes:'Notas',concept:'Concepto',amountCop:'Importe',date:'Fecha',category:'Categoría',accountId:'Cuenta',budgetId:'Presupuesto',name:'Servicio',amount:'Precio',currency:'Moneda',cycle:'Frecuencia',renewal:'Renovación',cardId:'Tarjeta'};
const values:Record<string,string>={income:'Ingreso',expense:'Gasto',event:'Evento',reminder:'Recordatorio',medical:'Cita médica',bill:'Factura',meeting:'Reunión',weekly:'Semanal',monthly:'Mensual',quarterly:'Trimestral',yearly:'Anual'};
export function AgentActionCard({action,busy,onDecide,referenceLabels={}}:{action:AgentAction;busy:boolean;onDecide?:(id:string,confirm:boolean)=>void;referenceLabels?:Record<string,string>}) {
 const display=(key:string,value:unknown)=>typeof value==='boolean'?(value?'Sí':'No'):key==='amountCop'&&/^\d+$/.test(String(value))?BigInt(String(value)).toLocaleString('es-CO')+' COP':referenceLabels[String(value)]??values[String(value)]??String(value);
 return <Surface className="agent-action" aria-label={titles[action.kind]??'Propuesta'}>
  <div className="agent-action-heading"><strong>{titles[action.kind]??'Propuesta'}</strong><Badge tone={action.status==='applied'?'success':'neutral'}>{action.status==='applied'?'Guardado':action.status==='cancelled'?'Cancelado':'Por confirmar'}</Badge></div>
  <dl>{Object.entries(action.input).filter(([,value])=>value!=='').map(([key,value])=><div key={key}><dt>{fields[key]??key}</dt><dd>{display(key,value)}</dd></div>)}</dl>
  {action.status==='pending'&&<div className="agent-action-buttons"><Button size="sm" disabled={busy||!onDecide} onClick={()=>onDecide?.(action.id,true)}>Confirmar cambio</Button><Button size="sm" variant="ghost" disabled={busy||!onDecide} onClick={()=>onDecide?.(action.id,false)}>Cancelar propuesta</Button></div>}
 </Surface>;
}
