import {SelectControl} from './form-controls.tsx';
import { useState } from 'react';
import { Button } from './ui.tsx';
import type { Child, User } from './pappy/types.ts';

/** Display fallback only: never stored as a person's actual photograph. */
export function ProfileAvatar({src,name}:{src?:string;name:string}) {
 const [failed,setFailed]=useState('');
 const image=src&&failed!==src?src:'/avatars/caregiver-example.jpg';
 return <img className="ui-profile-avatar" src={image} alt={`Foto de ${name}`} onError={()=>setFailed(src??'')} width={32} height={32}/>;
}
export function FamilyPicker({children,selected,parents,actor,onProfile,onActor}:{children:Child[];selected:string;parents:User[];actor:string;onProfile:(id:string)=>void;onActor:(id:string)=>void}) {
 return <div className="family-picker">
  {children.length>0&&<label className="family-profile-selector"><span>Perfil</span><SelectControl aria-label="Perfil familiar" value={selected} onChange={e=>onProfile(e.target.value)}>{children.map(child=><option key={child.id} value={child.id}>{child.name}</option>)}</SelectControl></label>}
  {parents.length>0&&<div className="family-actors" role="group" aria-label="Registrar como"><span className="family-picker-label">Registrar como</span><div className="family-actor-options">{parents.map(parent=><Button key={parent.uid} variant="ghost" className="family-actor" aria-label={`Registrar como ${parent.displayName}`} aria-pressed={actor===parent.uid} onClick={()=>onActor(parent.uid)}><ProfileAvatar src={parent.photoURL} name={parent.displayName}/><span>{parent.displayName}</span></Button>)}</div></div>}
 </div>;
}
