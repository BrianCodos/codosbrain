import {useEffect,useState} from 'react';
import {request} from './api.ts';
import {ProfileAvatar} from './family-picker.tsx';
import type {FamilyCare} from '../server/family-calendar.ts';
export function useFamilyCalendar(month:string,enabled:boolean,api=request){
 const [items,setItems]=useState<FamilyCare[]>([]),[error,setError]=useState('');
 useEffect(()=>{
  setItems([]);setError('');if(!enabled)return;
  let active=true,sequence=0;
  const refresh=async()=>{const current=++sequence;try{const rows=await api<FamilyCare[]>('/family-calendar?month='+month);if(active&&current===sequence){setItems(Array.isArray(rows)?rows:[]);setError('');}}catch(e){if(active&&current===sequence)setError('No se pudo cargar el cuidado familiar.');}};
  void refresh();const timer=window.setInterval(()=>void refresh(),30000);const update=()=>void refresh();window.addEventListener('pappy-saved',update);window.addEventListener('focus',update);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener('pappy-saved',update);window.removeEventListener('focus',update);};
 },[month,enabled,api]);return {items,error};
}
export function FamilyCareBadge({items}:{items:FamilyCare[]}){
 if(!items.length)return null;
 return <div className="calendar-family-care">{items.map(item=><span key={item.childId} title={`${item.childName} con ${item.parentName}`} aria-label={`${item.childName} con ${item.parentName}`}><ProfileAvatar src={item.photoURL} name={item.parentName}/><span>{item.childName} con {item.parentName}</span></span>)}</div>;
}
