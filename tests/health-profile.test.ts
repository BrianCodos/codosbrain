import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {healthProfileStore} from '../server/health-profile.ts';
test('perfil médico: persistencia, aislamiento, validación y control de versión',()=>{
 const db=new DatabaseSync(':memory:');try{
 const a=healthProfileStore(db,'a'),b=healthProfileStore(db,'b');
 const empty=a.get();assert.equal(empty.version,0);assert.equal(empty.bloodType,'');
 const input={...empty,eps:'EPS de prueba',emergencyName:'Contacto de prueba',emergencyPhone:'+57 300 000 0000',bloodType:'O+',allergies:'Dato escrito por el usuario'};
 const saved=a.save(input);assert.equal(saved.version,1);assert.equal(healthProfileStore(db,'a').get().eps,input.eps);assert.equal(b.get().eps,'');
 assert.throws(()=>a.save(input),/actualiz/);assert.throws(()=>a.save({...saved,bloodType:'ZZ'}),/sangre/);
 assert.throws(()=>a.save({...saved,eps:123}),/EPS/);assert.throws(()=>a.save({...saved,notes:'x'.repeat(4001)}),/Notas/);
 assert.equal(a.get().version,1);assert.equal(a.save({...saved,eps:''}).eps,'');
 assert.equal(db.prepare('SELECT count(*) AS n FROM health_profile_audit').get()?.n,2);
 }finally{db.close();}
});
