import { Button, EmptyState, SectionHeader, MetricCard } from './ui.tsx';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Table } from './data-table.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import {ExpenseSupports,linkExpenseSupport} from './expense-supports.tsx';
import type { FinanceRecord } from '../server/finance.ts';
export type FinanceData = Record<string, FinanceRecord[]>;
export type FinanceActions = { busy: boolean; refresh: () => Promise<void>; execute: (work: () => Promise<void>) => Promise<void> };
export const money = (value: string | bigint, currency = 'COP') => `${new Intl.NumberFormat('es-CO').format(BigInt(value))} ${currency}`;
export const sum = (rows: FinanceRecord[], field: string) => rows.reduce((total, row) => total + BigInt(row[field] ?? '0'), 0n);
export function ratio(value: string | bigint, total: string | bigint) {
  return BigInt(total) > 0n ? Number(BigInt(value) * 1000n / BigInt(total)) / 10 : 0;
}
export function FinanceIcon({ name }: { name: 'wallet' | 'chart' | 'folder' | 'calendar' | 'arrow' | 'plus' }) {
  const paths = { wallet: 'M3 5h17v15H3Zm0 4h17m-5 4h6v4h-6Z', chart: 'M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5',
    folder: 'M3 6h7l2 3h9v11H3Z', calendar: 'M4 5h16v16H4Zm0 5h16M8 3v4m8-4v4M8 14h2m4 0h2',
    arrow: 'M5 12h14m-5-5 5 5-5 5', plus: 'M12 5v14M5 12h14' };
  return <svg className="finance-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
export function Metric({ label, value, hint, accent = false }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return <MetricCard label={label} value={value} hint={hint} tone={accent ? 'accent' : 'neutral'} />;
}
export function Progress({ value, total, label }: { value: string | bigint; total: string | bigint; label: string }) {
  const percent = ratio(value, total);
  return <progress className={percent > 100 ? 'over-budget' : ''} max="100" value={Math.max(0, Math.min(100, percent))} aria-label={label} />;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <EmptyState title={title} icon={<FinanceIcon name="folder" />}>{children}</EmptyState>;
}
export function FinanceHeader({ title, description, children, toolbar = false, context }: { title: string; description?: string; children?: ReactNode; toolbar?: boolean; context?: ReactNode }) {
  return toolbar ? <PageToolbar label={title} context={context}>{children}</PageToolbar> : <SectionHeader title={title} description={description}>{children}</SectionHeader>;
}
export function History({ rows, accounts = [], showSummary = false,onSupportsChanged }: { rows: FinanceRecord[]; accounts?: FinanceRecord[]; showSummary?: boolean;onSupportsChanged?:()=>Promise<void> }) {
  const source = (row: FinanceRecord) => accounts.find(account => account.id === row.accountId)?.name ?? 'Sin cuenta';
  return rows.length || showSummary ? <Table className="expense-table" label="Movimientos" data={[...rows].sort((a, b) => b.date.localeCompare(a.date))} rowKey={row => row.id}
    summary={showSummary ? visible => <div className="finance-stats"><Metric label="Ingresos de la selección" value={money(sum(visible.filter(row => row.kind === 'income'), 'amountCop'))} /><Metric label="Gastos de la selección" value={money(sum(visible.filter(row => row.kind === 'expense'), 'amountCop'))} /><Metric label="Movimientos" value={String(visible.length)} /></div> : undefined} columns={[
    { key: 'concept', header: 'Concepto', value: row => row.concept, filter: 'text', render: row => row.concept },
    { key: 'date', header: 'Fecha', value: row => row.date, filter: 'date', render: row => row.date },
    { key: 'category', header: 'Categoría', value: row => row.category, filter: 'text', render: row => row.category },
    { key: 'source', header: 'Fuente', value: source, filter: 'text', render: source },
    { key: 'receipts', header: 'Soportes', render: row=><ExpenseSupports receipts={row.receipts} expenseName={row.concept} onUpload={row.kind==='expense'&&onSupportsChanged?async file=>{await linkExpenseSupport(row,file);await onSupportsChanged();}:undefined}/> },
    { key: 'amount', header: 'Valor', value: row => BigInt(row.amountCop) * (row.kind === 'income' ? 1n : -1n), filter: 'number', align: 'right', render: row => <span className={row.kind === 'income' ? 'income-value' : 'amount-value'}>{row.kind === 'income' ? '+' : '−'} {money(row.amountCop)}</span> },
  ]} /> : <Empty title="No hay movimientos para mostrar"><p>Los movimientos registrados aparecerán aquí.</p></Empty>;
}
export function ArchiveConfirmation({ row, busy, onConfirm, onClose }: { row: FinanceRecord; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); cancelRef.current?.focus(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} className="archive-confirm panel" aria-labelledby="archive-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <h3 id="archive-title">{row.archived ? 'Restaurar' : 'Archivar'} {row.name}</h3><p>Se conservarán todas las categorías y movimientos.</p>
    <div className="finance-actions"><Button disabled={busy} onClick={onConfirm}>Confirmar</Button><Button ref={cancelRef} className="secondary" disabled={busy} onClick={onClose}>Cancelar</Button></div>
  </dialog>;
}
