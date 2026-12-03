import { categorySwatches, defaultCategoryColor } from './design-system.ts';
import type { FinanceData } from './finance-ui.tsx';
import type { GlobalBudget, MoneySource } from './monymi/types.ts';
import { accountMinor } from './account-money.ts';

// Monymi's chart components use numbers. Reject unsafe conversions; the ledger
// and the existing exact-money views continue to use strings/BigInt.
export function exactDisplayNumber(value: string): number {
  const amount = BigInt(value);
  if (amount > BigInt(Number.MAX_SAFE_INTEGER) || amount < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error('Este importe requiere la vista de precisión extendida.');
  }
  return Number(amount);
}
export function toMonymiBudgets(data: FinanceData): GlobalBudget[] {
  return (data.budgets ?? []).map(budget => {
    const categories = (data.categories ?? []).filter(c => c.budgetId === budget.id);
    const savedGroups = (data.groups ?? []).filter(g => g.budgetId === budget.id);
    const names = [...new Set([...savedGroups.map(g => g.name), ...categories.map(c => c.group).filter(Boolean)])];
    if (budget.groupOrder) names.sort((a, b) => budget.groupOrder.indexOf(a) - budget.groupOrder.indexOf(b));
    const categoryGroups = names.map((name, index) => {
      const saved = savedGroups.find(g => g.name === name);
      return { id: saved?.id ?? `group:${budget.id}:${name}`, name, budgetId: budget.id,
        color: saved?.color ?? categorySwatches[index % categorySwatches.length], icon: saved?.icon ?? 'Folder' };
    });
    const expenses = (data.movements ?? []).filter(m => m.budgetId === budget.id && m.kind === 'expense').map(m => ({
      id: m.id, amount: exactDisplayNumber(m.amountCop), description: m.concept,
      date: m.date, categoryId: categories.find(c => c.name === m.category)?.id ?? '',
      moneySourceId: m.accountId || undefined, isProjected: true,
      receipts: m.receipts ?? [], receipt: m.receipts?.[0],
    }));
    exactDisplayNumber(expenses.reduce((total, m) => total + BigInt(m.amount), 0n).toString());
    exactDisplayNumber(categories.reduce((total, c) => {
      const spent = expenses.filter(e => e.categoryId === c.id).reduce((n, e) => n + BigInt(e.amount), 0n);
      return total + (c.completed && BigInt(c.allocatedCop) > spent ? BigInt(c.allocatedCop) : spent);
    }, 0n).toString());
    return { id: budget.id, name: budget.name, totalBudget: exactDisplayNumber(budget.limitCop),
      isArchived: budget.archived, categoryGroups, expenses,
      categories: categories.map(c => ({ id: c.id, name: c.name, allocatedAmount: exactDisplayNumber(c.allocatedCop),
        color: defaultCategoryColor, groupId: categoryGroups.find(g => g.name === c.group)?.id, isCompleted: Boolean(c.completed) })),
    };
  });
}
export function toMonymiAccounts(data: FinanceData): MoneySource[] {
  return (data.accounts ?? []).filter(a => !a.archived).map(a => ({ id: a.id, name: a.name, type: a.type,
    balance: exactDisplayNumber(accountMinor(a).toString()) / 100, budget: a.budgetCop ? exactDisplayNumber(a.budgetCop) : undefined,
    institution: a.institution, last4: a.last4, statementEnd: a.statementEnd, statementClosingMinor: a.statementClosingMinor, sourceFile: a.sourceFile,
    interestRate: a.interestRate ? Number(a.interestRate) : undefined }));
}
