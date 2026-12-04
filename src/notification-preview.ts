import type {NotificationItem,NotificationState} from '../server/notifications.ts';
import {demoReminders} from './reminder-demo.ts';
import {bogotaDay} from './reminder-dates.ts';
export type PreviewNotice=NotificationItem&NotificationState;
const key='codos.notification-examples.v1';
/** Presentation-only examples: canonical calendar fixtures, never financial records. */
export function notificationExamples(now=new Date()):PreviewNotice[]{
 const today=bogotaDay(now),next=new Date(today.slice(0,7)+'-01T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
 let states:Record<string,NotificationState>={};try{states=JSON.parse(localStorage.getItem(key)??'{}');}catch{}
 return [today.slice(0,7),next.toISOString().slice(0,7)].flatMap(demoReminders).filter(row=>row.start.slice(0,10)>=today).slice(0,4).map(row=>({id:'preview:'+row.id,title:row.title,date:row.start,category:row.kind==='bill'?'payment':'event',severity:row.start.slice(0,10)===today?'today':'upcoming',section:'Calendario',page:'Calendario',sourceId:row.id,...(row.amountCop?{amountMinor:(BigInt(row.amountCop)*100n).toString(),currency:'COP'}:{}),...(states['preview:'+row.id]??{read:false,dismissed:false,snoozedUntil:''})}));
}
export function updateNotificationExample(id:string,action:string){
 let states:Record<string,NotificationState>={};try{states=JSON.parse(localStorage.getItem(key)??'{}');}catch{}
 const current=states[id]??{read:false,dismissed:false,snoozedUntil:''};
 states[id]={...current,...(action==='read'?{read:true}:action==='unread'?{read:false}:action==='dismiss'?{dismissed:true}:action==='restore'?{dismissed:false,snoozedUntil:''}:{snoozedUntil:new Date(Date.now()+86400000).toISOString()})};
 localStorage.setItem(key,JSON.stringify(states));
}
