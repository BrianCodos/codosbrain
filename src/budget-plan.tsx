import {SelectControl} from './form-controls.tsx';
import { Button, Surface } from './ui.tsx';
import { ArrowUpRight } from 'lucide-react';
import type { GlobalBudget } from './monymi/types.ts';
import { computeBudgetMetrics } from './monymi/utils/budgetStats.ts';
import { getCategoryStats } from './monymi/utils/categoryStats.ts';
import { formatCurrency } from './monymi/utils/format.ts';

export function BudgetPlan({ budget, budgets, onSelect, onOpen }: {
  budget?: GlobalBudget; budgets: GlobalBudget[]; onSelect?: (id:string) => void; onOpen: () => void;
}) {
  const metrics = computeBudgetMetrics(budget);
  const categories = (budget?.categories ?? []).map(cat => ({ cat, stats:getCategoryStats(budget!.expenses,cat.id,cat.allocatedAmount) })).sort((a,b) => b.stats.spent-a.stats.spent).slice(0,4);
  return <Surface className="budget-plan">
    <header className="finance-card-heading"><h2>Tu plan de gasto</h2><div className="finance-card-actions">
      <SelectControl aria-label="Presupuesto" value={budget?.id ?? ''} onChange={e => onSelect?.(e.target.value)}>{budgets.filter(b=>!b.isArchived).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</SelectControl>
      <Button variant="ghost" size="sm" onClick={onOpen} aria-label="Ver presupuesto">Ver detalle <ArrowUpRight aria-hidden="true" /></Button>
    </div></header>
    {budget ? <>
      <dl className="budget-plan-totals">{[['Asignado',metrics.totalAllocated],['Ejecutado',metrics.totalSpent],['Disponible',metrics.totalAvailable]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{formatCurrency(Number(value))}</dd></div>)}</dl>
      <div className="budget-plan-execution"><span>Ejecución por categorías</span><strong>{metrics.percentage.toFixed(0)}%</strong>
        <progress aria-label="Ejecución por categorías" aria-valuenow={Math.min(metrics.percentage,100)} value={Math.min(metrics.percentage,100)} max={100} />
      </div>
      <div className="budget-category-heading" aria-hidden="true"><span>Categoría</span><span>Consumo</span><span>Gastado / asignado</span></div>
      <ul className="budget-category-list" aria-label="Categorías con más gastos registrados">{categories.map(({cat,stats})=><li key={cat.id}>
        <span className="budget-category-name" title={cat.name}>{cat.name}</span>
        <div className="budget-category-progress"><progress aria-label={`Consumo de ${cat.name}`} value={Math.min(stats.percentage,100)} max={100} /><span>{stats.percentage.toFixed(0)}%</span></div>
        <span className="budget-category-amount"><strong>{formatCurrency(stats.spent)}</strong><span> / {formatCurrency(cat.allocatedAmount)}</span></span>
      </li>)}</ul>
      {!categories.length && <p className="muted">Este presupuesto no tiene categorías todavía.</p>}
    </> : <p className="muted">Selecciona o crea un presupuesto para organizar tus gastos.</p>}
  </Surface>;
}
