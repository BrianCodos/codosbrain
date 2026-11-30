import { Expense } from '../types.ts';

export interface CategoryStats {
    spent: number;
    percentage: number;
    color: string; // semantic CSS token, status by threshold
    textColor: string; // tailwind text-* class (includes dark: variant)
}

// Shared by BudgetView (authenticated) and PublicBudgetView (shared link) so
// both color a category's progress the same way - previously each had its
// own copy with different thresholds/colors, so the same % looked different
// in each view.
export const getCategoryStats = (expenses: Expense[], categoryId: string, allocatedAmount: number): CategoryStats => {
    const spent = expenses
        .filter(e => e.categoryId === categoryId)
        .reduce((sum, e) => sum + e.amount, 0);

    const percentage = allocatedAmount > 0 ? (spent / allocatedAmount) * 100 : 0;

    // Brand = progress, warning/danger = thresholds. Same tokens in every view.
    let color = 'var(--color-primary)';
    let textColor = 'text-emerald-600 dark:text-emerald-400';

    if (percentage >= 90) {
        color = 'var(--color-danger)';
        textColor = 'text-rose-600 dark:text-rose-400';
    } else if (percentage >= 70) {
        color = 'var(--color-warning)';
        textColor = 'text-orange-600 dark:text-orange-400';
    }

    return { spent, percentage, color, textColor };
};
