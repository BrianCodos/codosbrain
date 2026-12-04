import type {DatabaseSync} from 'node:sqlite';
import type {Reminder} from './reminders.ts';
import type {FinanceRecord} from './finance.ts';
import {InputError,textField} from './store.ts';
import {billingEvents} from '../shared/billing.ts';
import {bogotaDay,shiftDay} from '../src/reminder-dates.ts';

export interface NotificationItem {id:string;title:string;date:string;category:'event'|'payment';severity:'overdue'|'today'|'soon'|'upcoming';section:string;page:string;sourceId:string;amountMinor?:string;currency?:string}
export interface NotificationState {read:boolean;dismissed:boolean;snoozedUntil:string}
export type NotificationPreferences={days:number;enabled:boolean};
type Finance={subscriptions:FinanceRecord[];calendar:FinanceRecord[]};
/** Pure providers: records stay canonical; no copied calendar rows or notification jobs. */
export function buildNotifications(events:Reminder[],finance:Finance,now=new Date(),days=7):NotificationItem[]{
 const today=bogotaDay(now),end=shiftDay(today,days+1);
 const result:NotificationItem[]=[];
 for(const event of [...events.filter(e=>!e.managedBy),...billingEvents(finance.subscriptions??[])]){
  if(event.archived)continue;
  const date=event.allDay?event.start:bogotaDay(new Date(event.start));
  const payment=event.kind==='bill';
  if(date>=end||(!payment&&(event.allDay?event.end<=today:Date.parse(event.end)<=now.getTime())))continue;
  result.push({id:`event:${event.id}:${event.start}`,title:event.title,date:event.start,category:payment?'payment':'event',
   severity:date<today?'overdue':!event.allDay&&Date.parse(event.start)-now.getTime()<=3600000?'soon':date===today?'today':'upcoming',
   section:event.managedBy?'Suscripciones':'Calendario',page:event.managedBy?'Activas':'Agenda',sourceId:event.recordId??event.id,amountMinor:event.amountMinor,currency:event.currency});
 }
 for(const row of finance.calendar??[]){
  if(row.archived||row.attended||!row.isPayment||row.date>=end)continue;
  result.push({id:`payment:${row.id}:${row.date}`,title:row.concept,date:row.date,category:'payment',severity:row.date<today?'overdue':row.date===today?'today':'upcoming',section:'Calendario',page:'Calendario de pagos',sourceId:row.id,amountMinor:(BigInt(row.amountCop??'0')*100n).toString(),currency:'COP'});
 }
 const priority={overdue:0,soon:1,today:2,upcoming:3};
 return result.sort((a,b)=>priority[a.severity]-priority[b.severity]||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function notificationStore(db:DatabaseSync,owner:string){
 db.exec('CREATE TABLE IF NOT EXISTS notification_state(owner TEXT NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS notification_preferences(owner TEXT PRIMARY KEY,payload TEXT NOT NULL)');
 function state(){return {items:Object.fromEntries(db.prepare('SELECT id,payload FROM notification_state WHERE owner=?').all(owner).map(r=>[r.id,JSON.parse(String(r.payload)) as NotificationState])),preferences:JSON.parse(String(db.prepare('SELECT payload FROM notification_preferences WHERE owner=?').get(owner)?.payload??'{"days":7,"enabled":true}')) as NotificationPreferences};}
 return {state,configure(input:any){if(![1,3,7,14,30].includes(input?.days)||typeof input?.enabled!=='boolean')throw new InputError('Preferencias de notificación inválidas.');const preferences={days:input.days,enabled:input.enabled};db.prepare('INSERT INTO notification_preferences VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload').run(owner,JSON.stringify(preferences));return preferences;},
  update(input:any,now=new Date()){
   const id=textField(input?.id,'Notificación',300);
   if(!['read','unread','dismiss','restore','snooze'].includes(input?.action))throw new InputError('Acción de notificación inválida.');
   const current=state().items[id]??{read:false,dismissed:false,snoozedUntil:''};
   const next={...current,...(input.action==='read'?{read:true}:input.action==='unread'?{read:false}:input.action==='dismiss'?{dismissed:true}:input.action==='restore'?{dismissed:false,snoozedUntil:''}:{snoozedUntil:new Date(now.getTime()+86400000).toISOString()})};
   db.prepare('INSERT INTO notification_state VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET payload=excluded.payload').run(owner,id,JSON.stringify(next));return next;
  }};
}
