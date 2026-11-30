import React from 'react';
import { AlertCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/format.ts';
import { CategoryStats } from '../../utils/categoryStats.ts';

interface CategoryProgressBarProps {
    stats: CategoryStats;
    allocatedAmount: number;
    isCompleted?: boolean;
    showExceededWarning?: boolean;
    className?: string;
}

// Shared by BudgetView's category row and PublicBudgetView's category row -
// same percentage/bar/spent-vs-allocated rendering in both places, so a
// change here (color, layout, thresholds) applies to both automatically.
export const CategoryProgressBar: React.FC<CategoryProgressBarProps> = ({
    stats,
    allocatedAmount,
    isCompleted = false,
    showExceededWarning = true,
    className = ''
}) => {
    const displayPercentage = isCompleted ? 100 : Math.min(stats.percentage, 100);

    return (
        <div className={className}>
            <div className="flex items-center gap-2">
                <span className="text-slate-400 text-xs font-medium min-w-[35px]">
                    {isCompleted ? '100' : stats.percentage.toFixed(0)}%
                </span>
                <div className="flex-1 h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden relative">
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-success-500' : ''}`}
                        style={{ width: `${displayPercentage}%`, ...(isCompleted ? {} : { backgroundColor: stats.color }) }}
                    />
                </div>
                <div className="flex flex-col items-end min-w-[80px]">
                    <div className="flex items-center gap-1">
                        <span className={`font-medium text-xs ${isCompleted ? 'text-success-500' : stats.textColor}`}>
                            {formatCurrency(stats.spent)}
                        </span>
                        <span className="text-slate-400 text-xs">/ {formatCurrency(allocatedAmount)}</span>
                    </div>
                </div>
            </div>
            {showExceededWarning && stats.percentage >= 100 && !isCompleted && (
                <div className="mt-1 flex items-center gap-1 text-xs text-rose-500">
                    <AlertCircle size={10} />
                    <span className="font-medium">Excedido</span>
                </div>
            )}
        </div>
    );
};
