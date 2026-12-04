import { useCallback, useState, type ReactNode } from 'react';
import { Button } from './ui.tsx';
import { Reminders } from './reminders.tsx';
import { request } from './api.ts';

/** One destination for bill events and financial obligations, preserving both stores. */
export function PaymentsWorkspace({ renderObligations, onBusy, onOpenBilling, api = request }: {
  renderObligations: (controls: ReactNode) => ReactNode;
  onOpenBilling?:()=>void; onBusy?: (busy: boolean) => void; api?: typeof request;
}) {
  const [view, setView] = useState<'Facturas' | 'Obligaciones'>('Facturas');
  const [busy, setBusy] = useState(false);
  const reportBusy = useCallback((value: boolean) => { setBusy(value); onBusy?.(value); }, [onBusy]);
  const controls = <div role="group" aria-label="Tipo de agenda de pagos" className="payment-view-switch">
    {(['Facturas', 'Obligaciones'] as const).map(option => <Button key={option} variant="ghost" disabled={busy} aria-pressed={view === option} onClick={() => setView(option)}>{option}</Button>)}
  </div>;
  return view === 'Facturas'
    ? <Reminders onOpenBilling={onOpenBilling} page="Pago de facturas" initialView="calendar" toolbarActions={controls} onBusy={reportBusy} api={api} />
    : <>{renderObligations(controls)}</>;
}
