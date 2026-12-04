import {useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ReactNode, type Ref} from 'react';

/** Interaction atom for Button/NavItem and specialized calendar/table controls. */
export function ActionControl(props:ButtonHTMLAttributes<HTMLButtonElement>&{ref?:Ref<HTMLButtonElement>}) {
  return <button {...props}/>;
}

/** Atoms keep the native form/keyboard contract. Domain components own their values. */
export function InputControl({className='', ...props}:InputHTMLAttributes<HTMLInputElement>&{ref?:Ref<HTMLInputElement>}) {
  return <input {...props} className={`ui-control ${className}`}/>;
}
export function SelectControl({className='', ...props}:SelectHTMLAttributes<HTMLSelectElement>&{ref?:Ref<HTMLSelectElement>}) {
  return <select {...props} className={`ui-control ${className}`}/>;
}
export function TextareaControl({className='', ...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&{ref?:Ref<HTMLTextAreaElement>}) {
  return <textarea {...props} className={`ui-control ${className}`}/>;
}
type FieldBinding={id:string;'aria-describedby'?:string;'aria-invalid'?:true};
/** Molecule: one accessible label and a stable description/error association. */
export function Field({id:provided,label,hint,error,className='',children}:{id?:string;label?:ReactNode;hint?:ReactNode;error?:ReactNode;className?:string;children:(binding:FieldBinding)=>ReactNode}) {
  const generated=useId(), id=provided??generated;
  const described=[hint&&`${id}-hint`,error&&`${id}-error`].filter(Boolean).join(' ')||undefined;
  return <div className={`ui-form-field ${className}`}>
    {label&&<label htmlFor={id}>{label}</label>}
    {children({id,'aria-describedby':described,'aria-invalid':error?true:undefined})}
    {hint&&<small id={`${id}-hint`}>{hint}</small>}
    {error&&<small id={`${id}-error`} className="ui-field-error">{error}</small>}
  </div>;
}
