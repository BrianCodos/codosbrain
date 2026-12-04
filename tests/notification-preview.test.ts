import test from 'node:test';
import assert from 'node:assert/strict';
import {notificationExamples,updateNotificationExample} from '../src/notification-preview.ts';
import {demoReminders} from '../src/reminder-demo.ts';
import {Window} from 'happy-dom';
test('avisos de ejemplo enlazan registros canónicos del calendario y guardan solo estado de presentación',()=>{
 const win=new Window();Object.defineProperty(globalThis,'localStorage',{value:win.localStorage,configurable:true});
 try{const now=new Date('2026-12-03T15:00:00Z'),items=notificationExamples(now);assert.equal(items.length,4);
 for(const item of items){assert.equal(item.section,'Calendario');assert.equal(item.page,'Calendario');assert.ok(demoReminders(item.date.slice(0,7)).some(row=>row.id===item.sourceId&&row.title===item.title));}
 updateNotificationExample(items[0].id,'read');assert.equal(notificationExamples(now)[0].read,true);
 updateNotificationExample(items[0].id,'dismiss');assert.equal(notificationExamples(now)[0].dismissed,true);
 updateNotificationExample(items[0].id,'restore');assert.equal(notificationExamples(now)[0].dismissed,false);
 }finally{win.happyDOM.abort();}
});
