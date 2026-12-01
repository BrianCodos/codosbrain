import { useState, useRef, useEffect, useId, Children, isValidElement, type ButtonHTMLAttributes, type FormHTMLAttributes } from 'react';
import { Button } from '../ui.tsx';
import { reportError } from './local-db.ts';
export function PappyButton({onClick,children,...props}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const [busy,setBusy]=useState(false); const lock=useRef(false);
  const primary = /(?:^| )bg-(?:blue|emerald|green|indigo)-(?:500|600|700)(?: |$)/.test(props.className??'');
  const nodes=Children.toArray(children),icon=nodes.length===1&&isValidElement(nodes[0])?(nodes[0].type as any).displayName:undefined;
  const labels:Record<string,string>={X:'Cerrar',Trash2:'Archivar',Circle:'Completar',CheckCircle2:'Marcar pendiente',ChevronLeft:'Anterior',ChevronRight:'Siguiente',ChevronDown:'Ver detalle',ChevronUp:'Cerrar detalle',Plus:'Añadir',Camera:'Añadir foto',Stethoscope:'Icono de salud',Eye:'Ver',Pill:'Icono de medicamento',Activity:'Icono de actividad',FileText:'Icono de documento',Heart:'Icono de salud'};
  const label=props['aria-label']??props.title??(icon?labels[icon]??icon:undefined);
  return <Button variant={primary?'primary':'ghost'} {...props} aria-label={label} busy={busy} type={props.type??(onClick?'button':'submit')} onClick={onClick ? async e=>{if(lock.current)return;lock.current=true;setBusy(true);try{await onClick?.(e);}catch(error){reportError(error);}finally{lock.current=false;setBusy(false);}} : undefined}>{children}</Button>;
}
export function PappyForm({onSubmit,children,...props}: FormHTMLAttributes<HTMLFormElement>) {
  const [busy,setBusy]=useState(false); const lock=useRef(false);
  const ref=useRef<HTMLFormElement>(null),id=useId();
  useEffect(()=>{ref.current?.querySelectorAll('label').forEach((label,index)=>{if(label.control)return;const sibling=label.nextElementSibling;const control=sibling?.matches('input,select,textarea')?sibling:sibling?.querySelector('input,select,textarea');if(control){control.id||=(id+'-'+index);label.htmlFor=control.id;}});});
  return <form {...props} aria-busy={busy} ref={ref} onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);try{await onSubmit?.(e);}catch(error){reportError(error);}finally{lock.current=false;setBusy(false);}}}><fieldset className="pappy-form-fields" disabled={busy}>{children}</fieldset></form>;
}

