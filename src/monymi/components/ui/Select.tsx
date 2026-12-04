import type React from 'react';
import {Field, SelectControl} from '../../../form-controls.tsx';
interface Props extends React.SelectHTMLAttributes<HTMLSelectElement> { label?:string; icon?:React.ReactNode; error?:string }
/** Compatibility adapter: composition and field styling belong to the shared system. */
export function Select({label,icon,error,className='',...props}:Props) {
 return <Field id={props.id} label={label} error={error} className={className}>{binding=><div className="ui-field-control" data-has-icon={!!icon||undefined}>
  {icon&&<span className="ui-field-icon" aria-hidden="true">{icon}</span>}
  <SelectControl {...props} id={binding.id} className="ui-field" aria-invalid={binding['aria-invalid']??props['aria-invalid']} aria-describedby={[props['aria-describedby'],binding['aria-describedby']].filter(Boolean).join(' ')||undefined}/>
 </div>}</Field>;
}
