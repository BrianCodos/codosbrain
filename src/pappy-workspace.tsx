import {ClinicalHistoryView} from './clinical-history.tsx';
import {InputControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import {FamilyLoading} from './family-loading.tsx';
import './pappy/date-locale.ts';
import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Users, Archive, RefreshCw } from 'lucide-react';
import { Button, Surface, EmptyState } from './ui.tsx';
import { PageToolbar, ToolbarAction } from './page-toolbar.tsx';
import { request } from './api.ts';
import { collection, db, onSnapshot, commit, getDoc, doc, setDoc, reportError } from './pappy/local-db.ts';
import type { PappyRecord } from '../server/pappy.ts';
import type { Child, User } from './pappy/types.ts';
import { DashboardOverview } from './pappy/components/DashboardOverview.tsx';
import { ProfileView } from './pappy/components/ProfileView.tsx';
import { CalendarView } from './pappy/components/CalendarView.tsx';
import { MedicalView } from './pappy/components/MedicalView.tsx';
import { MealsView } from './pappy/components/MealsView.tsx';
import { RemindersView } from './pappy/components/RemindersView.tsx';
import { DocumentsView } from './pappy/components/DocumentsView.tsx';
import { AgreementsView } from './pappy/components/AgreementsView.tsx';
import { PappyForm } from './pappy/controls.tsx';
import { PappyButton } from './pappy/controls.tsx';
import { FamilyPicker } from './family-picker.tsx';

