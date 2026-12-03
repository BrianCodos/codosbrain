import type {Reminder} from '../server/reminders.ts';
import {eventsOnDay,shiftDay,shiftMonth} from './reminder-dates.ts';
export type OrganizerView='day'|'week'|'month';
export interface OrganizerItem extends Reminder {amountCop?:string; origin:'agenda'|'payment'; demo?:boolean}
type Obligation={id:string;concept:string;date:string;attended?:boolean;archived?:boolean;amountCop?:string};
export function organizerRange(anchor:string,view:OrganizerView){
 const weekday=(new Date(anchor+'T12:00:00Z').getUTCDay()+6)%7;
 const start=view==='month'?anchor.slice(0,7)+'-01':view==='week'?shiftDay(anchor,-weekday):anchor;
 return {start,end:view==='month'?shiftMonth(start.slice(0,7),1)+'-01':shiftDay(start,view==='week'?7:1)};
}
export function organizerItems(events:Reminder[],payments:Obligation[]):OrganizerItem[]{
 return [...events.filter(e=>!e.archived).map(e=>({...e,origin:'agenda' as const})),...payments.filter(p=>!p.attended&&!p.archived).map(p=>({id:'payment:'+p.id,title:p.concept,start:p.date,end:shiftDay(p.date,1),allDay:true,kind:'bill' as const,source:'local' as const,version:0,archived:false,createdAt:'',updatedAt:'',notes:'',location:'',amountCop:p.amountCop,origin:'payment' as const}))];
}
export function organizerDays(range:{start:string;end:string},items:OrganizerItem[]=[]){
 const days:{date:string;items:OrganizerItem[]}[]=[];
 for(let date=range.start;date<range.end;date=shiftDay(date,1))days.push({date,items:(eventsOnDay(items,date) as OrganizerItem[]).sort((a,b)=>Number(b.allDay)-Number(a.allDay)||(a.allDay?0:Date.parse(a.start)-Date.parse(b.start))||a.id.localeCompare(b.id))});
 return days;
}
