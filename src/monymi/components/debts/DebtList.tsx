import {ActionControl} from '../../../form-controls.tsx';
import React, { useState, useMemo } from 'react';
export interface Debt { id: string; bank: string; loanType: 'other'; startDate: string; amount: string; remaining: string; paidCount: number; isArchived?: boolean; }
import { Building, Calendar, DollarSign, ChevronRight, Trash2, Edit, CheckCircle, Percent, Hash } from 'lucide-react';
import { money as formatCurrency } from '../../../finance-ui.tsx';
import { useConfirm } from '../../contexts/ConfirmContext.tsx';
import { Card } from '../ui/Card.tsx';
import { Typography } from '../ui/Typography.tsx';
import { Button } from '../ui/Button.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Table, TableColumn } from '../ui/Table.tsx';
import { StatCard } from '../ui/StatCard.tsx';


interface DebtListProps {
    debts: Debt[];
    onSelectDebt: (id: string) => void;
    onDeleteDebt?: (id: string) => void;
    onEditDebt?: (debt: Debt) => void;
}

export const DebtList: React.FC<DebtListProps> = ({ debts, onSelectDebt, onDeleteDebt, onEditDebt }) => {
    const { confirm } = useConfirm();
    const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');

    const getLoanTypeLabel = (type: Debt['loanType']) => {
        const types = {
            free_investment: 'Libre Inversión',
            credit_card: 'Tarjeta de Crédito',
            housing: 'Vivienda',
            vehicle: 'Vehículo',
            other: 'Otro'
        };
        return types[type] || type;
    };

    const filteredDebts = debts.filter(d => activeTab === 'archived' ? d.isArchived : !d.isArchived);

    // Global calculations for the balance panel (similar to budget metrics)
    const globalMetrics = useMemo(() => ({ totalOriginal: debts.reduce((n, d) => n + BigInt(d.amount), 0n).toString() }), [debts]);

    const columns: TableColumn<Debt>[] = [
        { key: 'remaining', header: 'Capital pendiente', render: debt => formatCurrency(debt.remaining) },
        {
            key: 'bank',
            header: 'Acreedor',
            render: (debt) => (
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                        <Building size={18} />
                    </div>
                    <span className="font-bold text-slate-800 dark:text-white truncate">{debt.bank}</span>
                </div>
            ),
        },
        {
            key: 'type',
            header: 'Tipo',
            render: (debt) => <Badge color="slate">{getLoanTypeLabel(debt.loanType)}</Badge>,
        },
        {
            key: 'date',
            header: 'Fecha',
            render: (debt) => (
                <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Calendar size={13} className="text-slate-400 dark:text-slate-500" />
                    {debt.startDate}
                </span>
            ),
        },
        {
            key: 'rate',
            header: 'Registro',
            render: (debt) => (
                <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Percent size={13} className="text-slate-400 dark:text-slate-500" />
                    Capital manual
                </span>
            ),
        },
        {
            key: 'amount',
            header: 'Monto Inicial',
            cellClassName: 'font-semibold text-slate-700 dark:text-slate-300',
            render: (debt) => formatCurrency(debt.amount),
        },
        {
            key: 'installments',
            header: 'Abonos registrados',
            cellClassName: 'font-bold text-blue-600 dark:text-blue-400',
            render: (debt) => {
                return debt.paidCount;
            },
        },
        {
            key: 'actions',
            header: 'Acciones',
            align: 'right',
            render: (debt) => (
                <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<Edit size={16} />}
                        onClick={(e) => {
                            e.stopPropagation();
                            onEditDebt?.(debt);
                        }}
                        title="Editar Deuda"
                        className="border border-slate-150 dark:border-slate-700"
                    />
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<Trash2 size={16} />}
                        onClick={async (e) => {
                            e.stopPropagation();
                            const isConfirmed = await confirm({
                                title: 'Eliminar Deuda',
                                message: '¿Estás seguro de que deseas eliminar esta deuda? Esta acción no se puede deshacer.',
                                confirmText: 'Eliminar',
                                type: 'danger'
                            });
                            if (isConfirmed) {
                                onDeleteDebt?.(debt.id);
                            }
                        }}
                        disabled title="Borrado no disponible en modo local"
                        className="border border-slate-150 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-900/20 hover:text-rose-600 dark:hover:text-rose-400"
                    />
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            {/* Balance Global (Copied style from BudgetView) */}
            {activeTab === 'active' && debts.filter(d => !d.isArchived).length > 0 && (
                <div className="max-w-md">
                    <StatCard
                        label="Total Adeudado Inicial"
                        value={formatCurrency(globalMetrics.totalOriginal)}
                        icon={<DollarSign size={16} />}
                        color="rose"
                    />
                </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2">
                <ActionControl
                    aria-pressed={activeTab === 'active'} onClick={() => setActiveTab('active')}
                    className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'active'
                        ? 'bg-emerald-900 text-emerald-600 dark:text-emerald-400'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                >
                    Activas ({debts.filter(d => !d.isArchived).length})
                </ActionControl>
                <ActionControl
                    aria-pressed={activeTab === 'archived'} onClick={() => setActiveTab('archived')}
                    className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'archived'
                        ? 'bg-emerald-900 text-emerald-600 dark:text-emerald-400'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                >
                    Archivadas ({debts.filter(d => d.isArchived).length})
                </ActionControl>
            </div>

            {filteredDebts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="mb-4 rounded-full bg-slate-50 dark:bg-slate-800 p-4">
                        <Building size={32} className="text-slate-400 dark:text-slate-500" />
                    </div>
                    <Typography variant="h3">
                        {activeTab === 'active' ? 'No tienes deudas activas' : 'No tienes deudas archivadas'}
                    </Typography>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {activeTab === 'active' ? 'Registra tu primer préstamo para comenzar.' : 'Aquí aparecerán las deudas que archives.'}
                    </p>
                </div>
            ) : (
                <Card padding="p-0" className="overflow-hidden">
                    <Table
                        columns={columns}
                        data={filteredDebts}
                        rowKey={(debt) => debt.id}
                        onRowClick={(debt) => onSelectDebt(debt.id)}
                    />
                </Card>
            )}
        </div>
    );
};
