import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Expense, BudgetCategory, MoneySource } from '../types.ts';
import { Calendar, Wallet, Trash2, Edit2, Search, Filter, X, Paperclip, Loader2, CheckCircle2, AlertCircle, Eye } from 'lucide-react';
import { formatCurrency } from '../utils/format.ts';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { useNotify } from '../contexts/NotificationContext.tsx';
import { Table, TableColumn } from './ui/Table.tsx';
import { Badge } from './ui/Badge.tsx';
import { Input } from './ui/Input.tsx';
import { Button } from './ui/Button.tsx';

interface ExpenseHistoryCardProps {
    expenses: Expense[];
    categories: BudgetCategory[];
    moneySources?: MoneySource[];
    onDeleteExpense?: (expenseId: string) => void;
    onEditExpense?: (expenseId: string) => void;
    /** Sube (o reemplaza) el soporte de un gasto ya creado. Si no se pasa, no se muestra el botón de adjuntar. */
    onUploadReceipt?: (expenseId: string, file: File) => Promise<void>;
    compact?: boolean;
    showCategoryLabel?: boolean;
    /** Muestra el buscador y los filtros por columna arriba de la tabla (historial completo del presupuesto). */
    showToolbar?: boolean;
}

const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;

type ReceiptUploadState = 'uploading' | 'success' | 'error';

// Botón de "adjuntar soporte" para un gasto que todavía no tiene uno - vive
// en la columna de acciones junto a editar/borrar. Solo se muestra cuando el
// gasto no tiene soporte (si ya tiene uno, esa misma columna muestra un
// ícono de "ver" en su lugar - reemplazar/quitar el soporte se hace desde el
// modal de editar). El estado de "subiendo/éxito/error" vive en el
// componente padre (ExpenseHistoryCard), porque también se muestra como
// texto en la columna "Nombre" de la misma fila.
const ReceiptUploadButton: React.FC<{
    expenseId: string;
    uploading: boolean;
    onUpload: (expenseId: string, file: File) => void;
}> = ({ expenseId, uploading, onUpload }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const { error: notifyError } = useNotify();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        const isAccepted = file.type.startsWith('image/') || file.type === 'application/pdf';
        if (!isAccepted) {
            notifyError('Solo se permiten imágenes o archivos PDF.');
            return;
        }
        if (file.size > MAX_RECEIPT_SIZE_BYTES) {
            notifyError('El archivo no puede superar los 10 MB.');
            return;
        }

        onUpload(expenseId, file);
    };

    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                }}
                disabled={uploading}
                className={`p-1.5 rounded-lg text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:text-slate-600 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20 transition-colors disabled:opacity-50 ${uploading ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                title="Adjuntar soporte"
            >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}
            </button>
            <input
                ref={inputRef}
                type="file"
                accept="image/*,application/pdf"
                onClick={(e) => e.stopPropagation()}
                onChange={handleFileSelect}
                className="hidden"
            />
        </>
    );
};

type SortField = 'name' | 'date' | 'source' | 'amount';
type SortDirection = 'asc' | 'desc' | null;

// Popover de filtro por columna: el trigger vive fuera del botón de orden de
// Table (ver TableColumn.filterContent) para no anidar un <button> dentro de
// otro <button> cuando la columna también es sortable.
const FilterPopover: React.FC<{ active: boolean; children: React.ReactNode }> = ({ active, children }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    return (
        <div className="relative inline-block normal-case" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className={`p-1 rounded transition-colors ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                title="Filtrar"
            >
                <Filter size={12} />
            </button>
            {open && (
                <div className="absolute z-20 top-full left-0 mt-1 w-56 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2 normal-case font-normal">
                    {children}
                </div>
            )}
        </div>
    );
};

const CheckboxFilterList: React.FC<{
    options: { value: string; label: string }[];
    selected: string[];
    onChange: (values: string[]) => void;
}> = ({ options, selected, onChange }) => (
    <div className="space-y-2">
        <div className="space-y-1 max-h-56 overflow-y-auto">
            {options.map(opt => (
                <label key={opt.value} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer px-1 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-700/50">
                    <input
                        type="checkbox"
                        checked={selected.includes(opt.value)}
                        onChange={() => onChange(selected.includes(opt.value) ? selected.filter(v => v !== opt.value) : [...selected, opt.value])}
                        className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                    />
                    {opt.label}
                </label>
            ))}
            {options.length === 0 && (
                <p className="text-xs text-slate-400 dark:text-slate-500 px-1">No hay opciones.</p>
            )}
        </div>
        {selected.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
                Limpiar
            </button>
        )}
    </div>
);

