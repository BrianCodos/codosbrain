import {NavigationShortcuts,PinView,type ShortcutsModel} from './recent-links.tsx';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Brain,Menu,X,LayoutGrid,MessageSquare,ChevronRight,LayoutDashboard,Inbox,Search} from 'lucide-react';
import {Button} from './ui.tsx';
import {ThemeToggle} from './theme.tsx';
import {LogoutButton} from './access.tsx';
import {sections,sectionLabel,SectionIcon,contextual,PageIcon,type Section} from './navigation.tsx';

export function useMobileViewport(){
 const [mobile,setMobile]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width: 700px)').matches);
 useEffect(()=>{const query=window.matchMedia('(max-width: 700px)');const update=()=>setMobile(query.matches);query.addEventListener('change',update);update();return()=>query.removeEventListener('change',update);},[]);
 useEffect(()=>{if(!mobile)return;const viewport=window.visualViewport;const update=()=>{if(!viewport||viewport.scale===1)document.documentElement.style.setProperty('--mobile-viewport-height',(viewport?.height??window.innerHeight)+'px');};update();viewport?.addEventListener('resize',update);window.addEventListener('resize',update);return()=>{viewport?.removeEventListener('resize',update);window.removeEventListener('resize',update);document.documentElement.style.removeProperty('--mobile-viewport-height');};},[mobile]);
 return mobile;
}

export function MobileBottomNav({active,onNavigate}:{active:string;onNavigate:(page:string)=>void}){
 return <nav className="mobile-bottom-nav" aria-label="Navegación inferior">{[
  {name:'Resumen',Icon:LayoutDashboard},{name:'Conversación',Icon:MessageSquare},
 ].map(({name,Icon})=><Button key={name} variant="ghost" aria-label={name} aria-current={active===name?'page':undefined} onClick={()=>onNavigate(name)}><Icon aria-hidden="true"/><span>{name}</span></Button>)}</nav>;
}

export function MobileHeader({notifications,shortcuts,chat,section,page,onChat,onApp,onNavigate,searchOpen,onSearch}:{searchOpen:boolean;onSearch:()=>void;notifications?:ReactNode;shortcuts?:ShortcutsModel;chat:boolean;section:Section;page:string;onChat:()=>void;onApp:()=>void;onNavigate:(section:Section,page:string)=>void}){
 const [open,setOpen]=useState(false);const trigger=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDialogElement>(null);
 const [expanded,setExpanded]=useState<Section|null>(null);
 const close=()=>{dialog.current?.close();setOpen(false);trigger.current?.focus();};
 useEffect(()=>{if(open)dialog.current?.showModal();},[open]);
 return <>
  <header className="mobile-header">
   <Button ref={trigger} variant="ghost" iconOnly aria-label="Abrir menú" aria-haspopup="dialog" aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>setOpen(true)}><Menu aria-hidden="true"/></Button>
   <div className="mobile-brand"><Brain aria-hidden="true"/><span>{chat?'CodosBrain':sectionLabel(section)}</span></div>
   <Button variant="ghost" iconOnly aria-label={searchOpen?"Cerrar búsqueda":"Abrir búsqueda"} aria-expanded={searchOpen} aria-controls="mobile-search" onClick={onSearch}>{searchOpen?<X aria-hidden="true"/>:<Search aria-hidden="true"/>}</Button>
   {notifications}
   <Button variant="secondary" className="mobile-mode-switch" icon={chat?<LayoutGrid/>:<MessageSquare/>} aria-label={chat?'Ir a la app':'Volver al chat'} onClick={chat?onApp:onChat}>{chat?'App':'Chat'}</Button>
  </header>
  {open&&<dialog id="mobile-navigation" ref={dialog} className="mobile-navigation" aria-label="Navegación de la app" onCancel={event=>{event.preventDefault();close();}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();close();}}} onClick={event=>{if(event.target===event.currentTarget)close();}}>
   <div className="mobile-navigation-body">
    <header><span className="mobile-brand"><Brain aria-hidden="true"/>CodosBrain</span><Button variant="ghost" iconOnly aria-label="Cerrar menú" onClick={close}><X/></Button></header>
    <Button variant="secondary" className="mobile-chat-link" icon={<MessageSquare/>} onClick={()=>{close();onChat();}}>Volver al chat</Button>
    <p className="eyebrow">TU ESPACIO</p>
    <nav aria-label="Navegación principal">{sections.map((destination,index)=><div key={destination} className="mobile-nav-section">
      <Button variant="ghost" aria-expanded={expanded===destination} aria-controls={'mobile-submenu-'+index} onClick={()=>setExpanded(previous=>previous===destination?null:destination)}><SectionIcon section={destination}/><span>{sectionLabel(destination)}</span><ChevronRight className="mobile-nav-chevron" aria-hidden="true"/></Button>
      {expanded===destination&&<div id={'mobile-submenu-'+index} className="mobile-submenu" role="group" aria-label={'Opciones de '+sectionLabel(destination)}>{contextual[destination].map(targetPage=><Button variant="ghost" key={targetPage} aria-current={(!chat&&section===destination&&page===targetPage)||(chat&&destination==='Mi espacio'&&targetPage==='Conversación')?'page':undefined} onClick={()=>{close();onNavigate(destination,targetPage);}}><PageIcon page={targetPage}/><span>{targetPage}</span></Button>)}</div>}
    </div>)}</nav>
    {shortcuts&&<><PinView model={shortcuts} showLabel/><NavigationShortcuts model={shortcuts} onNavigate={(target,targetPage)=>{close();onNavigate(target,targetPage);}}/></>}
    <footer><ThemeToggle/><LogoutButton/></footer>
   </div>
  </dialog>}
 </>;
}

