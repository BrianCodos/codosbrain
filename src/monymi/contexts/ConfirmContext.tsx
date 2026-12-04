import {ActionControl} from '../../form-controls.tsx';
import React, { createContext, useContext, useRef, useState, useEffect } from 'react';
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
        <ActionControl ref={cancel} className="px-4 py-2 rounded-xl bg-slate-800" onClick={() => finish(false)}>{options.cancelText ?? 'Cancelar'}</ActionControl>
        <ActionControl className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950" onClick={() => finish(true)}>{options.confirmText ?? 'Aceptar'}</ActionControl>
      </div>
    </dialog>}
  </Context.Provider>;
}
