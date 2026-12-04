import {InputControl} from '../../form-controls.tsx';
import React, { useRef } from 'react';
import { Paperclip, X } from 'lucide-react';
import { useNotify } from '../contexts/NotificationContext.tsx';
import { ExpenseReceipt } from '../types.ts';
import {Button} from '../../ui.tsx';
import {attachmentAccept} from '../../../shared/file-formats.ts';

interface ReceiptFileInputProps {
    file: File | null;
    onChange: (file: File | null) => void;
    /** Soporte ya guardado (modo edición) - se muestra con un link para verlo y un botón para quitarlo, en vez del picker vacío. */
    existingReceipt?: ExpenseReceipt | null;
    /** Se llama cuando el usuario quita el soporte existente sin reemplazarlo por uno nuevo. */
    onRemoveExisting?: () => void;
}


export const ReceiptFileInput: React.FC<ReceiptFileInputProps> = ({file,onChange,existingReceipt,onRemoveExisting}) => (
  <div className="expense-receipt-input"><label>Soporte del gasto<InputControl type="file" accept={attachmentAccept} onChange={e=>onChange(e.target.files?.[0]??null)}/></label>
    <small>Hasta 6 MB por archivo.</small>
    {file&&<span>{file.name}<Button type="button" variant="ghost" size="sm" onClick={()=>onChange(null)}>Quitar selección</Button></span>}
    {existingReceipt&&<span><a href={existingReceipt.url} download>Ver soporte: {existingReceipt.fileName}</a>{onRemoveExisting&&<Button type="button" variant="ghost" size="sm" onClick={onRemoveExisting}>Desvincular soportes</Button>}</span>}
  </div>
);
