import type {DatabaseSync} from 'node:sqlite';
import {InputError} from './store.ts';
import {healthFields,bloodTypes,emptyHealthProfile,type HealthProfile,type HealthField} from '../shared/health-profile.ts';
export function healthProfileStore(db:DatabaseSync,owner:string){
 db.exec('CREATE TABLE IF NOT EXISTS health_profiles(owner TEXT PRIMARY KEY,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS health_profile_audit(owner TEXT NOT NULL,version INTEGER NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner,version))');
 const get=():HealthProfile=>{const row=db.prepare('SELECT payload FROM health_profiles WHERE owner=?').get(owner);return row?JSON.parse(String(row.payload)):emptyHealthProfile();};
 return {get,save(input:unknown):HealthProfile{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new InputError('Información médica inválida.');
  const data=input as Record<string,unknown>;
  if(Object.keys(data).some(k=>!(k in healthFields)&&k!=='version'&&k!=='updatedAt'))throw new InputError('Campo médico no permitido.');
  const next=emptyHealthProfile();
  for(const key of Object.keys(healthFields) as HealthField[]){const value=data[key];const limit=['allergies','medications','conditions','notes'].includes(key)?4000:200;if(typeof value!=='string'||value.length>limit)throw new InputError(healthFields[key]+': texto inválido o demasiado largo.');next[key]=value.trim();}
  if(!bloodTypes.includes(next.bloodType as typeof bloodTypes[number]))throw new InputError('Tipo de sangre inválido.');
  db.exec('SAVEPOINT health_write');try{
   const current=get();if(!Number.isSafeInteger(data.version)||data.version!==current.version)throw new InputError('La información se actualizó en otra vista. Recarga antes de guardar.');
   next.version=current.version+1;next.updatedAt=new Date().toISOString();
   db.prepare('INSERT INTO health_profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload').run(owner,JSON.stringify(next));
   db.prepare('INSERT INTO health_profile_audit VALUES(?,?,?)').run(owner,next.version,next.updatedAt);
   db.exec('RELEASE health_write');return next;
  }catch(error){db.exec('ROLLBACK TO health_write');db.exec('RELEASE health_write');throw error;}
 }};
}
