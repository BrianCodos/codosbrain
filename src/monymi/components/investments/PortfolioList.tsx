import React from 'react';
export interface Investment { id: string; symbol: string; shares: string; currency: string; valueMinor: string; }

import { Trash2, Pencil } from 'lucide-react';
import { Card } from '../ui/Card.tsx';
import { Table, TableColumn } from '../ui/Table.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Typography } from '../ui/Typography.tsx';

interface PortfolioListProps {
    investments: Investment[];

    onEdit: (inv: Investment) => void;
    onDelete?: (id: string) => void;
}

export const PortfolioList: React.FC<PortfolioListProps> = ({ investments, onEdit, onDelete }) => {
    const format = (minor: bigint, currency: string) => currency === 'USD' ? (minor / 100n).toLocaleString('es-CO') + ',' + (minor % 100n).toString().padStart(2, '0') + ' USD' : minor.toLocaleString('es-CO') + ' COP';
    const columns: TableColumn<Investment>[] = [
        {
            key: 'symbol',
            header: 'Símbolo',
            render: (inv) => {

                return (
                    <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                        <Badge size="sm" color="slate">{inv.currency}</Badge>
                        {inv.symbol}
                    </div>
                );
            },
        },
        {
            key: 'shares',
            header: 'Cantidad',
            render: (inv) => inv.shares,
        },
        {
            key: 'price',
            header: 'Valoración manual',
            render: (inv) => {
                return format(BigInt(inv.valueMinor), inv.currency);
            },
        },
        {
            key: 'value',
            header: 'Valor Total',
            cellClassName: 'font-medium text-emerald-600 dark:text-emerald-400',
            render: (inv) => {
                return format(BigInt(inv.shares) * BigInt(inv.valueMinor), inv.currency);
            },
        },
        {
            key: 'actions',
            header: 'Acciones',
            align: 'right',
            render: (inv) => (
                <div className="flex justify-end gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<Pencil size={16} />}
                        onClick={() => onEdit(inv)}
                        className="text-blue-400 hover:text-blue-600 dark:hover:text-blue-400"
                        title="Actualizar valoración"
                    />
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={<Trash2 size={16} />}
                        onClick={() => onDelete?.(inv.id)}
                        className="text-rose-400 hover:text-rose-600 dark:hover:text-rose-400"
                        disabled title="Borrado no disponible en modo local"
                    />
                </div>
            ),
        },
    ];

    return (
        <Card padding="p-0" className="h-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex justify-between items-center">
                <Typography variant="h3">Mi Portafolio</Typography>
            </div>
            {investments.length === 0 ? (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                    No tienes inversiones registradas.
                </div>
            ) : (
                <Table columns={columns} data={investments} rowKey={(inv) => inv.id} />
            )}
        </Card>
    );
};
