import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { contextual, sectionLabel, type Section } from './navigation.tsx';
import { Button } from './ui.tsx';

type Visit={section:Section;page:string};
const storageKey='codosbrain.recent-views.v1';
function readVisits():Visit[] {
  try {
    const value=JSON.parse(window.localStorage.getItem(storageKey)??'[]');
    return Array.isArray(value)?value.filter((v:any)=>v&&typeof v.section==='string'&&Object.hasOwn(contextual,v.section)&&(contextual[v.section as Section] as readonly string[]).includes(v.page)).slice(0,7):[];
  }catch{return [];}
}
export function RecentLinks({section,page,onNavigate,disabled=false}:{section:Section;page:string;onNavigate:(section:Section,page:string)=>void;disabled?:boolean}) {
  const [visits,setVisits]=useState(readVisits);
  useEffect(()=>{
    setVisits(previous=>{
      const next=[{section,page},...previous.filter(v=>v.section!==section||v.page!==page)].slice(0,7);
      try{window.localStorage.setItem(storageKey,JSON.stringify(next));}catch{/* Navigation still works without browser storage. */}
      return next;
    });
  },[section,page]);
  const recent=visits.filter(v=>v.section!==section||v.page!==page).slice(0,6);
  return <section className="recent-links" aria-label="Links recientes">
    <h2><History size={14} aria-hidden="true"/>Links recientes</h2>
    <nav aria-label="Vistas recientes">
      {recent.map(v=><Button key={v.section+':'+v.page} variant="ghost" disabled={disabled} aria-label={`${v.page} · ${sectionLabel(v.section)}`} onClick={()=>onNavigate(v.section,v.page)}>
        <span>{v.page}</span><small>{sectionLabel(v.section)}</small>
      </Button>)}
      {!recent.length&&<p>Las vistas que visites aparecerán aquí.</p>}
    </nav>
  </section>;
}
