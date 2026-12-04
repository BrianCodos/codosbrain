import { useEffect, useRef, useState } from 'react';
import { TrendingUp, Pin, PinOff } from 'lucide-react';
import { contextual, sectionLabel, type Section } from './navigation.tsx';
import { Button, NavItem } from './ui.tsx';

export type View = {section:Section;page:string};
type Visit = View & {count:number;last:number};
type Stored = {visits:Visit[];pins:View[]};
const storageKey='codosbrain.navigation-shortcuts.v2';
const key=(view:View)=>view.section+':'+view.page;
const label=(view:View)=>`${view.page} · ${sectionLabel(view.section)}`;
const valid=(value:unknown):value is View=>!!value&&typeof value==='object'&&'section' in value&&typeof value.section==='string'&&Object.hasOwn(contextual,value.section)&&'page' in value&&(contextual[value.section as Section] as readonly unknown[]).includes(value.page);
const chat=(view:View)=>view.page==='Conversación'||view.page==='Conversaciones';
function unique<T extends View>(values:T[]):T[]{return values.filter((v,i)=>values.findIndex(other=>key(other)===key(v))===i);}
function read():Stored {
 try {
  const value=JSON.parse(window.localStorage.getItem(storageKey)??'{}');
  return {
   visits:unique((Array.isArray(value?.visits)?value.visits:[]).filter((v:unknown):v is Visit=>valid(v)&&!chat(v)&&'count' in v&&Number.isSafeInteger(v.count)&&Number(v.count)>0&&'last' in v&&Number.isSafeInteger(v.last)&&Number(v.last)>=0)),
   pins:unique<View>((Array.isArray(value?.pins)?value.pins:[]).filter(valid)).slice(0,5),
  };
 }catch{return {visits:[],pins:[]};}
}
/** Count actual route transitions, never renders. Ranking is deterministic and local; no AI. */
export function useNavigationShortcuts(current:View){
 const [stored,setStored]=useState(read);
 const [message,setMessage]=useState('');
 const previous=useRef('');
 useEffect(()=>{
  const id=key(current);
  if(previous.current===id)return;
  previous.current=id;setMessage('');
  if(!valid(current)||chat(current))return;
  setStored(state=>{
   const old=state.visits.find(v=>key(v)===id);
   const last=Math.max(0,...state.visits.map(v=>v.last))+1;
   return {...state,visits:[...state.visits.filter(v=>key(v)!==id),{...current,count:Math.min(Number.MAX_SAFE_INTEGER,(old?.count??0)+1),last}]};
  });
 },[current.section,current.page]);
 useEffect(()=>{try{window.localStorage.setItem(storageKey,JSON.stringify(stored));}catch{/* Usable in memory when browser storage is unavailable. */}},[stored]);
 const pinned=stored.pins.some(v=>key(v)===key(current));
 const unpin=(view:View)=>{setStored(state=>({...state,pins:state.pins.filter(v=>key(v)!==key(view))}));setMessage('');};
 const toggle=()=>{
  if(pinned){unpin(current);return;}
  if(stored.pins.length>=5){setMessage('Ya tienes 5 vistas fijadas. Desfija una para añadir esta vista.');return;}
  if(valid(current))setStored(state=>state.pins.length>=5||state.pins.some(v=>key(v)===key(current))?state:{...state,pins:[...state.pins,current]});
  setMessage('');
 };
 const frequent=[...stored.visits].sort((a,b)=>b.count-a.count||b.last-a.last||key(a).localeCompare(key(b))).slice(0,3);
 return {current,pins:stored.pins,frequent,pinned,toggle,unpin,message};
}
export type ShortcutsModel=ReturnType<typeof useNavigationShortcuts>;
export function PinView({model,disabled=false,showLabel=false}:{model:ShortcutsModel;disabled?:boolean;showLabel?:boolean}){
 return <Button variant="ghost" size="sm" iconOnly={!showLabel} disabled={disabled} aria-label={model.pinned?'Desfijar esta vista':'Fijar esta vista'} title={model.pinned?'Desfijar esta vista':'Fijar esta vista'} aria-pressed={model.pinned} onClick={model.toggle}>{model.pinned?<PinOff size={16}/>:<Pin size={16}/>} {showLabel&&`${model.pinned?'Desfijar':'Fijar'} ${model.current.page}`}</Button>;
}
export function NavigationShortcuts({model,onNavigate,disabled=false}:{model:ShortcutsModel;onNavigate:(section:Section,page:string)=>void;disabled?:boolean}){
 const link=(view:View)=><NavItem className="shortcut-link" disabled={disabled} aria-label={label(view)} onClick={()=>onNavigate(view.section,view.page)}><span>{view.page}</span><small>{sectionLabel(view.section)}</small></NavItem>;
 return <>
  <section className="recent-links pinned-links" aria-label="Vistas fijadas">
   <h2><Pin size={14} aria-hidden="true"/>Fijados <span>{model.pins.length}/5</span></h2>
   <nav aria-label="Vistas fijadas">{model.pins.map(view=><div className="shortcut-row" key={key(view)}>{link(view)}<Button variant="ghost" size="sm" iconOnly disabled={disabled} aria-label={'Desfijar '+label(view)} title={'Desfijar '+label(view)} onClick={()=>model.unpin(view)}><PinOff size={14}/></Button></div>)}</nav>
   {!model.pins.length&&<p>Usa la chincheta junto al título para fijar una vista.</p>}
   {model.message&&<p role="status">{model.message}</p>}
  </section>
  <section className="recent-links" aria-label="Más visitados">
   <h2><TrendingUp size={14} aria-hidden="true"/>Más visitados</h2>
   <nav aria-label="Vistas más visitadas">{model.frequent.map(view=><div key={key(view)}>{link(view)}</div>)}</nav>
   {!model.frequent.length&&<p>Las vistas que visites aparecerán aquí.</p>}
  </section>
 </>;
}
