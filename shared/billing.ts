import type {Reminder} from '../server/reminders.ts';
import type {FinanceRecord} from '../server/finance.ts';

export const billingCycles:Record<string,string>={once:'Una sola vez',weekly:'Semanal',monthly:'Mensual',quarterly:'Trimestral',yearly:'Anual'};
export function nextBillingDate(date:string,cycle:string,anchorDay=Number(date.slice(8))):string {
 const value=new Date(date+'T12:00:00Z');
 if(cycle==='weekly')value.setUTCDate(value.getUTCDate()+7);
 else {value.setUTCDate(1);value.setUTCMonth(value.getUTCMonth()+({monthly:1,quarterly:3,yearly:12}[cycle]??0));const last=new Date(Date.UTC(value.getUTCFullYear(),value.getUTCMonth()+1,0)).getUTCDate();value.setUTCDate(Math.min(anchorDay,last));}
 return value.toISOString().slice(0,10);
}
export interface BillingEvent extends Reminder {managedBy:'subscriptions';recordId:string;amountMinor:string;currency:string}
export function billingEvents(rows:FinanceRecord[]):BillingEvent[]{
 return rows.filter(r=>!r.archived&&!r.settled).map(r=>{
  const end=new Date(r.renewal+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+1);
  return {id:'subscription:'+r.id,title:r.name,start:r.renewal,end:end.toISOString().slice(0,10),allDay:true,kind:'bill',source:'local',version:r.version,archived:false,createdAt:r.createdAt,updatedAt:r.updatedAt??r.createdAt,notes:r.notes??'',location:'',managedBy:'subscriptions',recordId:r.id,amountMinor:r.amountMinor,currency:r.currency};
 });
}
