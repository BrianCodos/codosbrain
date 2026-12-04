import type {pappyStore} from './pappy.ts';
import {InputError} from './store.ts';
export interface FamilyCare {date:string;childId:string;childName:string;parentId:string;parentName:string;photoURL:string}
export function familyCalendar(store:ReturnType<typeof pappyStore>,month:string):FamilyCare[]{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new InputError('Mes inválido.');
 const users=store.list('users');
 return store.list('children').flatMap(child=>store.list('children/'+child.id+'/days').filter(day=>String(day.data.date).startsWith(month+'-')).flatMap(day=>{
  const parent=users.find(u=>u.id===day.data.assignedTo&&child.data.parentIds.includes(u.id));
  return parent?[{date:day.data.date,childId:child.id,childName:child.data.name,parentId:parent.id,parentName:parent.data.displayName,photoURL:parent.data.photoURL??''}]:[];
 }));
}