const pages: Record<string,string> = {overview:'Resumen',profile:'Perfil',calendar:'Calendario',medical:'Salud',meals:'Comidas',reminders:'Recordatorios',documents:'Documentos',agreements:'Acuerdos',contacts:'Contactos',settings:'Configuración'};
export function PappyWorkspace({page,onNavigate}:{page:string;onNavigate:(page:string)=>void}) {
  const [children,setChildren]=useState<Child[]>([]),[users,setUsers]=useState<User[]>([]);
  const [selected,setSelected]=useState(()=>localStorage.getItem('codosbrain:pappy:child')??'');
  const [actor,setActor]=useState(''),[creating,setCreating]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [ids,setIds]=useState(()=>[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()]);
  useEffect(()=>{
    const onError=(e:Event)=>setError((e as CustomEvent).detail);
    window.addEventListener('pappy-error',onError);
    const onSuccess=()=>setError('');window.addEventListener('pappy-saved',onSuccess);
    const offChildren=onSnapshot(collection(db,'children'),snap=>{setChildren(snap.docs.map(d=>({id:d.id,...d.data()} as Child)));setLoading(false);},e=>{reportError(e);setLoading(false);});
    const offUsers=onSnapshot(collection(db,'users'),snap=>setUsers(snap.docs.map(d=>d.data() as User)));
    return ()=>{offChildren();offUsers();window.removeEventListener('pappy-error',onError);window.removeEventListener('pappy-saved',onSuccess);};
  },[]);
  const child=children.find(c=>c.id===selected)??children[0];
  const parents=(child?.parentIds??[]).map(id=>users.find(u=>u.uid===id)).filter((u):u is User=>!!u);
  const currentUser=parents.find(u=>u.uid===actor)??parents[0];
  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError('');const form=new FormData(event.currentTarget);
    try {
      const parentNames=[String(form.get('first')??'').trim(),String(form.get('second')??'').trim()].filter(Boolean);
      const parentIds=parentNames.map((_,i)=>ids[i+1]);
      const saved=await commit([...parentNames.map((name,i)=>({path:'users/'+parentIds[i],action:'set' as const,version:0,data:{uid:parentIds[i],displayName:name,email:'',photoURL:''}})),
        {path:'children/'+ids[0],action:'set',version:0,data:{name:String(form.get('name')??'').trim(),parentIds}}]);
      const savedChild=saved.find(row=>row.path.startsWith('children/'))!;
      setSelected(savedChild.id);localStorage.setItem('codosbrain:pappy:child',savedChild.id);setCreating(false);setIds([crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()]);
    } catch(e){reportError(e);}
  }
  const selecting=<PageToolbar label="Hijos" context={page==='Historia clínica'?undefined:"Familia y cuidado compartido"}>
    <FamilyPicker children={children} selected={child?.id??''} parents={page==='Historia clínica'?[]:parents} actor={currentUser?.uid??''} onProfile={id=>{setSelected(id);setActor('');localStorage.setItem('codosbrain:pappy:child',id);setError('');}} onActor={id=>{setActor(id);setError('');}}/>
    <ToolbarAction label="Nuevo perfil" icon={<Plus/>} onClick={()=>{setCreating(true);setError('');}} />
  </PageToolbar>;
  return <div className="pappy-app">{selecting}{error&&<div role="alert" className="error">{error}<Button variant="ghost" onClick={()=>setError('')}>Cerrar aviso</Button></div>}
    {loading?<LoadingState variant="page" label="Cargando familia…"/>:creating||!child?<Surface className="pappy-onboarding"><Users size={30}/><h2>Un espacio para su cuidado</h2><p>Organiza los días, su salud y los acuerdos de la familia.</p>
      <PappyForm aria-label="Crear perfil familiar" onSubmit={create} className="pappy-create-form">
        <label>Nombre de tu hija o hijo<InputControl name="name" required maxLength={200}/></label>
        <label>Primer responsable<InputControl name="first" required maxLength={200}/></label>
        <label>Segundo responsable<InputControl name="second" maxLength={200}/></label>
        <div className="quick-actions"><Button type="submit">Crear perfil</Button>{children.length>0&&<Button type="button" variant="secondary" onClick={()=>setCreating(false)}>Cancelar</Button>}</div>
      </PappyForm></Surface>:currentUser?<FamilyLoading key={child.id+':'+currentUser.uid+':'+page}>
      {page==='Resumen'&&<DashboardOverview childId={child.id!} parentIds={child.parentIds} currentUser={currentUser} setActiveTab={tab=>onNavigate(pages[tab]??'Resumen')}/>}
      {page==='Perfil'&&<ProfileView child={child}/>}
      {page==='Calendario'&&<CalendarView childId={child.id!} parentIds={child.parentIds} currentUser={currentUser}/>}
      {page==='Historia clínica'&&<ClinicalHistoryView key={child.id} subject={'child:'+child.id} name={child.name}/>}
      {page==='Salud'&&<MedicalView childId={child.id!} parentIds={child.parentIds} currentUser={currentUser}/>}
      {page==='Comidas'&&<MealsView childId={child.id!} currentUser={currentUser}/>}
      {page==='Recordatorios'&&<RemindersView childId={child.id!} currentUser={currentUser}/>}
      {page==='Documentos'&&<DocumentsView childId={child.id!} currentUser={currentUser}/>}
      {page==='Acuerdos'&&<AgreementsView childId={child.id!} parentIds={child.parentIds} currentUser={currentUser}/>}
      {page==='Contactos'&&<Contacts childId={child.id!} actor={currentUser.uid}/>}
      {page==='Archivados'&&<Archived childId={child.id!}/>}
      {page==='Configuración'&&<FamilySettings child={child} parents={parents}/>}
    </FamilyLoading>:<LoadingState variant="form" label="Cargando responsables…"/>}
  </div>;
}
function FamilySettings({child,parents}:{child:Child;parents:User[]}) {
  async function remove(parent:User) {
    if(parent.uid===child.parentIds[0] || !window.confirm('¿Retirar este responsable del perfil y quitar sus asignaciones del calendario? Sus registros e historial se conservarán.'))return;
    const saved=await request<PappyRecord>('/pappy/record?path='+encodeURIComponent('children/'+child.id));
    const days=await request<PappyRecord[]>('/pappy/records?path='+encodeURIComponent(`children/${child.id}/days`));
    await commit([{path:saved.path,version:saved.version,action:'set',data:{parentIds:saved.data.parentIds.filter((id:string)=>id!==parent.uid)}},...days.filter(day=>day.data.assignedTo===parent.uid).map(day=>({path:day.path,version:day.version,action:'set' as const,data:{assignedTo:null}}))]);
  }
  async function rename(e:FormEvent<HTMLFormElement>,parent:User){e.preventDefault();const displayName=String(new FormData(e.currentTarget).get('name'));await setDoc(doc(db,'users',parent.uid),{displayName});}
  async function add(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const name=String(new FormData(form).get('name'));const uid=crypto.randomUUID();const saved=await request<PappyRecord>('/pappy/record?path='+encodeURIComponent('children/'+child.id));await commit([{path:'users/'+uid,action:'set',version:0,data:{uid,displayName:name,email:'',photoURL:''}},{path:'children/'+child.id,action:'set',version:saved.version,data:{parentIds:[...child.parentIds,uid]}}]);form.reset();}
  return <Surface className="pappy-settings"><h2>Responsables</h2><p>Los perfiles son locales. «Registrar como» indica a quién atribuyes una acción; no verifica identidad ni envía una solicitud al otro responsable.</p>
    {parents.map(parent=><PappyForm className="pappy-parent-form" key={parent.uid} onSubmit={e=>rename(e,parent)}><label>Nombre del responsable<InputControl name="name" defaultValue={parent.displayName} required maxLength={200}/></label><Button type="submit" variant="secondary">Guardar nombre</Button>{parent.uid!==child.parentIds[0]&&<PappyButton type="button" onClick={()=>remove(parent)}>Retirar responsable</PappyButton>}</PappyForm>)}
    {parents.length<8&&<PappyForm className="pappy-parent-form" onSubmit={add}><label>Añadir responsable<InputControl name="name" required maxLength={200}/></label><Button type="submit">Añadir</Button></PappyForm>}
    <h3>Almacenamiento</h3><p>Perfiles, documentos y cambios se guardan en la base local de CodosBrain. Los archivos admiten imágenes y PDF de hasta 800 KB. No hay sincronización ni invitaciones remotas.</p>
    <p>Las acciones de archivo son recuperables desde Archivados. Los acuerdos aceptados conservan su contenido y permiten añadir anexos.</p>
  </Surface>;
}
function Archived({childId}:{childId:string}) {
  const [rows,setRows]=useState<PappyRecord[]>([]),[ready,setReady]=useState(false);
  async function refresh(){setRows(await request<PappyRecord[]>('/pappy/archived?childId='+encodeURIComponent(childId)));}
  useEffect(()=>{void refresh().catch(reportError).finally(()=>setReady(true));},[childId]);
  if(!ready)return <LoadingState label="Cargando archivados…"/>;
  return <section><PageToolbar label="Archivados"><ToolbarAction label="Actualizar" icon={<RefreshCw/>} onClick={()=>void refresh().catch(reportError)}/></PageToolbar>{rows.length===0?<EmptyState title="No hay registros archivados" icon={<Archive/>}/>:rows.map(row=><Surface key={row.path} className="pappy-archive-row"><div><strong>{row.data.title??row.data.name??row.data.description??row.id}</strong><p>{row.path.split('/')[2]}</p></div><Button variant="secondary" onClick={async()=>{try{await commit([{path:row.path,action:'restore',version:row.version}]);await refresh();}catch(e){reportError(e);}}}>Restaurar</Button></Surface>)}</section>;
}
function Contacts({childId,actor}:{childId:string;actor:string}) {
  const [rows,setRows]=useState<PappyRecord[]>([]),[editing,setEditing]=useState<PappyRecord|null|undefined>();
  const [id,setId]=useState(()=>crypto.randomUUID());
  useEffect(()=>onSnapshot(collection(db,`children/${childId}/contacts`),()=>{void request<PappyRecord[]>('/pappy/records?path='+encodeURIComponent(`children/${childId}/contacts`)).then(setRows).catch(reportError);}),[childId]);
  async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));await commit([{path:editing?.path??`children/${childId}/contacts/${id}`,version:editing?.version??0,action:'set',data:{...data,createdBy:actor}}]);setEditing(undefined);}
  return <section><PageToolbar label="Contactos"><ToolbarAction label="Nuevo contacto" icon={<Plus/>} onClick={()=>{setId(crypto.randomUUID());setEditing(null);}}/></PageToolbar>
    {editing!==undefined&&<Surface><PappyForm key={editing?.id??'new'} onSubmit={save} className="pappy-create-form">{[['name','Nombre'],['role','Relación'],['phone','Teléfono'],['email','Correo'],['notes','Notas']].map(([name,label])=><label key={name}>{label}<InputControl name={name} defaultValue={editing?.data[name]??''} required={name==='name'}/></label>)}<div className="quick-actions"><Button type="submit">Guardar contacto</Button><Button type="button" variant="secondary" onClick={()=>setEditing(undefined)}>Cancelar</Button></div></PappyForm></Surface>}
    {rows.length===0?<EmptyState title="Sin contactos registrados"/>:<div className="ui-card-grid">{rows.map(row=><Surface key={row.path}><h3>{row.data.name}</h3><p>{row.data.role}</p><p>{row.data.phone} {row.data.email}</p><p>{row.data.notes}</p><div className="quick-actions"><Button variant="secondary" onClick={()=>setEditing(row)}>Editar</Button><Button variant="ghost" onClick={async()=>{try{await commit([{path:row.path,action:'archive',version:row.version}]);}catch(e){reportError(e);}}}>Archivar</Button></div></Surface>)}</div>}
  </section>;
}
