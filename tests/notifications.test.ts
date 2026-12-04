import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {notificationStore,buildNotifications} from '../server/notifications.ts';
import type {Reminder} from '../server/reminders.ts';
const now=new Date('2026-12-03T15:00:00Z');
const event=(id:string,start:string,end:string):Reminder=>({id,title:id,start,end,kind:'meeting',source:'local',allDay:false,notes:'',location:'',version:1,archived:false,createdAt:'',updatedAt:''});
test('avisos: Bogotá, eventos activos, obligaciones vencidas y actualización sin duplicados',()=>{
 const events=[event('next','2026-12-03T15:30:00Z','2026-12-03T16:00:00Z'),event('ended','2026-12-03T08:00:00Z','2026-12-03T09:00:00Z')];
 const finance:any={subscriptions:[{id:'bill',name:'Internet',recordType:'bill',renewal:'2026-12-02',amountMinor:'10050',currency:'COP',version:1,cycle:'once'}],calendar:[]};
 const items=buildNotifications(events,finance,now,7);
 assert.equal(items.length,2);assert.equal(items[0].severity,'overdue');assert.equal(items[1].severity,'soon');
 assert.equal(items[0].amountMinor,'10050');assert.equal(items[0].currency,'COP');
 finance.subscriptions[0].settled=true;assert.equal(buildNotifications(events,finance,now,7).length,1);
 assert.equal(buildNotifications([{...events[0],archived:true}],{subscriptions:[],calendar:[]} as any,now,7).length,0);
});
test('avisos: lectura, posponer, descarte y preferencias aisladas por usuario',()=>{
 const db=new DatabaseSync(':memory:');try{
  const a=notificationStore(db,'a'),b=notificationStore(db,'b');
  a.update({id:'event:x:2026-12-03',action:'read'},now);
  assert.equal(a.state().items['event:x:2026-12-03'].read,true);assert.deepEqual(b.state().items,{});
  a.update({id:'event:x:2026-12-03',action:'snooze'},now);
  assert.equal(a.state().items['event:x:2026-12-03'].snoozedUntil,'2026-12-04T15:00:00.000Z');
  a.update({id:'event:x:2026-12-03',action:'dismiss'},now);assert.equal(a.state().items['event:x:2026-12-03'].dismissed,true);
  a.update({id:'event:x:2026-12-03',action:'restore'},now);assert.equal(a.state().items['event:x:2026-12-03'].dismissed,false);
  a.configure({days:3,enabled:true});assert.equal(notificationStore(db,'a').state().preferences.days,3);
  assert.throws(()=>a.configure({days:999,enabled:true}));assert.throws(()=>a.update({id:'',action:'read'},now));
 }finally{db.close();}
});
