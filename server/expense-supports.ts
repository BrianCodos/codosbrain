import type {DatabaseSync} from 'node:sqlite';
import {InputError} from './store.ts';
/** References only: originals remain in the owner-scoped document store. */
export function expenseFiles(db:DatabaseSync,owner:string,value:unknown):string[]{
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>10||new Set(value).size!==value.length||value.some(id=>typeof id!=='string'))throw new InputError('Soportes inválidos: máximo diez archivos distintos.');
 for(const id of value)if(!db.prepare('SELECT id FROM documents WHERE owner=? AND id=?').get(owner,id))throw new InputError('Archivo no disponible.');
 return value;
}
export function expenseReceipts(db:DatabaseSync,owner:string,ids:string[]=[]){
 return ids.flatMap(id=>{const row=db.prepare('SELECT payload FROM documents WHERE owner=? AND id=?').get(owner,id);if(!row)return [];const doc=JSON.parse(row.payload as string);return [{id,path:id,url:'/api/documents/'+encodeURIComponent(id)+'/file',fileName:doc.name,mimeType:doc.mimeType,uploadedAt:doc.createdAt}];});
}
