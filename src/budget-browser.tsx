import {InputControl} from './form-controls.tsx';
import { Button } from './ui.tsx';
import type { FinanceRecord } from '../server/finance.ts';
import { useState } from 'react';

export function BudgetBrowser({ budgets, selected, busy, onSelect }: {
  budgets: FinanceRecord[]; selected: string; busy: boolean; onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const active = budgets.filter(row => !row.archived);
  const shown = active.filter(row => row.name.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const cop = (value: bigint) => `${new Intl.NumberFormat('es-CO').format(value)} COP`;
  return <div className="budget-browser">
    <div className="budget-toolbar">
      <label>Buscar presupuesto<InputControl type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nombre del presupuesto" /></label>
      <Button disabled={busy} onClick={() => onSelect('')}>Nuevo presupuesto</Button>
    </div>
    <p className="muted">{active.length} presupuestos activos · más recientes primero</p>
    <div className="budget-grid">
      {shown.map(row => {
        const limit = BigInt(row.limitCop), spent = BigInt(row.spentCop), available = limit - spent;
        const percentage = limit > 0n ? spent * 100n / limit : 0n;
        return <article className="budget-card" key={row.id}>
          <h3>{row.name}</h3><small>{row.start} — {row.end}</small>
          <p className="metric">{cop(limit)}</p>
          <progress max="100" value={Number(percentage > 100n ? 100n : percentage)} aria-label={`Ejecución de ${row.name}`} />
          <p>Gastado: {cop(spent)}</p>
          <p className={available < 0n ? 'budget-overrun' : 'muted'}>{available < 0n ? 'Excedido' : 'Disponible'}: {cop(available < 0n ? -available : available)}</p>
          <Button className="secondary" disabled={busy} aria-pressed={selected === row.id} onClick={() => onSelect(row.id)}>Ver presupuesto: {row.name}</Button>
        </article>;
      })}
    </div>
    {!shown.length && <p className="empty">{active.length ? 'No hay presupuestos con ese nombre.' : 'Aún no hay presupuestos locales. Crea uno o importa tus presupuestos de Monymi cuando esté disponible el acceso autorizado.'}</p>}
  </div>;
}
