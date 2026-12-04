import test from 'node:test';
import assert from 'node:assert/strict';
import {organizerRange, organizerDays, organizerItems} from '../src/organizer.ts';
import type {Reminder} from '../server/reminders.ts';

test('organizador: semanas de lunes a domingo y meses sin desbordar fechas',()=>{
 assert.deepEqual(organizerRange('2026-12-03','week'),{start:'2026-11-30',end:'2026-12-07'});
 assert.deepEqual(organizerRange('2026-12-31','month'),{start:'2026-12-01',end:'2027-01-01'});
 assert.equal(organizerDays(organizerRange('2028-02-20','month')).length,29);
});
test('organizador: zona Bogotá, intervalos exclusivos, archivados y pagos atendidos',()=>{
 const base={id:'a',title:'Reunión nocturna',source:'local',kind:'meeting',start:'2026-12-04T02:00:00Z',end:'2026-12-04T03:00:00Z',allDay:false,archived:false,notes:'',location:'',version:1,createdAt:'',updatedAt:''} satisfies Reminder;
 const items=organizerItems([base,{...base,id:'b',title:'Viaje',allDay:true,start:'2026-12-02',end:'2026-12-04'},{...base,id:'c',archived:true}], [{id:'paid',concept:'Pagado',date:'2026-12-03',attended:true,amountCop:'10'},{id:'due',concept:'Internet',date:'2026-12-03',attended:false,amountCop:'100'}]);
 assert.equal(items.length,3);
 const day=organizerDays(organizerRange('2026-12-03','day'),items)[0];
 assert.deepEqual(day.items.map(x=>x.title),['Viaje','Internet','Reunión nocturna']);
 assert.equal(organizerDays(organizerRange('2026-12-04','day'),items)[0].items.length,0);
});
