import { readFileSync, writeFileSync } from 'node:fs';
const root = 'src/monymi/';
const edit = (p, f) => writeFileSync(root + p, f(readFileSync(root + p, 'utf8')));
edit('components/ReceiptFileInput.tsx', s => s.slice(0, s.indexOf('// Debe coincidir')) + `
export const ReceiptFileInput: React.FC<ReceiptFileInputProps> = () => (
  <p className="text-xs text-slate-400">Adjuntos: no disponibles en esta versión local.</p>
);
`);
edit('components/ExpenseHistoryCard.tsx', s => s.replace(') : onUploadReceipt && (', ') : false && ('));
// Adapt the original confirmation UI to native dialog focus containment + Escape.
writeFileSync(root + 'contexts/ConfirmContext.tsx', `import React, { createContext, useContext, useRef, useState, useEffect } from 'react';
interface ConfirmOptions { title: string; message: string; confirmText?: string; cancelText?: string; type?: 'danger' | 'warning' | 'info'; }
const Context = createContext<{ confirm: (options: ConfirmOptions) => Promise<boolean> } | null>(null);
export function useConfirm() { const context = useContext(Context); if (!context) throw Error('ConfirmProvider requerido'); return context; }
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolve = useRef<((value: boolean) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (options) { dialog.current?.showModal(); cancel.current?.focus(); } }, [options]);
  useEffect(() => () => { resolve.current?.(false); }, []);
  const finish = (value: boolean) => { dialog.current?.close(); resolve.current?.(value); resolve.current = null; setOptions(null); };
  return <Context.Provider value={{ confirm: opts => new Promise(done => { resolve.current?.(false); resolve.current = done; setOptions(opts); }) }}>
    {children}
    {options && <dialog ref={dialog} aria-labelledby="monymi-confirm-title" onCancel={e => { e.preventDefault(); finish(false); }}>
      <h2 id="monymi-confirm-title" className="text-xl font-bold mb-4">{options.title}</h2>
      <p className="text-sm text-slate-300 mb-6">{options.message}</p>
      <div className="flex justify-end gap-3">
        <button ref={cancel} className="px-4 py-2 rounded-xl bg-slate-800" onClick={() => finish(false)}>{options.cancelText ?? 'Cancelar'}</button>
        <button className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950" onClick={() => finish(true)}>{options.confirmText ?? 'Aceptar'}</button>
      </div>
    </dialog>}
  </Context.Provider>;
}
`);
