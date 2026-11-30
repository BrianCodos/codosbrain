import { GlobalBudget } from '../types.ts';

export interface BudgetMetrics {
    totalAllocated: number;
    totalAvailable: number;
    totalSpent: number;
    percentage: number;
    categoriesAllocated: number;
    saldo: number;
}

const EMPTY_METRICS: BudgetMetrics = {
    totalAllocated: 0,
    totalAvailable: 0,
    totalSpent: 0,
    percentage: 0,
    categoriesAllocated: 0,
    saldo: 0,
};

// Compartido por BudgetView y HomeView, para que el resumen del presupuesto
// activo en el dashboard sea siempre el mismo número que ves al entrar al
// presupuesto - antes este cálculo vivía solo dentro de BudgetView.
export const computeBudgetMetrics = (budget: GlobalBudget | undefined | null): BudgetMetrics => {
    if (!budget) return EMPTY_METRICS;

    const allCategories = budget.categories;

    // Total Asignado: usar el presupuesto total establecido manualmente si
    // está disponible, de lo contrario sumar categorías.
    const categoriesAllocated = allCategories.reduce((acc, cat) => acc + cat.allocatedAmount, 0);
    const totalAllocated = (budget.totalBudget && budget.totalBudget > 0)
        ? budget.totalBudget
        : categoriesAllocated;

    // Total Gastado:
    // - Categorías activas: monto gastado real
    // - Categorías completadas: monto asignado (o gastado real si es mayor)
    const totalSpent = allCategories.reduce((acc, cat) => {
        const catExpenses = budget.expenses.filter((e) => e.categoryId === cat.id);
        const realSpent = catExpenses.reduce((sum, e) => sum + e.amount, 0);

        if (cat.isCompleted) {
            return acc + Math.max(cat.allocatedAmount, realSpent);
        }
        return acc + realSpent;
    }, 0);

    const totalAvailable = Math.max(0, totalAllocated - totalSpent);
    const saldo = totalAllocated - categoriesAllocated;
    const percentage = categoriesAllocated > 0 ? (totalSpent / categoriesAllocated) * 100 : 0;

    return { totalAllocated, totalAvailable, totalSpent, percentage, categoriesAllocated, saldo };
};
