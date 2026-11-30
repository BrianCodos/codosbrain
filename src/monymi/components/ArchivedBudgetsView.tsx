import React, { useState } from 'react';
import { GlobalBudget } from '../types.ts';
import { Archive, Trash2, RefreshCw, Calendar, Search, FileText, ArrowRight } from 'lucide-react';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { formatCurrency } from '../utils/format.ts';
import { Button } from './ui/Button.tsx';
import { LoadingView } from './ui/LoadingView.tsx';
import { PageHeader } from './ui/PageHeader.tsx';
import { Typography } from './ui/Typography.tsx';
import { Input } from './ui/Input.tsx';
import { Card } from './ui/Card.tsx';
import { Table, TableColumn } from './ui/Table.tsx';

interface ArchivedBudgetsViewProps {
    budgets: GlobalBudget[];
    onUnarchive: (budgetId: string) => void;
    onDelete: (budgetId: string) => void;
}

export const ArchivedBudgetsView: React.FC<ArchivedBudgetsViewProps> = ({
    budgets,
    onUnarchive,
    onDelete
}) => {
    const { confirm } = useConfirm();
    const [searchQuery, setSearchQuery] = useState('');

    const archivedBudgets = budgets.filter(b => b.isArchived && !b.isDeleted);

    const filteredBudgets = archivedBudgets.filter(b =>
        b.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleDelete = async (budgetId: string) => {
        const isConfirmed = await confirm({
            title: '¿Enviar presupuesto a la papelera?',
            message: 'Se moverá a la Papelera, donde podrás restaurarlo o se borrará definitivamente a los 30 días.',
            confirmText: 'Enviar a la papelera',
            type: 'danger'
        });

        if (isConfirmed) {
            onDelete(budgetId);
        }
    };

    const handleUnarchive = async (budgetId: string) => {
        try {
            const isConfirmed = await confirm({
                title: '¿Desarchivar presupuesto?',
                message: 'El presupuesto volverá a estar disponible en tu lista principal.',
                confirmText: 'Desarchivar',
                type: 'info'
            });

            if (isConfirmed) {
                console.log('Unarchiving budget:', budgetId);
                onUnarchive(budgetId);
            }
        } catch (error) {
            console.error('Error in handleUnarchive:', error);
        }
    };

    const archivedBudgetColumns: TableColumn<GlobalBudget>[] = [
        {
            key: 'name',
            header: 'Presupuesto',
            render: (budget) => (
                <div className="flex flex-col">
                    <span className="font-medium text-slate-900 dark:text-white">{budget.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{budget.categories.length} categorías, {budget.expenses.length} gastos</span>
                </div>
            ),
        },
        {
            key: 'archivedAt',
            header: 'Fecha Archivado',
            render: (budget) => (
                <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                    <Calendar size={14} />
                    {budget.archivedAt ? new Date(budget.archivedAt).toLocaleDateString() : '-'}
                </div>
            ),
        },
        {
            key: 'totalBudget',
            header: 'Monto Total',
            align: 'right',
            render: (budget) => (
                <span className="font-medium text-slate-900 dark:text-white">
                    {formatCurrency(budget.totalBudget || 0)}
                </span>
            ),
        },
        {
            key: 'actions',
            header: 'Acciones',
            align: 'right',
            render: (budget) => (
                <div className="flex items-center justify-end gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<RefreshCw size={18} />}
                        onClick={() => handleUnarchive(budget.id)}
                        className="text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                        title="Desarchivar (Restaurar)"
                    />
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<Trash2 size={18} />}
                        onClick={() => handleDelete(budget.id)}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                        title="Papelera no disponible en modo local"
                        disabled
                    />
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Presupuestos Archivados"
                context={`${archivedBudgets.length} presupuestos archivados`}
                action={
                    <div className="w-full md:w-64">
                        <Input
                            icon={<Search size={18} />}
                            aria-label="Buscar presupuestos archivados" placeholder="Buscar archivados..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                }
            />

            {archivedBudgets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-full mb-4 text-slate-400">
                        <Archive size={32} />
                    </div>
                    <Typography variant="h3" className="mb-1">No hay presupuestos archivados</Typography>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">Los presupuestos que archives aparecerán aquí.</p>
                </div>
            ) : filteredBudgets.length === 0 ? (
                <div className="text-center py-12">
                    <p className="text-slate-500 dark:text-slate-400">No se encontraron resultados para "{searchQuery}"</p>
                </div>
            ) : (
                <Card padding="p-0" className="overflow-hidden">
                    <Table
                        columns={archivedBudgetColumns}
                        data={filteredBudgets}
                        rowKey={(budget) => budget.id}
                    />
                </Card>
            )}
        </div>
    );
};
