import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {familyCalendar} from '../server/family-calendar.ts';
import {renderToStaticMarkup} from 'react-dom/server';
import {FamilyCareBadge} from '../src/family-calendar.tsx';

test('calendario familiar proyecta solo asignaciones vigentes y fotos de responsables del perfil',()=>{
 const store=openStore(':memory:');try{
  store.pappy.write({idempotencyKey:'family',operations:[
   {path:'users/p',action:'set',version:0,data:{uid:'p',displayName:'Papá',email:'privado',photoURL:''}},
   {path:'children/c',action:'set',version:0,data:{name:'Violeta',parentIds:['p']}},
   {path:'children/c/days/2026-12-03',action:'set',version:0,data:{date:'2026-12-03',assignedTo:'p',notes:'Privado'}},
   {path:'children/c/days/2026-11-03',action:'set',version:0,data:{date:'2026-11-03',assignedTo:'p'}}]});
  const items=familyCalendar(store.pappy,'2026-12');assert.equal(items.length,1);assert.equal(items[0].parentName,'Papá');assert.equal(items[0].childName,'Violeta');assert.equal('notes' in items[0],false);assert.equal('email' in items[0],false);
  const html=renderToStaticMarkup(<FamilyCareBadge items={items}/>);assert.match(html,/Foto de Papá/);assert.match(html,/Violeta con Papá/);
  store.pappy.write({idempotencyKey:'clear',operations:[{path:'children/c/days/2026-12-03',version:1,action:'set',data:{assignedTo:null}}]});assert.equal(familyCalendar(store.pappy,'2026-12').length,0);
 }finally{store.close();}
});
