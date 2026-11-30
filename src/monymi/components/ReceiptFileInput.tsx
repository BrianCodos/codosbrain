import React, { useRef } from 'react';
import { Paperclip, X } from 'lucide-react';
import { useNotify } from '../contexts/NotificationContext.tsx';
import { ExpenseReceipt } from '../types.ts';

interface ReceiptFileInputProps {
    file: File | null;
    onChange: (file: File | null) => void;
    /** Soporte ya guardado (modo edición) - se muestra con un link para verlo y un botón para quitarlo, en vez del picker vacío. */
    existingReceipt?: ExpenseReceipt | null;
    /** Se llama cuando el usuario quita el soporte existente sin reemplazarlo por uno nuevo. */
    onRemoveExisting?: () => void;
}


export const ReceiptFileInput: React.FC<ReceiptFileInputProps> = () => (
  <p className="text-xs text-slate-400">Adjuntos: no disponibles en esta versión local.</p>
);