export const ExpenseHistoryCard: React.FC<ExpenseHistoryCardProps> = ({
    expenses,
    categories,
    moneySources = [],
    onDeleteExpense,
    onEditExpense,
    onUploadReceipt,
    compact = false,
    showCategoryLabel = true,
    showToolbar = false
}) => {
    const { confirm } = useConfirm();
    const [sortField, setSortField] = useState<SortField | null>(null);
    const [sortDirection, setSortDirection] = useState<SortDirection>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
    const [sourceFilter, setSourceFilter] = useState<string[]>([]);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [amountMin, setAmountMin] = useState('');
    const [amountMax, setAmountMax] = useState('');

    const [receiptUploadState, setReceiptUploadState] = useState<Record<string, ReceiptUploadState>>({});

    const handleUploadReceipt = (expenseId: string, file: File) => {
        if (!onUploadReceipt) return;
        setReceiptUploadState(prev => ({ ...prev, [expenseId]: 'uploading' }));
        onUploadReceipt(expenseId, file)
            .then(() => {
                setReceiptUploadState(prev => ({ ...prev, [expenseId]: 'success' }));
                setTimeout(() => {
                    setReceiptUploadState(prev => {
                        const { [expenseId]: _removed, ...rest } = prev;
                        return rest;
                    });
                }, 3000);
            })
            .catch((error) => {
                console.error('Error uploading receipt:', error);
                setReceiptUploadState(prev => ({ ...prev, [expenseId]: 'error' }));
                setTimeout(() => {
                    setReceiptUploadState(prev => {
                        const { [expenseId]: _removed, ...rest } = prev;
                        return rest;
                    });
                }, 4000);
            });
    };

    const handleSort = (field: string) => {
        const typedField = field as SortField;
        if (sortField === typedField) {
            // Cycle through: asc -> desc -> null
            if (sortDirection === 'asc') {
                setSortDirection('desc');
            } else if (sortDirection === 'desc') {
                setSortDirection(null);
                setSortField(null);
            }
        } else {
            setSortField(typedField);
            setSortDirection('asc');
        }
    };

    const categoryOptions = useMemo(
        () => [...categories].sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ value: c.id, label: c.name })),
        [categories]
    );
    const sourceOptions = useMemo(
        () => [...moneySources].sort((a, b) => a.name.localeCompare(b.name)).map(s => ({ value: s.id, label: s.name })),
        [moneySources]
    );

    const dateActive = !!dateFrom || !!dateTo;
    const amountActive = !!amountMin || !!amountMax;
    const hasActiveFilters = searchQuery.trim() !== '' || categoryFilter.length > 0 || sourceFilter.length > 0 || dateActive || amountActive;

    const clearAllFilters = () => {
        setSearchQuery('');
        setCategoryFilter([]);
        setSourceFilter([]);
        setDateFrom('');
        setDateTo('');
        setAmountMin('');
        setAmountMax('');
    };

    const filteredExpenses = useMemo(() => {
        if (!showToolbar) return expenses;

        const query = searchQuery.trim().toLowerCase();
        const min = amountMin !== '' ? Number(amountMin) : null;
        const max = amountMax !== '' ? Number(amountMax) : null;

        return expenses.filter(expense => {
            if (categoryFilter.length > 0 && !categoryFilter.includes(expense.categoryId)) return false;
            if (sourceFilter.length > 0 && (!expense.moneySourceId || !sourceFilter.includes(expense.moneySourceId))) return false;
            if (dateFrom && expense.date < dateFrom) return false;
            if (dateTo && expense.date > dateTo) return false;
            if (min !== null && expense.amount < min) return false;
            if (max !== null && expense.amount > max) return false;

            if (query) {
                const category = categories.find(c => c.id === expense.categoryId);
                const source = expense.moneySourceId ? moneySources.find(ms => ms.id === expense.moneySourceId) : null;
                const haystack = `${expense.description} ${category?.name ?? ''} ${source?.name ?? ''}`.toLowerCase();
                if (!haystack.includes(query)) return false;
            }

            return true;
        });
    }, [expenses, showToolbar, searchQuery, categoryFilter, sourceFilter, dateFrom, dateTo, amountMin, amountMax, categories, moneySources]);

    const sortedExpenses = useMemo(() => {
        if (!sortField || !sortDirection) return filteredExpenses;

        return [...filteredExpenses].sort((a, b) => {
            let compareA: any;
            let compareB: any;

            switch (sortField) {
                case 'name':
                    compareA = a.description.toLowerCase();
                    compareB = b.description.toLowerCase();
                    break;
                case 'date':
                    compareA = new Date(a.date).getTime();
                    compareB = new Date(b.date).getTime();
                    break;
                case 'source': {
                    const sourceA = a.moneySourceId ? moneySources.find(ms => ms.id === a.moneySourceId)?.name || '' : '';
                    const sourceB = b.moneySourceId ? moneySources.find(ms => ms.id === b.moneySourceId)?.name || '' : '';
                    compareA = sourceA.toLowerCase();
                    compareB = sourceB.toLowerCase();
                    break;
                }
                case 'amount':
                    compareA = a.amount;
                    compareB = b.amount;
                    break;
                default:
                    return 0;
            }

            if (compareA < compareB) return sortDirection === 'asc' ? -1 : 1;
            if (compareA > compareB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredExpenses, sortField, sortDirection, moneySources]);

    const handleDelete = async (expenseId: string) => {
        if (!onDeleteExpense) return;

        const isConfirmed = await confirm({
            title: '¿Eliminar Gasto?',
            message: '¿Estás seguro de que deseas eliminar este gasto?',
            confirmText: 'Eliminar',
            type: 'danger'
        });

        if (isConfirmed) {
            onDeleteExpense(expenseId);
        }
    };

    if (expenses.length === 0) {
        return (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500">
                <p>No hay gastos registrados</p>
            </div>
        );
    }

    const columns: TableColumn<Expense>[] = [
        {
            key: 'name',
            header: 'Nombre',
            sortable: true,
            headerClassName: 'w-full md:w-auto',
            cellClassName: 'w-full md:w-auto',
            filterContent: showToolbar ? (
                <FilterPopover active={categoryFilter.length > 0}>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Categoría</p>
                    <CheckboxFilterList options={categoryOptions} selected={categoryFilter} onChange={setCategoryFilter} />
                </FilterPopover>
            ) : undefined,
            render: (expense) => {
                const category = categories.find(c => c.id === expense.categoryId);
                return (
                    <div className="flex flex-col">
                        <span className="font-semibold text-xs md:text-sm text-slate-900 dark:text-white">
                            {expense.description}
                        </span>
                        {category && showCategoryLabel && (
                            <span className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0"></span>
                                {category.name}
                            </span>
                        )}
                        <span className="md:hidden text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                            <Calendar size={10} />
                            {expense.date.split('-').reverse().join('/')}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                            {!expense.isProjected && (
                                <Badge size="sm" color="emerald" className="w-fit">Bot</Badge>
                            )}
                            {receiptUploadState[expense.id] === 'uploading' ? (
                                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 w-fit">
                                    <Loader2 size={12} className="animate-spin" />
                                    Subiendo archivo...
                                </span>
                            ) : receiptUploadState[expense.id] === 'success' ? (
                                <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 w-fit">
                                    <CheckCircle2 size={12} />
                                    Archivo subido con éxito
                                </span>
                            ) : receiptUploadState[expense.id] === 'error' ? (
                                <span className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 w-fit">
                                    <AlertCircle size={12} />
                                    No se pudo subir el archivo
                                </span>
                            ) : null}
                        </div>
                    </div>
                );
            },
        },
        {
            key: 'date',
            header: 'Fecha',
            sortable: true,
            headerClassName: 'hidden md:table-cell',
            cellClassName: 'hidden md:table-cell',
            filterContent: showToolbar ? (
                <FilterPopover active={dateActive}>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fecha</p>
                    <div className="space-y-2">
                        <Input type="date" label="Desde" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                        <Input type="date" label="Hasta" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                        {dateActive && (
                            <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
                                Limpiar
                            </button>
                        )}
                    </div>
                </FilterPopover>
            ) : undefined,
            render: (expense) => (
                <span className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <Calendar size={14} />
                    {expense.date.split('-').reverse().join('/')}
                </span>
            ),
        },
        {
            key: 'source',
            header: 'Fuente',
            sortable: true,
            headerClassName: 'hidden md:table-cell',
            cellClassName: 'hidden md:table-cell',
            filterContent: (showToolbar && sourceOptions.length > 0) ? (
                <FilterPopover active={sourceFilter.length > 0}>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fuente</p>
                    <CheckboxFilterList options={sourceOptions} selected={sourceFilter} onChange={setSourceFilter} />
                </FilterPopover>
            ) : undefined,
            render: (expense) => {
                const moneySource = expense.moneySourceId
                    ? moneySources.find(ms => ms.id === expense.moneySourceId)
                    : null;
                return moneySource ? (
                    <span className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
                        <Wallet size={14} />
                        {moneySource.name}
                    </span>
                ) : (
                    <span className="text-sm text-slate-400 dark:text-slate-500">-</span>
                );
            },
        },
        {
            key: 'amount',
            header: 'Valor',
            sortable: true,
            align: 'right',
            cellClassName: 'whitespace-nowrap',
            filterContent: showToolbar ? (
                <FilterPopover active={amountActive}>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Valor</p>
                    <div className="space-y-2">
                        <Input type="number" label="Mínimo" placeholder="0" value={amountMin} onChange={(e) => setAmountMin(e.target.value)} />
                        <Input type="number" label="Máximo" placeholder="Sin límite" value={amountMax} onChange={(e) => setAmountMax(e.target.value)} />
                        {amountActive && (
                            <button type="button" onClick={() => { setAmountMin(''); setAmountMax(''); }} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
                                Limpiar
                            </button>
                        )}
                    </div>
                </FilterPopover>
            ) : undefined,
            render: (expense) => (
                <span className="font-bold text-xs md:text-sm text-slate-900 dark:text-white">
                    -{formatCurrency(expense.amount)}
                </span>
            ),
        },
        {
            key: 'actions',
            header: '',
            headerClassName: 'w-20 md:w-28',
            cellClassName: 'w-20 md:w-28',
            render: (expense) => (
                <div className="flex items-center justify-end gap-1">
                    {expense.receipt ? (
                        // A diferencia de editar/borrar/adjuntar (opacity-0
                        // group-hover), este queda siempre visible: en un
                        // link compartido no hay hover en celular, así que un
                        // ícono que solo aparece al pasar el mouse queda
                        // invisible para esos visitantes.
                        <a
                            href={expense.receipt.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/20 transition-colors"
                            title="Ver soporte"
                        >
                            <Eye size={14} />
                        </a>
                    ) : false && (
                        <ReceiptUploadButton
                            expenseId={expense.id}
                            uploading={receiptUploadState[expense.id] === 'uploading'}
                            onUpload={handleUploadReceipt}
                        />
                    )}
                    {onEditExpense && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onEditExpense(expense.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:text-slate-600 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20 transition-colors opacity-0 group-hover:opacity-100"
                            title="Editar gasto"
                        >
                            <Edit2 size={14} />
                        </button>
                    )}
                    {onDeleteExpense && (
                        <button disabled aria-label="No disponible en modo local"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(expense.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-600 dark:hover:text-rose-400 dark:hover:bg-rose-900/20 transition-colors opacity-0 group-hover:opacity-100"
                            title="Eliminar gasto"
                        >
                            <Trash2 size={14} />
                        </button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className={compact ? '' : 'space-y-4'}>
            {showToolbar && (
                <div className="flex flex-col sm:flex-row gap-3">
                    <Input
                        icon={<Search size={14} />}
                        aria-label="Buscar movimientos" placeholder="Buscar por descripción, categoría o fuente..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="flex-1"
                    />
                    {hasActiveFilters && (
                        <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={clearAllFilters}>
                            Limpiar filtros
                        </Button>
                    )}
                </div>
            )}

            {sortedExpenses.length === 0 ? (
                <div className="text-center py-8 text-slate-400 dark:text-slate-500">
                    <p>No se encontraron gastos con esos filtros</p>
                </div>
            ) : (
                <Table
                    columns={columns}
                    data={sortedExpenses}
                    rowKey={(expense) => expense.id}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSort={handleSort}
                />
            )}
        </div>
    );
};
