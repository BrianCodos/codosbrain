import {useEffect,useState} from 'react';
import {Save,RefreshCw} from 'lucide-react';
import {Field,InputControl,SelectControl,TextareaControl} from './form-controls.tsx';
import {Button,Surface} from './ui.tsx';
import {PageToolbar} from './page-toolbar.tsx';
import {LoadingState} from './loading.tsx';
import {request} from './api.ts';
import {healthFields,bloodTypes,type HealthField,type HealthProfile} from '../shared/health-profile.ts';
const groups:{title:string;fields:HealthField[]}[]=[
 {title:'Cobertura y atención',fields:['eps','epsPhone','clinic','clinicPhone']},
 {title:'Datos de contacto',fields:['phone','address']},
 {title:'Contacto de emergencia',fields:['emergencyName','emergencyRelationship','emergencyPhone','emergencyAddress']},
 {title:'Información médica',fields:['bloodType','allergies','medications','conditions','notes']}
];
export function HealthInfo({api=request}:{api?:typeof request}){
 const [profile,setProfile]=useState<HealthProfile|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;api<HealthProfile>('/health-profile').then(data=>{if(active)setProfile(data);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api]);
 const reload=async()=>{setBusy(true);setError('');setNotice('');try{setProfile(await api<HealthProfile>('/health-profile'));}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const update=(key:HealthField,value:string)=>{setProfile(old=>old?{...old,[key]:value}:old);setNotice('');};
 return <section className="health-info" aria-label="Info de salud"><PageToolbar label="Info médica" context={profile?.updatedAt?'Actualizado '+new Date(profile.updatedAt).toLocaleDateString('es-CO'):undefined}><Button type="submit" form="health-info-form" icon={<Save/>} busy={busy} disabled={!profile}>Guardar información</Button></PageToolbar>
 {error&&<p role="alert" className="error">{error} <Button variant="ghost" icon={<RefreshCw/>} disabled={busy} onClick={()=>void reload()}>Recargar información</Button></p>}{notice&&<p role="status" className="notice">{notice}</p>}
 {!profile&&!error&&<LoadingState label="Cargando información médica…"/>}
 {profile&&<form id="health-info-form" aria-label="Información médica" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{setProfile(await api<HealthProfile>('/health-profile',profile));setNotice('Información médica guardada.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
 <fieldset disabled={busy} className="health-info-groups">{groups.map(group=><Surface key={group.title}><h2>{group.title}</h2><div className="health-info-fields">{group.fields.map(key=>{const long=['allergies','medications','conditions','notes'].includes(key);return <Field key={key} label={healthFields[key]} className={long?'health-info-wide':''}>{binding=>key==='bloodType'?<SelectControl {...binding} value={profile[key]} onChange={e=>update(key,e.target.value)}>{bloodTypes.map(type=><option key={type} value={type}>{type||'Sin especificar'}</option>)}</SelectControl>:long?<TextareaControl {...binding} value={profile[key]} maxLength={4000} rows={3} onChange={e=>update(key,e.target.value)}/>:<InputControl {...binding} type={key.toLowerCase().includes('phone')?'tel':'text'} value={profile[key]} maxLength={200} autoComplete="off" onChange={e=>update(key,e.target.value)}/>}</Field>;})}</div></Surface>)}</fieldset></form>}
 </section>;
}
