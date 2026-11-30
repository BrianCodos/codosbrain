import React, { useMemo } from 'react';
import type { GlobalBudget, MoneySource, ViewState, Reminder } from '../types.ts';
import { PageHeader } from './ui/PageHeader.tsx';
import { Button, Surface } from '../../ui.tsx';
import { MoneyMetric } from '../../money-metric.tsx';
import { BudgetPlan } from '../../budget-plan.tsx';
import { PaymentList, type PaymentItem } from '../../payment-list.tsx';
import { upcomingPreviewPayments } from '../../preview-payments.ts';
import { formatCurrency } from '../utils/format.ts';
import { computeTotalBalance } from '../utils/moneySources.ts';
import { getCurrentPaymentDueDate } from '../utils/paymentDueDate.ts';
import { ArrowUpRight, Plus } from 'lucide-react';

interface HomeViewProps {
  movements?: {id:string; concept:string; date:string; amountCop:string; kind:string}[];
  onOpenMovements?: () => void;
  debtRows: {id:string; creditor:string; concept:string; remaining:number}[];
  summary: {debtMetrics:{totalOriginal:number;totalPaid:number;totalRemaining:number};debtCount:number;investmentCount:number;investmentCop:number;investmentUsd:number;reminders:Reminder[]};
  budgets?: GlobalBudget[]; onSelectBudget?: (id:string) => void; activeBudget?: GlobalBudget;
  moneySources: MoneySource[]; onChangeView: (view:ViewState) => void; onOpenAddExpense: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ movements=[], onOpenMovements, budgets=[], onSelectBudget, debtRows, summary, activeBudget, moneySources, onChangeView, onOpenAddExpense }) => {
  const totalBalance = useMemo(() => computeTotalBalance(moneySources), [moneySources]);
  const payments: PaymentItem[] = [
    ...summary.reminders.filter(r=>!r.isPaid && r.isActive).map(r => {
      const due = getCurrentPaymentDueDate(r);
      return {id:r.id,title:r.title,date:due ? `${due.getFullYear()}-${String(due.getMonth()+1).padStart(2,'0')}-${String(due.getDate()).padStart(2,'0')}` : r.nextNotificationAt.slice(0,10),amountCop:r.amount === undefined ? undefined : String(r.amount)};
    }),
    ...upcomingPreviewPayments().map(r=>({id:r.id,title:r.title,date:r.start,amountCop:r.amountCop})),
  ].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
  const link = (label:string, view:ViewState) => <Button variant="ghost" size="sm" onClick={()=>onChangeView(view)}>{label}<ArrowUpRight aria-hidden="true" /></Button>;
  return <div className="financial-overview financial-dashboard">
    <PageHeader title="Tu universo financiero" action={<Button onClick={onOpenAddExpense} icon={<Plus />}>Ingresar gasto</Button>} />
    <div className="financial-summary-metrics">
      <MoneyMetric preferenceKey="balance" label="Saldo en cuentas · COP" value={formatCurrency(totalBalance)} tone="accent" hint={`${moneySources.length} cuenta${moneySources.length===1?'':'s'}`} />
      <MoneyMetric preferenceKey="debt" label="Deuda pendiente · COP" value={formatCurrency(Math.max(0,summary.debtMetrics.totalRemaining))} hint={`${summary.debtCount} deudas activas`} />
      <MoneyMetric preferenceKey="investments" label="Inversiones · USD" value={new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(summary.investmentUsd)} hint={`${summary.investmentCount} posiciones`} />
    </div>
    {summary.investmentCop > 0 && <p>Inversiones en COP: <strong>{formatCurrency(summary.investmentCop)}</strong></p>}
    <nav className="financial-shortcuts" aria-label="Explorar tus finanzas">
      {link(`Presupuestos · ${budgets.filter(b=>!b.isArchived).length}`,'budgets')}{link(`Cuentas · ${moneySources.length}`,'money-sources')}{link(`Deudas · ${summary.debtCount}`,'debts')}{link('Ver inversiones','investments')}
    </nav>
    <div className="financial-planning-grid">
      <BudgetPlan budget={activeBudget} budgets={budgets} onSelect={onSelectBudget} onOpen={()=>onChangeView('budgets')} />
      <Surface className="financial-payments"><header className="finance-card-heading"><h2>Próximos pagos</h2><Button variant="ghost" size="sm" iconOnly aria-label="Abrir calendario de pagos" onClick={()=>onChangeView('payment-calendar')}><ArrowUpRight /></Button></header>
        <PaymentList items={payments} />
      </Surface>
    </div>
    <div className="financial-balances-grid">
      <Surface><header className="finance-card-heading"><h2>Mis cuentas</h2>{link('Ver cuentas','money-sources')}</header>
        <ul className="ui-summary-rows">{moneySources.slice(0,5).map(source=><li key={source.id}><span>{source.name}</span><strong>{formatCurrency(source.balance || 0)}</strong></li>)}</ul>
        {!moneySources.length && <p className="muted">No tienes cuentas registradas.</p>}
      </Surface>
      <Surface><header className="finance-card-heading"><h2>Deudas</h2>{link('Ver deudas','debts')}</header>
        <ul className="ui-summary-rows">{debtRows.slice(0,5).map(debt=><li key={debt.id}><span>{debt.creditor} · {debt.concept}</span><strong>{formatCurrency(debt.remaining)}</strong></li>)}</ul>
        {!debtRows.length && <p className="muted">No tienes deudas activas.</p>}
      </Surface>
    </div>
    <Surface><header className="finance-card-heading"><h2>Últimos movimientos</h2><Button variant="ghost" size="sm" onClick={onOpenMovements}>Ver movimientos <ArrowUpRight /></Button></header>
      <ul className="ui-summary-rows financial-movement-rows" aria-label="Últimos movimientos">{[...movements].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(row=><li key={row.id}>
        <span className="financial-movement-concept" title={row.concept}>{row.concept}</span><time dateTime={row.date}>{new Date(row.date+'T12:00:00-05:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Bogota'})}</time>
        <strong>{row.kind==='income'?'+':'−'} {new Intl.NumberFormat('es-CO').format(BigInt(row.amountCop))} COP</strong>
      </li>)}</ul>
      {!movements.length && <p className="muted">No hay movimientos registrados.</p>}
    </Surface>
  </div>;
};
