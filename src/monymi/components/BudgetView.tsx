import { categorySwatches, defaultCategoryColor, chartTheme } from '../../design-system.ts';
import { TableFrame } from '../../data-table.tsx';
import { PageToolbar } from '../../page-toolbar.tsx';
import { contrastText } from '../utils/color.ts';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GlobalBudget, BudgetCategory, CategoryGroup, Expense } from '../types.ts';
import { Plus, FolderPlus, ReceiptText, Calendar, Trash2, Copy, Wallet, MoreVertical, Edit2, ChevronDown, GripVertical, CheckCircle, Search, Share2, X, Folder, Home, Car, Utensils, Zap, Heart, Briefcase, GraduationCap, Plane, ShoppingCart, Gift, Music, Wifi, Smartphone, Coffee, LayoutList, Table as TableIcon, BarChart3, Filter, Archive, Paperclip } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts';
import { formatCurrency } from '../utils/format.ts';
import { Card } from './ui/Card.tsx';
import { Button } from './ui/Button.tsx';
import { Input } from './ui/Input.tsx';
import { Typography } from './ui/Typography.tsx';
import { FormPage } from './ui/FormPage.tsx';
import { ShareBudgetModal } from './modals/ShareBudgetModal.tsx';
import { AddExpenseModal } from './modals/AddExpenseModal.tsx';
import { EditExpenseModal } from './modals/EditExpenseModal.tsx';
import { ExpenseHistoryCard } from './ExpenseHistoryCard.tsx';
import { InlineEditableCurrency } from './ui/InlineEditableCurrency.tsx';
import { Table, TableColumn } from './ui/Table.tsx';
import { CategoryProgressBar } from './ui/CategoryProgressBar.tsx';
import { getCategoryStats as computeCategoryStats } from '../utils/categoryStats.ts';
import { computeBudgetMetrics } from '../utils/budgetStats.ts';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { useNotify } from '../contexts/NotificationContext.tsx';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
    DragStartEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface BudgetViewProps {
    budgets: GlobalBudget[];
    activeBudgetId: string;
    onAddGlobalBudget: (name: string, initialAmount?: number, copyFromId?: string) => void;
    onEditGlobalBudget: (id: string, name: string, totalBudget?: number) => Promise<void>;
    onDeleteGlobalBudget: (id: string) => Promise<void>;
    onDuplicateGlobalBudget: (id: string, newName?: string) => void;
    onAddCategory: (budgetId: string, name: string, allocatedAmount: number, groupId?: string) => void;
    onEditCategory: (budgetId: string, categoryId: string, name: string, allocatedAmount: number, groupId?: string) => Promise<void>;
    onDeleteCategory: (budgetId: string, categoryId: string) => void;
    onToggleCategoryCompleted: (budgetId: string, categoryId: string) => void;
    onReorderCategories: (budgetId: string, categories: BudgetCategory[]) => void;
    onSetActiveBudget: (id: string) => void;
    onDeleteExpense: (budgetId: string, expenseId: string) => void;
    onAddExpense: (budgetId: string, categoryId: string, amount: number, description: string, isProjected: boolean, moneySourceId?: string, receiptFile?: File | null, date?: string) => Promise<void>;
    onUploadReceipt: (budgetId: string, expenseId: string, file: File) => Promise<void>;
    onRemoveReceipt: (budgetId: string, expenseId: string) => Promise<void>;
    onEditExpenseDetails: (budgetId: string, expenseId: string, updates: Partial<Pick<Expense, 'description' | 'amount' | 'moneySourceId'>>) => Promise<void>;
    moneySources: any[];
    onOpenCreateBudget: () => void;
    onShareBudget: (budgetId: string, includeHistory: boolean, permission: 'view' | 'edit' | 'duplicate') => void;
    onUnshareBudget: (budgetId: string) => void;
    onAddCategoryGroup: (budgetId: string, name: string, color?: string, icon?: string) => Promise<void>;
    onEditCategoryGroup: (budgetId: string, groupId: string, name: string, color?: string, icon?: string) => Promise<void>;
    onDeleteCategoryGroup: (budgetId: string, groupId: string) => void;
    onReorderCategoryGroups: (budgetId: string, groups: CategoryGroup[]) => void;
    onToggleArchive?: (budgetId: string, isArchived: boolean) => void;
}

interface SortableCategoryItemProps {
    category: BudgetCategory;
    stats: any;
    isExpanded: boolean;
    categoryExpenses: any[];
    onToggleExpand: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onToggleCompleted: () => void;
    onDeleteExpense: (budgetId: string, expenseId: string) => void;
    onUploadReceipt: (budgetId: string, expenseId: string, file: File) => Promise<void>;
    onEditExpense: (expenseId: string) => void;
    activeBudgetId: string;
    moneySources: any[];
    onRemoveFromGroup?: () => void;
    groupColor?: string; // Agregar color de grupo opcional
    onEditCategory: (budgetId: string, categoryId: string, name: string, allocatedAmount: number, groupId?: string) => void;
}

const SortableCategoryItem: React.FC<SortableCategoryItemProps> = ({
    category,
    stats,
    isExpanded,
    categoryExpenses,
    onToggleExpand,
    onEdit,
    onDelete,
    onToggleCompleted,
    onDeleteExpense,
    onUploadReceipt,
    onEditExpense,
    activeBudgetId,
    moneySources,
    onRemoveFromGroup,
    groupColor,
    onEditCategory
}) => {
    const { confirm } = useConfirm();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id: category.id, data: { type: 'category', category } });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    // Cerrar menú al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div ref={setNodeRef} style={{
            ...style,
            backgroundColor: groupColor && !category.isCompleted ? `${groupColor}15` : undefined
        }} className={`rounded-xl border transition-all relative ${category.isCompleted
            ? `bg-slate-50 dark:bg-slate-800 ${!groupColor ? 'border-slate-100 dark:border-slate-700' : 'border-transparent'} shadow-sm opacity-80`
            : `hover:shadow-md ${!groupColor ? 'bg-slate-50 dark:bg-slate-800' : ''} border-slate-100 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700`
            }`}>

            {/* Mobile View - Compact (2 Rows) */}
            <div className="flex flex-col pt-2 pb-1.5 px-2 gap-1.5 lg:hidden" onClick={onToggleExpand}>
                {/* Row 1: Header & Values */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0 overflow-hidden flex-1">
                        {/* Drag & Chevron */}
                        <div className="flex items-center -ml-1 shrink-0">
                            <button
                                aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} categoría ${category.name}`} aria-expanded={isExpanded} onClick={(e) => { e.stopPropagation(); onToggleExpand(); }}
                                className="p-1 text-slate-400"
                            >
                                <ChevronDown size={16} className={`transition-transform duration-200 ${isExpanded ? '' : '-rotate-180'}`} />
                            </button>
                            <div {...attributes} {...listeners} aria-label="Reordenar elemento" className="text-slate-300 p-1" onClick={(e) => e.stopPropagation()}>
                                <GripVertical size={14} />
                            </div>
                        </div>

                        {/* Status/Color Dot */}
                        {category.isCompleted ? (
                            <CheckCircle size={14} className="text-success-500 shrink-0" />
                        ) : (
                            <div className="h-3 w-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: groupColor || stats.color }} />
                        )}

                        <span className={`text-sm ${isExpanded ? 'font-bold' : 'font-medium'} text-slate-900 dark:text-white truncate`} title={category.name}>
                            {category.name}
                        </span>
                    </div>

                    {/* Right Side: Values & Menu */}
                    <div className="flex items-center gap-2 shrink-0 ml-1">
                        <div className="flex flex-col items-end leading-none">
                            <div className="flex items-center gap-2 text-xs">
                                <span className="text-slate-500 font-medium">{formatCurrency(stats.spent)}</span>
                                <div onClick={e => e.stopPropagation()}>
                                    <InlineEditableCurrency
                                        value={category.allocatedAmount}
                                        onSave={(val) => onEditCategory(activeBudgetId, category.id, category.name, val, category.groupId)}
                                        className="font-bold text-xs"
                                        style={{ color: groupColor || stats.color }}
                                        isCurrency={true}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Menu Trigger */}
                        <div className="relative">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMenuOpen(!isMenuOpen);
                                }}
                                aria-label={`Opciones de categoría ${category.name}`} aria-expanded={isMenuOpen} className="p-1 text-slate-300 hover:text-slate-500 rounded"
                            >
                                <MoreVertical size={13} />
                            </button>
                            {/* Mobile Menu Dropdown */}
                            {isMenuOpen && (
                                <div
                                    ref={menuRef}
                                    className="absolute top-full right-0 mt-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 py-1 animate-scale-up origin-top-right z-20"
                                >
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setIsMenuOpen(false);
                                            onEdit();
                                        }}
                                        className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                    >
                                        <Edit2 size={14} /> Editar
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setIsMenuOpen(false);
                                            onToggleCompleted();
                                        }}
                                        className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 ${category.isCompleted
                                            ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                            }`}
                                    >
                                        <CheckCircle size={14} /> {category.isCompleted ? 'Marcar incompleto' : 'Marcar completado'}
                                    </button>
                                    {onRemoveFromGroup && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsMenuOpen(false);
                                                onRemoveFromGroup();
                                            }}
                                            className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                        >
                                            <FolderPlus size={14} className="rotate-180" /> Sacar del grupo
                                        </button>
                                    )}
                                    <div className="h-px bg-slate-100 dark:bg-slate-700 my-1"></div>

                                    <button disabled aria-label="No disponible en modo local"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setIsMenuOpen(false);
                                            onDelete();
                                        }}
                                        className="w-full text-left px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 flex items-center gap-2"
                                    >
                                        <Trash2 size={14} /> Eliminar
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Row 2: Progress Bar */}
                <div className="flex items-center gap-2 pl-1 pr-1">
                    <span className="text-xs text-slate-400 font-medium w-6 text-right">
                        {category.isCompleted ? '100' : stats.percentage.toFixed(0)}%
                    </span>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden relative">
                        <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{
                                width: category.isCompleted ? '100%' : `${Math.min(stats.percentage, 100)}%`,
                                backgroundColor: groupColor || (category.isCompleted ? 'var(--color-success)' : 'var(--color-primary)')
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* Desktop View - Hidden on Mobile */}
            <div
                className="w-full text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer group rounded-t-xl hidden lg:block"
                onClick={onToggleExpand}
            >
                {/* sección de lista de las categorias */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-1">
                    {/* Columna 1: Título y Valor (Disponible) */}
                    <div className={`lg:col-span-5 flex items-center justify-between gap-4 pr-4 border-r border-transparent lg:border-slate-100 dark:lg:border-slate-700 ${groupColor ? 'pl-11' : ''}`}>
                        {/* Sección de Título */}
                        <div className="budget-group-label flex items-center gap-2 min-w-0 flex-1">
                            <ChevronDown
                                size={18}
                                className={`text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-all ${isExpanded ? '-rotate-180' : ''}`}
                            />
                            <div
                                className="h-3 w-3 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: groupColor || stats.color }}
                            />
                            {/* Título Categoria dentro de grupo */}
                            <span className={`text-base ${isExpanded ? 'font-bold' : 'font-medium'} text-slate-900 dark:text-white truncate`} title={category.name}>{category.name}</span>
                            {category.isCompleted && (
                                <div className="ml-2 flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full">
                                    <CheckCircle size={12} strokeWidth={3} />
                                    <span className="text-xs font-medium">Completado</span>
                                </div>
                            )}
                        </div>

                        {/* Sección de Valor (Disponible/Asignado) */}
                        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                            {!category.isCompleted && (
                                <InlineEditableCurrency
                                    value={category.allocatedAmount}
                                    onSave={(val) => onEditCategory(activeBudgetId, category.id, category.name, val, category.groupId)}
                                    className="text-base text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap"
                                    isCurrency={true}
                                />
                            )}
                        </div>
                    </div>

                    {/* Columna 2: Barra e Iconos */}
                    <div className="lg:col-span-7 flex items-center gap-4">
                        {/* Barra de Progreso y Estadísticas */}
                        <CategoryProgressBar
                            className="flex-1"
                            stats={stats}
                            allocatedAmount={category.allocatedAmount}
                            isCompleted={category.isCompleted}
                        />

                        {/* Acciones de escritorio */}
                        <div className="hidden lg:flex items-center gap-1 pl-2">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit();
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20 transition-all"
                                title="Editar categoría"
                            >
                                <Edit2 size={18} />
                            </button>
                            {onRemoveFromGroup && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRemoveFromGroup();
                                    }}
                                    className="p-2 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20 transition-all"
                                    title="Sacar del grupo"
                                >
                                    <FolderPlus size={18} className="rotate-180" />
                                </button>
                            )}
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleCompleted();
                                }}
                                className={`p-2 rounded-lg transition-all ${category.isCompleted
                                    ? 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/20'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20'
                                    }`}
                                title={category.isCompleted ? "Marcar como incompleto" : "Marcar como completado"}
                            >
                                <CheckCircle size={18} />
                            </button>
                            <button disabled aria-label="No disponible en modo local"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDelete();
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-900/20 transition-all"
                                title="Eliminar categoría"
                            >
                                <Trash2 size={18} />
                            </button>
                            <div
                                {...attributes}
                                {...listeners}
                                className="p-2 rounded-lg text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400 cursor-grab active:cursor-grabbing transition-all"
                                title="Arrastrar para reordenar"
                            >
                                <GripVertical size={18} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Contenido del acordeón - Lista de gastos */}
            {isExpanded && (
                <div className="px-2 pl-4 md:pl-12 pb-2 border-t border-slate-200 dark:border-slate-700 animate-slide-down">
                    <div className="pt-1 md:pt-2">
                        {categoryExpenses.length === 0 ? (
                            <p className="text-sm text-slate-400 text-center py-4">
                                No hay gastos en esta categoría
                            </p>
                        ) : (
                            <ExpenseHistoryCard
                                expenses={categoryExpenses}
                                categories={[category]}
                                moneySources={moneySources}
                                onDeleteExpense={(expenseId) => onDeleteExpense(activeBudgetId, expenseId)}
                                onUploadReceipt={(expenseId, file) => onUploadReceipt(activeBudgetId, expenseId, file)}
                                onEditExpense={onEditExpense}
                                compact
                                showCategoryLabel={false}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// Constantes para personalización de grupos
const GROUP_COLORS = categorySwatches;

const GROUP_ICONS = {
    'folder': Folder,
    'home': Home,
    'car': Car,
    'food': Utensils,
    'bills': Zap,
    'health': Heart,
    'work': Briefcase,
    'education': GraduationCap,
    'travel': Plane,
    'shopping': ShoppingCart,
    'gift': Gift,
    'leisure': Music,
    'internet': Wifi,
    'phone': Smartphone,
    'coffee': Coffee,
};

interface SortableGroupItemProps {
    group: CategoryGroup;
    activeBudget: GlobalBudget;
    filteredCategories: BudgetCategory[];
    expandedGroups: Set<string>;
    toggleGroupExpand: (id: string) => void;
    setEditingGroup: (group: { id: string, name: string, color?: string, icon?: string }) => void;
    setIsEditingGroup: (val: boolean) => void;
    handleDeleteGroup: (id: string, name: string) => void;
    setNewCatGroupId: (id: string) => void;
    setIsAddingCategory: (val: boolean) => void;
    formatCurrency: (val: number) => string;
    // Props para hijos (categorías)
    openEditCategoryModal: (cat: BudgetCategory) => void;
    handleDeleteCategory: (id: string) => void;
    onToggleCategoryCompleted: (budgetId: string, categoryId: string) => void;
    onDeleteExpense: (budgetId: string, expenseId: string) => void;
    onUploadReceipt: (budgetId: string, expenseId: string, file: File) => Promise<void>;
    onEditExpense: (expenseId: string) => void;
    moneySources: any[];
    onEditCategory: (budgetId: string, categoryId: string, name: string, allocatedAmount: number, groupId?: string) => void;
    expandedCategoryId: string | null;
    setExpandedCategoryId: (id: string | null) => void;
    getCategoryStats: (id: string, amount: number) => any;
    searchQuery: string;
}

const SortableGroupItem: React.FC<SortableGroupItemProps> = ({
    group,
    activeBudget,
    filteredCategories,
    expandedGroups,
    toggleGroupExpand,
    setEditingGroup,
    setIsEditingGroup,
    handleDeleteGroup,
    setNewCatGroupId,
    setIsAddingCategory,
    formatCurrency,
    openEditCategoryModal,
    handleDeleteCategory,
    onToggleCategoryCompleted,
    onDeleteExpense,
    onUploadReceipt,
    onEditExpense,
    moneySources,
    onEditCategory,
    expandedCategoryId,
    setExpandedCategoryId,
    getCategoryStats,
    searchQuery
}) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id: group.id, data: { type: 'group', group } });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const groupCategories = filteredCategories.filter(c => c.groupId === group.id);
    // Manejar caso donde el grupo no tiene categorías si el filtro está activo
    if (searchQuery && groupCategories.length === 0) return null;

    const groupTotalAllocated = groupCategories.reduce((sum, c) => sum + c.allocatedAmount, 0);
    const groupTotalSpent = groupCategories.reduce((sum, c) => {
        const catSpent = activeBudget.expenses
            .filter(e => e.categoryId === c.id)
            .reduce((s, e) => s + e.amount, 0);

        // Incluir monto total asignado si la categoría está completada
        return sum + (c.isCompleted ? Math.max(c.allocatedAmount, catSpent) : catSpent);
    }, 0);

    const isExpanded = expandedGroups.has(group.id);

    const percentage = groupTotalAllocated > 0 ? (groupTotalSpent / groupTotalAllocated) * 100 : 0;
    const color = group.color || defaultCategoryColor; // Usar color de grupo o predeterminado
    const IconComponent = group.icon && GROUP_ICONS[group.icon as keyof typeof GROUP_ICONS] ? GROUP_ICONS[group.icon as keyof typeof GROUP_ICONS] : Folder;

    return (
        // card grouo que contiene las categorias
        <div ref={setNodeRef} style={style} className="space-y-1">
            <div className="group w-full px-1 lg:px-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700 bg-white dark:bg-slate-900 shadow-sm relative">

                {/* Mobile View - Compact */}
                <div className="flex flex-col pt-2 pb-1.5 px-2 gap-1.5 lg:hidden" onClick={() => toggleGroupExpand(group.id)}>
                    {/* Top Row: Name and Values */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0 overflow-hidden flex-1">
                            {/* Drag & Chevron */}
                            <div className="flex items-center -ml-1 shrink-0">
                                <button
                                    aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} grupo ${group.name}`} aria-expanded={isExpanded} onClick={(e) => { e.stopPropagation(); toggleGroupExpand(group.id); }}
                                    className="p-1 text-slate-400"
                                >
                                    <ChevronDown size={16} className={`transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`} />
                                </button>
                                <div {...attributes} {...listeners} aria-label="Reordenar elemento" className="text-slate-300 p-1" onClick={(e) => e.stopPropagation()}>
                                    <GripVertical size={14} />
                                </div>
                            </div>

                            {/* Icon & Name */}
                            <div className="p-1 rounded-md shrink-0" style={{ backgroundColor: `${color}15`, color: color }}>
                                <IconComponent size={14} />
                            </div>
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate" title={group.name}>{group.name}</span>
                        </div>

                        {/* Right Side: Totals & Edit */}
                        <div className="flex items-center gap-2 shrink-0 ml-1">
                            <div className="flex flex-col items-end leading-none">
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="text-slate-500 font-medium">{formatCurrency(groupTotalSpent)}</span>
                                    <span className="font-bold" style={{ color: color }}>{formatCurrency(groupTotalAllocated)}</span>
                                </div>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingGroup({ id: group.id, name: group.name, color: group.color, icon: group.icon });
                                    setIsEditingGroup(true);
                                }}
                                aria-label={`Editar grupo ${group.name}`} className="text-slate-300 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            >
                                <Edit2 size={13} />
                            </button>
                        </div>
                    </div>

                    {/* Bottom Row: Bar & Percentage */}
                    <div className="flex items-center gap-2 pl-1 pr-1">
                        <span className="text-xs text-slate-400 font-medium w-6 text-right">{percentage.toFixed(0)}%</span>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${Math.min(percentage, 100)}%`, backgroundColor: color }} />
                        </div>
                    </div>
                </div>

                {/* Desktop View (Original Grid) */}
                <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-center pr-0" onClick={() => toggleGroupExpand(group.id)}>

                    {/* Columna 1: Título y Valor (Disponible) */}
                    <div className="lg:col-span-5 flex items-center justify-between gap-4 pr-4 border-r border-transparent lg:border-slate-100 dark:lg:border-slate-700 cursor-pointer">
                        {/* Sección de Título */}
                        <div className="flex items-center gap-2 truncate flex-1">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation(); // Detener propagación al padre
                                    toggleGroupExpand(group.id);
                                }}
                                aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} grupo ${group.name}`} aria-expanded={isExpanded} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
                            >
                                <ChevronDown
                                    size={18}
                                    className={`text-slate-400 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
                                />
                            </button>

                            {/* Manejador de arrastre para grupo */}
                            <div
                                {...attributes}
                                {...listeners}
                                className="p-1 text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400 cursor-grab active:cursor-grabbing transition-all"
                                title="Arrastrar grupo"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <GripVertical size={16} />
                            </div>

                            <div
                                className="p-1 rounded-md shrink-0"
                                style={{ backgroundColor: `${color}20`, color: color }}
                            >
                                <IconComponent size={16} />
                            </div>
                            <span className="font-semibold text-slate-900 dark:text-white truncate" title={group.name}>{group.name}</span>
                        </div>

                        {/* Sección de Valor (Disponible) */}
                        <div className="shrink-0">
                            <span
                                className="text-base font-semibold whitespace-nowrap"
                                style={{ color: color }}
                            >
                                {formatCurrency(groupTotalAllocated)}
                            </span>
                        </div>
                    </div>

                    {/* Columna 2: Barra e Iconos */}
                    <div className="lg:col-span-7 flex items-center gap-4 cursor-pointer">
                        <div className="flex-1 flex items-center gap-2">
                            <span className="text-slate-400 text-xs font-medium min-w-[35px]">
                                {percentage.toFixed(0)}%
                            </span>

                            <div className="flex-1 h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden relative">
                                <div
                                    className="h-full rounded-full transition-all duration-500 ease-out"
                                    style={{ width: `${Math.min(percentage, 100)}%`, backgroundColor: color }}
                                />
                            </div>

                            <div className="flex flex-col items-end min-w-[80px]">
                                <div className="flex items-center gap-1">
                                    <span
                                        className="font-medium text-xs whitespace-nowrap"
                                        style={{ color: groupTotalAllocated === 0 ? undefined : color }}
                                    >
                                        {formatCurrency(groupTotalSpent)}
                                    </span>
                                    <span className="text-slate-400 text-xs whitespace-nowrap">/ {formatCurrency(groupTotalAllocated)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Derecha: Acciones - SIEMPRE VISIBLES */}
                        <div className="hidden lg:flex items-center gap-1 pl-2">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingGroup({ id: group.id, name: group.name, color: group.color, icon: group.icon });
                                    setIsEditingGroup(true);
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                                style={{ '--hover-color': color } as React.CSSProperties}
                                title="Editar grupo"
                            >
                                <Edit2 size={18} className="hover:text-[var(--hover-color)]" />
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setNewCatGroupId(group.id);
                                    setIsAddingCategory(true);
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                                style={{ '--hover-color': color } as React.CSSProperties}
                                title="Agregar categoría a este grupo"
                            >
                                <Plus size={18} className="hover:text-[var(--hover-color)]" />
                            </button>
                            <button disabled aria-label="No disponible en modo local"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteGroup(group.id, group.name);
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-900/20 transition-all"
                                title="Eliminar grupo"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <SortableContext
                    items={groupCategories.map(c => c.id)}
                    strategy={verticalListSortingStrategy}
                >
                    <div className="space-y-1 pl-4 border-l-2 ml-2" style={{ borderColor: color }}>
                        {groupCategories.map(cat => {
                            const stats = getCategoryStats(cat.id, cat.allocatedAmount);
                            const categoryExpenses = activeBudget.expenses.filter(e => e.categoryId === cat.id);
                            const isExpanded = expandedCategoryId === cat.id;

                            return (
                                <SortableCategoryItem
                                    key={cat.id}
                                    category={cat}
                                    stats={stats}
                                    isExpanded={isExpanded}
                                    categoryExpenses={categoryExpenses}
                                    onToggleExpand={() => setExpandedCategoryId(isExpanded ? null : cat.id)}
                                    onEdit={() => openEditCategoryModal(cat)}
                                    onDelete={() => handleDeleteCategory(cat.id)}
                                    onToggleCompleted={() => onToggleCategoryCompleted(activeBudget.id, cat.id)}
                                    onDeleteExpense={onDeleteExpense}
                                    onUploadReceipt={onUploadReceipt}
                                    onEditExpense={onEditExpense}
                                    activeBudgetId={activeBudget.id}
                                    moneySources={moneySources}
                                    onEditCategory={onEditCategory}
                                    onRemoveFromGroup={() => onEditCategory(activeBudget.id, cat.id, cat.name, cat.allocatedAmount, undefined)}
                                    groupColor={color}
                                />
                            );
                        })}
                    </div>
                </SortableContext>
            )}
        </div>
    );
};

export const BudgetView: React.FC<BudgetViewProps> = ({
    budgets,
    activeBudgetId,
    onAddGlobalBudget,
    onEditGlobalBudget,
    onDeleteGlobalBudget,
    onDuplicateGlobalBudget,
    onAddCategory,
    onEditCategory,
    onDeleteCategory,
    onToggleCategoryCompleted,
    onReorderCategories,
    onSetActiveBudget,
    onDeleteExpense,
    onAddExpense,
    onUploadReceipt,
    onRemoveReceipt,
    onEditExpenseDetails,
    moneySources,
    onOpenCreateBudget,
    onShareBudget,
    onUnshareBudget,
    onAddCategoryGroup,
    onEditCategoryGroup,
    onDeleteCategoryGroup,
    onReorderCategoryGroups,
    onToggleArchive
}) => {
    const { confirm } = useConfirm();
    const { success: notifySuccess, error: notifyError } = useNotify();
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const handleOpenEditExpense = (expenseId: string) => {
        const expense = activeBudget?.expenses.find(e => e.id === expenseId) || null;
        setEditingExpense(expense);
    };
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    // Estados de Modales
    const [isEditingGlobal, setIsEditingGlobal] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [isAddingExpense, setIsAddingExpense] = useState(false);
    const [isSearchVisible, setIsSearchVisible] = useState(false);
    const [isDuplicating, setIsDuplicating] = useState(false);
    const [duplicateName, setDuplicateName] = useState('');
    const [viewMode, setViewMode] = useState<'list' | 'table' | 'charts' | 'history'>('list');
    const [editingBudget, setEditingBudget] = useState<{ id: string, name: string, amount: string } | null>(null);
    const [showBudgetDetails, setShowBudgetDetails] = useState(false);

    // Estados de Modal de Categoría
    const [isAddingCategory, setIsAddingCategory] = useState(false);
    const [isEditingCategory, setIsEditingCategory] = useState(false);
    const [newCatName, setNewCatName] = useState('');
    const [newCatAmount, setNewCatAmount] = useState('');
    const [newCatGroupId, setNewCatGroupId] = useState<string | undefined>(undefined);
    const [editingCategoryData, setEditingCategoryData] = useState<{ id: string, name: string, amount: string, groupId?: string } | null>(null);

    // Estados de Modal de Grupo
    const [isAddingGroup, setIsAddingGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [newGroupColor, setNewGroupColor] = useState<string>(GROUP_COLORS[0]);
    const [newGroupIcon, setNewGroupIcon] = useState('folder');
    const [isEditingGroup, setIsEditingGroup] = useState(false);
    const [editingGroup, setEditingGroup] = useState<{ id: string, name: string, color?: string, icon?: string } | null>(null);

    // Estado de desplegable
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Estado de Arrastrar y Soltar
    const [activeId, setActiveId] = useState<string | null>(null);

    // Estado de Búsqueda
    const [searchQuery, setSearchQuery] = useState('');

    // Estado de Colapso de Grupo (Ahora estado expandido)
    const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

    // Estado de Filtro de Grupo en Tabla
    const [selectedGroupFilter, setSelectedGroupFilter] = useState<string[]>([]);
    const [isGroupFilterOpen, setIsGroupFilterOpen] = useState(false);
    const filterRef = useRef<HTMLDivElement>(null);
    const filterTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Cerrar filtro al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
                setIsGroupFilterOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleGroupFilter = (groupId: string) => {
        setSelectedGroupFilter(prev => {
            if (prev.includes(groupId)) {
                return prev.filter(id => id !== groupId);
            } else {
                return [...prev, groupId];
            }
        });
    };

    const toggleGroupExpand = (groupId: string) => {
        const newExpanded = new Set(expandedGroups);
        if (newExpanded.has(groupId)) {
            newExpanded.delete(groupId);
        } else {
            newExpanded.add(groupId);
        }
        setExpandedGroups(newExpanded);
    };

    const activeBudget = budgets.find(b => b.id === activeBudgetId);
    const sortedExpenses = activeBudget ? [...activeBudget.expenses].reverse() : [];

    // Calcular métricas del presupuesto
    const budgetMetrics = useMemo(() => computeBudgetMetrics(activeBudget), [activeBudget]);

    // Autocompletar categorías cuando el presupuesto está totalmente gastado
    useEffect(() => {
        if (!activeBudget) return;

        activeBudget.categories.forEach(category => {
            const categoryExpenses = activeBudget.expenses.filter(e => e.categoryId === category.id);
            const totalSpent = categoryExpenses.reduce((sum, e) => sum + e.amount, 0);
            const percentage = (totalSpent / category.allocatedAmount) * 100;

            // Autocompletar si gastado >= 100% y no está ya completado
            if (percentage >= 100 && !category.isCompleted) {
                onToggleCategoryCompleted(activeBudget.id, category.id);
                notifySuccess(`El presupuesto "${category.name}" fue ejecutado satisfactoriamente`, { title: '¡Presupuesto Ejecutado!' });
            }
        });
    }, [activeBudget, onToggleCategoryCompleted, notifySuccess]);

    const filteredCategories = activeBudget?.categories.filter(cat =>
        cat.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

    // Cálculo de datos de gráficos
    const chartData = useMemo(() => {
        if (!activeBudget) return null;

        const getEffectiveSpent = (cat: any) => {
            const realSpent = activeBudget.expenses
                .filter(e => e.categoryId === cat.id)
                .reduce((sum, e) => sum + e.amount, 0);

            return cat.isCompleted ? Math.max(cat.allocatedAmount, realSpent) : realSpent;
        };

        // Preparar datos de gráfico circular
        const pieData = activeBudget.categories.map(cat => {
            const spent = getEffectiveSpent(cat);

            return {
                name: cat.name,
                value: spent,
                color: cat.color,
                percentage: cat.allocatedAmount > 0 ? (spent / cat.allocatedAmount) * 100 : 0
            };
        }).filter(item => item.value > 0);

        // Preparar datos de gráfico circular de grupo - Basado en PRESUPUESTO ASIGNADO
        const groupPieData = (activeBudget.categoryGroups || []).map(group => {
            const groupCategories = activeBudget.categories.filter(c => c.groupId === group.id);
            const groupAllocated = groupCategories.reduce((total, cat) => total + cat.allocatedAmount, 0);

            return {
                name: group.name,
                value: groupAllocated,
                color: group.color || defaultCategoryColor, // Color de respaldo
                percentage: budgetMetrics.totalAllocated > 0 ? (groupAllocated / budgetMetrics.totalAllocated) * 100 : 0
            };
        }).filter(item => item.value > 0);

        // Agregar gastos sin agrupar si los hay
        const ungroupedCategories = activeBudget.categories.filter(c => !c.groupId);
        const ungroupedAllocated = ungroupedCategories.reduce((total, cat) => total + cat.allocatedAmount, 0);

        if (ungroupedAllocated > 0) {
            groupPieData.push({
                name: 'Sin Agrupar',
                value: ungroupedAllocated,
                color: 'var(--color-muted)', // Pizarra 400
                percentage: budgetMetrics.totalAllocated > 0 ? (ungroupedAllocated / budgetMetrics.totalAllocated) * 100 : 0
            });
        }

        // Tendencia de gastos por día (últimos 30 días)
        const last30Days = Array.from({ length: 30 }, (_, i) => {
            const date = new Date();
            date.setDate(date.getDate() - (29 - i));
            return date.toISOString().split('T')[0];
        });

        const trendData = last30Days.map(date => {
            const dayExpenses = activeBudget.expenses
                .filter(e => e.date === date)
                .reduce((sum, e) => sum + e.amount, 0);

            return {
                date: new Date(date + 'T12:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
                amount: dayExpenses
            };
        });

        return { pieData, groupPieData, trendData };
    }, [activeBudget, budgetMetrics.totalSpent]);

    // Cerrar menú al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setOpenMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleEditGlobal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingBudget && editingBudget.name.trim()) {
            try {
                await onEditGlobalBudget(
                    editingBudget.id,
                    editingBudget.name,
                    editingBudget.amount ? Number(editingBudget.amount) : 0
                );
                setIsEditingGlobal(false);
                setEditingBudget(null);
            } catch (error) {
                console.error('Error editing budget:', error);
                notifyError('No se pudo guardar el cambio. Por favor intenta de nuevo.');
            }
        }
    };

    const handleDeleteGlobal = async (id: string) => {
        const isConfirmed = await confirm({
            title: '¿Enviar presupuesto a la papelera?',
            message: 'Se moverá a la Papelera, donde podrás restaurarlo o se borrará definitivamente a los 30 días.',
            confirmText: 'Enviar a la papelera',
            type: 'danger'
        });

        if (isConfirmed) {
            try {
                await onDeleteGlobalBudget(id);
                if (id === activeBudgetId) {
                    const remaining = budgets.filter(b => b.id !== id);
                    if (remaining.length > 0) {
                        onSetActiveBudget(remaining[0].id);
                    }
                }
                setOpenMenuId(null);
            } catch (error) {
                console.error('Error deleting budget:', error);
                notifyError('No se pudo enviar el presupuesto a la papelera. Por favor intenta de nuevo.');
            }
        }
    };

    const openEditModal = (budget: GlobalBudget) => {
        setEditingBudget({
            id: budget.id,
            name: budget.name,
            amount: budget.totalBudget ? budget.totalBudget.toString() : ''
        });
        setIsEditingGlobal(true);
        setOpenMenuId(null);
    };

    const handleCreateCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log('handleCreateCategory called', { newCatName, newCatAmount, activeBudgetId });

        if (!newCatName.trim() || !newCatAmount) {
            console.log('Validation failed', { name: newCatName.trim(), amount: newCatAmount });
            return;
        }

        try {
            console.log('Calling onAddCategory...');
            await onAddCategory(activeBudgetId, newCatName, Number(newCatAmount), newCatGroupId);
            console.log('Category added successfully');
            setNewCatName('');
            setNewCatAmount('');
            setNewCatGroupId(undefined);
            setIsAddingCategory(false);

            notifySuccess('La categoría se ha agregado exitosamente', { title: '¡Categoría creada!' });
        } catch (error) {
            console.error('Error adding category:', error);
            notifyError('Error al agregar la categoría. Por favor intenta de nuevo.');
        }
    };

    const handleEditCategorySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingCategoryData && editingCategoryData.name.trim() && editingCategoryData.amount) {
            try {
                await onEditCategory(
                    activeBudgetId,
                    editingCategoryData.id,
                    editingCategoryData.name,
                    Number(editingCategoryData.amount),
                    editingCategoryData.groupId
                );
                setIsEditingCategory(false);
                setEditingCategoryData(null);
            } catch (error) {
                console.error('Error editing category:', error);
                notifyError('No se pudo guardar el cambio. Por favor intenta de nuevo.');
            }
        }
    };

    const openEditCategoryModal = (cat: BudgetCategory) => {
        setEditingCategoryData({
            id: cat.id,
            name: cat.name,
            amount: cat.allocatedAmount.toString(),
            groupId: cat.groupId
        });
        setIsEditingCategory(true);
    };

    const handleCreateGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newGroupName.trim()) {
            try {
                await onAddCategoryGroup(activeBudgetId, newGroupName, newGroupColor, newGroupIcon);
                setNewGroupName('');
                setNewGroupColor(GROUP_COLORS[0]); // Restablecer a predeterminado
                setNewGroupIcon('folder'); // Restablecer a predeterminado
                setIsAddingGroup(false);
            } catch (error) {
                console.error('Error creating category group:', error);
                notifyError('No se pudo crear el grupo. Por favor intenta de nuevo.');
            }
        }
    };

    const handleEditGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingGroup && editingGroup.name.trim() && activeBudget) {
            try {
                await onEditCategoryGroup(activeBudgetId, editingGroup.id, editingGroup.name, editingGroup.color, editingGroup.icon);
                setEditingGroup(null);
                setIsEditingGroup(false);
            } catch (error) {
                console.error('Error editing category group:', error);
                notifyError('No se pudo guardar el cambio. Por favor intenta de nuevo.');
            }
        }
    };

    const handleDeleteGroup = async (groupId: string, groupName: string) => {
        const isConfirmed = await confirm({
            title: '¿Eliminar Grupo?',
            message: `¿Estás seguro de que deseas eliminar el grupo "${groupName}"? Las categorías dentro del grupo no se eliminarán, pero quedarán sin agrupar.`,
            confirmText: 'Sí, Eliminar',
            type: 'danger'
        });

        if (isConfirmed) {
            onDeleteCategoryGroup(activeBudgetId, groupId);
        }
    };

    const handleDeleteCategory = async (categoryId: string) => {
        const category = activeBudget?.categories.find(c => c.id === categoryId);
        if (!category) return;

        const expenseCount = activeBudget?.expenses.filter(e => e.categoryId === categoryId).length || 0;

        const message = expenseCount > 0
            ? `¿Estás seguro de que deseas eliminar la categoría "${category.name}"? Se eliminarán también ${expenseCount} gasto(s) asociado(s).`
            : `¿Estás seguro de que deseas eliminar la categoría "${category.name}"?`;

        const isConfirmed = await confirm({
            title: '¿Eliminar Categoría?',
            message,
            confirmText: 'Sí, Eliminar',
            type: 'danger'
        });

        if (isConfirmed) {
            try {
                await onDeleteCategory(activeBudgetId, categoryId);
            } catch (error) {
                console.error('Error deleting category:', error);
                notifyError('Error al eliminar la categoría. Por favor intenta de nuevo.');
            }
        }
    };

    const getCategoryStats = (categoryId: string, allocatedAmount: number) =>
        computeCategoryStats(activeBudget?.expenses || [], categoryId, allocatedAmount);

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveId(null);

        if (!over || !activeBudget) return;

        // Comprobar si se arrastra un grupo
        const activeGroupData = active.data.current?.group;
        if (activeGroupData) {
            const oldIndex = activeBudget.categoryGroups?.findIndex(g => g.id === active.id);
            const newIndex = activeBudget.categoryGroups?.findIndex(g => g.id === over.id);

            if (oldIndex !== undefined && newIndex !== undefined && oldIndex !== newIndex && activeBudget.categoryGroups) {
                const newGroups = arrayMove([...activeBudget.categoryGroups], oldIndex, newIndex);
                onReorderCategoryGroups(activeBudget.id, newGroups);
            }
            return;
        }

        // Manejar arrastre de categoría (lógica existente)
        const activeCategory = activeBudget.categories.find(c => c.id === active.id);
        if (!activeCategory) return;

        // Encontrar sobre qué grupo/contenedor estamos arrastrando
        let targetGroupId: string | undefined = undefined;

        // Si se suelta sobre otra categoría, encontrar su grupo
        const overCategory = activeBudget.categories.find(c => c.id === over.id);
        if (overCategory) {
            targetGroupId = overCategory.groupId;
        } else {
            // Comprobar si soltamos sobre un Elemento de Grupo Ordenable (comprobando si over.id es un ID de grupo)
            const overGroup = activeBudget.categoryGroups?.find(g => g.id === over.id);
            if (overGroup) {
                targetGroupId = overGroup.id;
            }
        }

        if (active.id !== over.id) {
            const oldIndex = activeBudget.categories.findIndex(c => c.id === active.id);
            const newIndex = activeBudget.categories.findIndex(c => c.id === over.id);

            // Reordenar visualmente primero
            const newCategories = arrayMove([...activeBudget.categories], oldIndex, newIndex);

            // Actualizar ID de grupo si cambió
            if (activeCategory.groupId !== targetGroupId) {
                onEditCategory(
                    activeBudget.id,
                    activeCategory.id,
                    activeCategory.name,
                    activeCategory.allocatedAmount,
                    targetGroupId
                );
            }

            onReorderCategories(activeBudget.id, newCategories);
        }
    };

    // Shared by both the grouped and ungrouped category rows in the "Tabla"
    // view's expanded-category detail row (was duplicated verbatim in both
    // places before).
    const categoryExpenseColumns: TableColumn<Expense>[] = [
        {
            key: 'date',
            header: 'Fecha',
            cellClassName: 'text-slate-600 dark:text-slate-400',
            render: (expense) => new Date(expense.date + 'T12:00:00').toLocaleDateString('es-CO'),
        },
        {
            key: 'description',
            header: 'Descripción',
            cellClassName: 'text-slate-700 dark:text-slate-300 font-medium',
            render: (expense) => expense.description,
        },
        {
            key: 'source',
            header: 'Fuente',
            cellClassName: 'text-slate-500 text-xs',
            render: (expense) => moneySources.find((s: any) => s.id === expense.moneySourceId)?.name || 'N/A',
        },
        {
            key: 'amount',
            header: 'Monto',
            align: 'right',
            cellClassName: 'text-rose-600 dark:text-rose-400 font-medium',
            render: (expense) => `-${formatCurrency(expense.amount)}`,
        },
        {
            key: 'receipt',
            header: '',
            align: 'center',
            cellClassName: 'w-10',
            render: (expense) => expense.receipt ? (
                <a
                    href={expense.receipt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    title="Ver soporte"
                    className="inline-flex text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                >
                    <Paperclip size={14} />
                </a>
            ) : null,
        },
    ];

    if (isEditingGlobal && editingBudget) {
        return (
            <FormPage icon={<Wallet size={22} />} title="Editar Presupuesto" subtitle="Actualiza el nombre y el monto total" onBack={() => setIsEditingGlobal(false)}>
                <form onSubmit={handleEditGlobal} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Input
                        autoFocus
                        required
                        label="Nombre"
                        value={editingBudget.name}
                        onChange={e => setEditingBudget({ ...editingBudget, name: e.target.value })}
                    />
                    <Input
                        type="number"
                        placeholder="0"
                        label="Monto Total"
                        value={editingBudget.amount}
                        onChange={e => setEditingBudget({ ...editingBudget, amount: e.target.value })}
                        icon={<Wallet size={16} />}
                    />
                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIsEditingGlobal(false)}>Cancelar</Button>
                        <Button type="submit">Guardar Cambios</Button>
                    </div>
                </form>
            </FormPage>
        );
    }

    if (isAddingCategory) {
        return (
            <FormPage icon={<FolderPlus size={22} />} title="Nueva Categoría de Gasto" subtitle="Asigna un nombre y un monto para esta categoría" onBack={() => setIsAddingCategory(false)}>
                <form onSubmit={handleCreateCategory} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Input
                        autoFocus
                        required
                        label="Nombre (ej. Recreación)"
                        value={newCatName}
                        onChange={e => setNewCatName(e.target.value)}
                    />
                    <Input
                        type="number"
                        required
                        placeholder="0"
                        label="Monto Asignado"
                        value={newCatAmount}
                        onChange={e => setNewCatAmount(e.target.value)}
                    />

                    <div className="lg:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Grupo (Opcional)
                        </label>
                        <select
                            value={newCatGroupId || ''}
                            onChange={(e) => setNewCatGroupId(e.target.value || undefined)}
                            className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                        >
                            <option value="">Sin Agrupar</option>
                            {activeBudget?.categoryGroups?.map(group => (
                                <option key={group.id} value={group.id}>{group.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIsAddingCategory(false)}>Cancelar</Button>
                        <Button type="submit">Guardar</Button>
                    </div>
                </form>
            </FormPage>
        );
    }

    if (isEditingCategory && editingCategoryData) {
        return (
            <FormPage icon={<FolderPlus size={22} />} title="Editar Categoría" subtitle="Actualiza el nombre y el monto asignado" onBack={() => setIsEditingCategory(false)}>
                <form onSubmit={handleEditCategorySubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Input
                        autoFocus
                        required
                        label="Nombre"
                        value={editingCategoryData.name}
                        onChange={e => setEditingCategoryData({ ...editingCategoryData, name: e.target.value })}
                    />
                    <Input
                        type="number"
                        required
                        placeholder="0"
                        label="Monto Asignado"
                        value={editingCategoryData.amount}
                        onChange={e => setEditingCategoryData({ ...editingCategoryData, amount: e.target.value })}
                    />

                    <div className="lg:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Grupo
                        </label>
                        <select
                            value={editingCategoryData.groupId || ''}
                            onChange={e => setEditingCategoryData({ ...editingCategoryData, groupId: e.target.value || undefined })}
                            className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                        >
                            <option value="">Sin Agrupar</option>
                            {activeBudget?.categoryGroups?.map(group => (
                                <option key={group.id} value={group.id}>{group.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIsEditingCategory(false)}>Cancelar</Button>
                        <Button type="submit">Guardar Cambios</Button>
                    </div>
                </form>
            </FormPage>
        );
    }

    if (isAddingGroup) {
        return (
            <FormPage icon={<Folder size={22} />} title="Nuevo Grupo" subtitle="Organiza tus categorías en un grupo" onBack={() => setIsAddingGroup(false)}>
                <form onSubmit={handleCreateGroup} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="lg:col-span-2">
                        <Input
                            autoFocus
                            required
                            label="Nombre del Grupo"
                            value={newGroupName}
                            onChange={e => setNewGroupName(e.target.value)}
                            placeholder="ej. Gastos Fijos"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Color</label>
                        <div className="flex flex-wrap gap-2">
                            {GROUP_COLORS.map(color => (
                                <button
                                    key={color}
                                    type="button"
                                    aria-label={`Color ${color}`} aria-pressed={newGroupColor === color} onClick={() => setNewGroupColor(color)}
                                    className={`w-8 h-8 rounded-full transition-transform ${newGroupColor === color ? 'scale-110 ring-2 ring-offset-2 ring-slate-400' : 'hover:scale-105'}`}
                                    style={{ backgroundColor: color }}
                                />
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Icono</label>
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                            {Object.entries(GROUP_ICONS).map(([key, Icon]) => (
                                <button
                                    key={key}
                                    type="button"
                                    aria-label={`Icono ${key}`} aria-pressed={newGroupIcon === key} onClick={() => setNewGroupIcon(key)}
                                    className={`p-2 rounded-lg transition-colors ${newGroupIcon === key
                                        ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                                        : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                >
                                    <Icon size={20} />
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIsAddingGroup(false)}>Cancelar</Button>
                        <Button type="submit">Crear Grupo</Button>
                    </div>
                </form>
            </FormPage>
        );
    }

    if (isEditingGroup && editingGroup) {
        return (
            <FormPage icon={<Folder size={22} />} title="Editar Grupo" subtitle="Actualiza el nombre, color e ícono" onBack={() => setIsEditingGroup(false)}>
                <form onSubmit={handleEditGroup} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="lg:col-span-2">
                        <Input
                            autoFocus
                            required
                            label="Nombre del Grupo"
                            value={editingGroup.name}
                            onChange={e => setEditingGroup({ ...editingGroup, name: e.target.value })}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Color</label>
                        <div className="flex flex-wrap gap-2">
                            {GROUP_COLORS.map(color => (
                                <button
                                    key={color}
                                    type="button"
                                    aria-label={`Color ${color}`} aria-pressed={editingGroup.color === color} onClick={() => setEditingGroup({ ...editingGroup, color })}
                                    className={`w-8 h-8 rounded-full transition-transform ${editingGroup.color === color ? 'scale-110 ring-2 ring-offset-2 ring-slate-400' : 'hover:scale-105'}`}
                                    style={{ backgroundColor: color }}
                                />
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Icono</label>
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                            {Object.entries(GROUP_ICONS).map(([key, Icon]) => (
                                <button
                                    key={key}
                                    type="button"
                                    aria-label={`Icono ${key}`} aria-pressed={editingGroup.icon === key} onClick={() => setEditingGroup({ ...editingGroup, icon: key })}
                                    className={`p-2 rounded-lg transition-colors ${editingGroup.icon === key
                                        ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                                        : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                >
                                    <Icon size={20} />
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIsEditingGroup(false)}>Cancelar</Button>
                        <Button type="submit">Guardar Cambios</Button>
                    </div>
                </form>
            </FormPage>
        );
    }

    if (isAddingExpense) {
        return (
            <AddExpenseModal
                onClose={() => setIsAddingExpense(false)}
                budgets={budgets}
                moneySources={moneySources}
                onAddExpense={onAddExpense}
                preSelectedBudgetId={activeBudgetId}
            />
        );
    }

    if (editingExpense) {
        return (
            <EditExpenseModal
                onClose={() => setEditingExpense(null)}
                expense={editingExpense}
                moneySources={moneySources}
                onSave={(expenseId, updates) => onEditExpenseDetails(activeBudgetId, expenseId, updates)}
                onUploadReceipt={(expenseId, file) => onUploadReceipt(activeBudgetId, expenseId, file)}
                onRemoveReceipt={(expenseId) => onRemoveReceipt(activeBudgetId, expenseId)}
            />
        );
    }

    if (isSharing && activeBudget) {
        return (
            <ShareBudgetModal
                onClose={() => setIsSharing(false)}
                budget={activeBudget}
                onShare={async (...args) => { await onShareBudget(...args); }}
                onUnshare={async (...args) => { await onUnshareBudget(...args); }}
            />
        );
    }

    return (
        <div className="space-y-8">

            {budgets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                    <div className="bg-emerald-100 dark:bg-emerald-900/30 p-6 rounded-full mb-6 text-emerald-600 dark:text-emerald-400">
                        <Wallet size={48} />
                    </div>
                    <Typography variant="h1" as="h2" className="mb-2">No tienes presupuestos</Typography>
                    <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-md">Crea tu primer presupuesto para comenzar a organizar tus gastos.</p>
                    <Button onClick={onOpenCreateBudget}>Crear Presupuesto</Button>
                </div>
            ) : !activeBudget ? (
                <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                    <p className="text-slate-500 dark:text-slate-400">Selecciona un presupuesto del menú lateral para ver los detalles.</p>
                </div>
            ) : (
                <div className="space-y-4 bg-slate-50 dark:bg-slate-900 pb-24 sm:pb-0">

                    <PageToolbar label="Presupuesto" context={<div className="budget-title-row flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="flex items-center gap-1 min-w-0 ">
                                <Typography variant="h2" className="tracking-tight truncate max-w-[200px] sm:max-w-md">
                                    {activeBudget.name}
                                </Typography>
                                <div className="relative" ref={menuRef}>
                                    <button
                                        aria-label="Opciones del presupuesto" aria-expanded={openMenuId === 'header-menu'}
                                        onClick={() => setOpenMenuId(openMenuId ? null : 'header-menu')}
                                        className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
                                    >
                                        <MoreVertical size={20} />
                                    </button>
                                    {openMenuId === 'header-menu' && (
                                        <div className="absolute top-full left-0 mt-2 z-50 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 py-1 animate-scale-up origin-top-left">
                                            <button
                                                onClick={() => openEditModal(activeBudget)}
                                                className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                            >
                                                <Edit2 size={14} className="text-emerald-500" /> Editar
                                            </button>
                                            <div className="h-px bg-slate-100 dark:bg-slate-700 my-1"></div>
                                            <button
                                                onClick={() => {
                                                    setDuplicateName(`${activeBudget.name} (Copia)`);
                                                    setIsDuplicating(true);
                                                    setOpenMenuId(null);
                                                }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                            >
                                                <Copy size={14} /> Duplicar
                                            </button>
                                            <button
                                                onClick={async () => {
                                                    setOpenMenuId(null);
                                                    const confirmed = await confirm({
                                                        title: '¿Archivar presupuesto?',
                                                        message: 'El presupuesto se moverá a la sección de archivados. Podrás restaurarlo después.',
                                                        confirmText: 'Archivar',
                                                        type: 'info'
                                                    });
                                                    if (confirmed && onToggleArchive) {
                                                        onToggleArchive(activeBudget.id, true);
                                                    }
                                                }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                            >
                                                <Archive size={14} /> Archivar
                                            </button>
                                            <div className="h-px bg-slate-100 dark:bg-slate-700 my-1"></div>
                                            <button disabled aria-label="No disponible en modo local"
                                                onClick={() => handleDeleteGlobal(activeBudget.id)}
                                                className="w-full text-left px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 flex items-center gap-2"
                                            >
                                                <Trash2 size={14} /> Eliminar
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>


                        </div>}>
                        <div className="budget-header-tools flex flex-wrap items-center gap-4">
                            {/* Botones de Acción */}
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                <Button
                                    variant="primary"
                                    className="h-9 px-2.5 sm:px-4 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white border-none shadow-sm shadow-emerald-200 dark:shadow-none text-xs sm:text-sm"
                                    onClick={() => setIsAddingExpense(true)}
                                >
                                    + Gasto
                                </Button>
                                <Button
                                    variant="outline"
                                    className="h-9 px-2.5 sm:px-4 rounded-full border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-400 dark:hover:bg-emerald-900/20 text-xs sm:text-sm"
                                    onClick={() => setIsAddingCategory(true)}
                                >
                                    + Categoría
                                </Button>
                                <Button
                                    variant="outline"
                                    className="h-9 px-2.5 sm:px-4 rounded-full border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-400 dark:hover:bg-emerald-900/20 text-xs sm:text-sm"
                                    onClick={() => setIsAddingGroup(true)}
                                >
                                    <FolderPlus size={16} className="mr-1 hidden sm:inline" /> <FolderPlus size={16} className="sm:hidden" /> <span className="hidden sm:inline">Grupo</span><span className="sm:hidden">Grupo</span>
                                </Button>
                            </div>

                            {/* Selector de Vistas y Herramientas */}
                            <div className="flex items-center gap-4 ">
                                {/* Switcher */}
                                <div className="flex items-center gap-2 ">
                                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider hidden xl:block">Vistas:</span>
                                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
                                        <button
                                            aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}
                                            className={`p-1.5 px-3 flex items-center gap-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                                            title="Vista de Lista"
                                        >
                                            <LayoutList size={16} />
                                            <span className="text-xs font-medium hidden sm:inline">Card</span>
                                        </button>
                                        <button
                                            aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')}
                                            className={`p-1.5 px-3 flex items-center gap-2 rounded-md transition-all ${viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                                            title="Vista de Tabla"
                                        >
                                            <TableIcon size={16} />
                                            <span className="text-xs font-medium hidden sm:inline">Tabla</span>
                                        </button>
                                        <button
                                            aria-pressed={viewMode === 'charts'} onClick={() => setViewMode('charts')}
                                            className={`p-1.5 px-3 flex items-center gap-2 rounded-md transition-all ${viewMode === 'charts' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                                            title="Vista de Gráficas"
                                        >
                                            <BarChart3 size={16} />
                                            <span className="text-xs font-medium hidden sm:inline">Gráfica</span>
                                        </button>
                                        <button
                                            aria-pressed={viewMode === 'history'} onClick={() => setViewMode('history')}
                                            className={`p-1.5 px-3 flex items-center gap-2 rounded-md transition-all ${viewMode === 'history' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                                            title="Historial de Movimientos"
                                        >
                                            <ReceiptText size={16} />
                                            <span className="text-xs font-medium hidden sm:inline">Historial</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 text-slate-400 border-l pl-2 ml-2 border-slate-200 dark:border-slate-700 ">
                                    <button disabled aria-label="No disponible en modo local" onClick={() => setIsSharing(true)} className="p-1.5 hover:text-emerald-600 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="Compartir">
                                        <Share2 size={16} />
                                    </button>
                                    <div className="relative">
                                        {isSearchVisible ? (
                                            <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center bg-white dark:bg-slate-800 border rounded-lg shadow-lg z-50">
                                                <input
                                                    type="text"
                                                    aria-label="Buscar categorías" placeholder="Buscar..."
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    autoFocus
                                                    className="w-40 pl-3 py-1 text-sm bg-transparent outline-none"
                                                    onBlur={() => !searchQuery && setIsSearchVisible(false)}
                                                />
                                            </div>
                                        ) : (
                                            <button onClick={() => setIsSearchVisible(true)} className="p-1.5 hover:text-emerald-600 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="Buscar">
                                                <Search size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </PageToolbar>
{/* Fila 2: Progreso */}
                        <div className="budget-header-progress w-full ">
                            <div className="text-xs font-medium text-slate-500 mb-1.5 flex justify-between">
                                <span>Progreso: {budgetMetrics.percentage.toFixed(1)}%</span>
                            </div>
                            <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-emerald-500 transition-all duration-500 ease-out"
                                    style={{ width: `${Math.min(budgetMetrics.percentage, 100)}%` }}
                                />
                            </div>
                        </div>
                    {/* Sección de Métricas Globales (Visible en todas las vistas) */}
                    <div className="mb-2 px-1 ">
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2 text-sm text-slate-600 dark:text-slate-400 gap-y-3">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                                <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">Asignado:</span>
                                <InlineEditableCurrency
                                    value={budgetMetrics.totalAllocated}
                                    onSave={(val) => onEditGlobalBudget(activeBudget.id, activeBudget.name, val)}
                                    className="font-bold text-slate-900 dark:text-white"
                                    isCurrency={true}
                                />
                            </div>
                            <div className="hidden sm:block w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400" title="Incluye la asignación de categorías marcadas como completadas">Ejecutado:</span>
                                <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(budgetMetrics.totalSpent)}</span>
                            </div>
                            <div className="hidden sm:block w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">Disponible:</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(budgetMetrics.totalAvailable)}</span>
                            </div>
                            <div className="hidden sm:block w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">Categorizado:</span>
                                <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(budgetMetrics.categoriesAllocated)}</span>
                            </div>
                            <div className="hidden sm:block w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">Saldo:</span>
                                <span className={`font-bold ${budgetMetrics.saldo < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                                    {formatCurrency(budgetMetrics.saldo)}
                                </span>
                            </div>
                        </div>
                    </div>
                    {viewMode === 'list' && (
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragStart={handleDragStart}
                            onDragEnd={handleDragEnd}
                        >
                            <div className="space-y-6 animate-fade-in ">

                                {filteredCategories.length > 0 || (activeBudget.categoryGroups && activeBudget.categoryGroups.length > 0) ? (
                                    <div className="space-y-6  p-2">
                                        {/* Sección de Grupos */}
                                        <SortableContext
                                            items={activeBudget.categoryGroups?.map(g => g.id) || []}
                                            strategy={verticalListSortingStrategy}
                                        >
                                            <div className="space-y-2 ">
                                                {activeBudget.categoryGroups?.map(group => (
                                                    <SortableGroupItem
                                                        key={group.id}
                                                        group={group}
                                                        activeBudget={activeBudget}
                                                        filteredCategories={filteredCategories}
                                                        expandedGroups={expandedGroups}
                                                        toggleGroupExpand={toggleGroupExpand}
                                                        setEditingGroup={setEditingGroup}
                                                        setIsEditingGroup={setIsEditingGroup}
                                                        handleDeleteGroup={handleDeleteGroup}
                                                        setNewCatGroupId={setNewCatGroupId}
                                                        setIsAddingCategory={setIsAddingCategory}
                                                        formatCurrency={formatCurrency}
                                                        openEditCategoryModal={openEditCategoryModal}
                                                        handleDeleteCategory={handleDeleteCategory}
                                                        onToggleCategoryCompleted={onToggleCategoryCompleted}
                                                        onDeleteExpense={onDeleteExpense}
                                                        onUploadReceipt={onUploadReceipt}
                                                        onEditExpense={handleOpenEditExpense}
                                                        moneySources={moneySources}
                                                        onEditCategory={onEditCategory}
                                                        expandedCategoryId={expandedCategoryId}
                                                        setExpandedCategoryId={setExpandedCategoryId}
                                                        getCategoryStats={getCategoryStats}
                                                        searchQuery={searchQuery}
                                                    />
                                                ))}
                                            </div>
                                        </SortableContext>

                                        {/* Renderizar Categorías Sin Agrupar */}
                                        <SortableContext
                                            items={filteredCategories.filter(c => !c.groupId).map(c => c.id)}
                                            strategy={verticalListSortingStrategy}
                                        >
                                            {(() => {
                                                const ungroupedCategories = filteredCategories.filter(c => !c.groupId);
                                                if (ungroupedCategories.length === 0 && (activeBudget.categoryGroups?.length || 0) > 0) return null;

                                                return (
                                                    <div className="space-y-3 pt-4 ">
                                                        {(activeBudget.categoryGroups?.length || 0) > 0 && ungroupedCategories.length > 0 && (
                                                            <div className="px-2 pb-1">
                                                                <Typography variant="muted" as="h3" className="font-bold text-slate-400 uppercase tracking-wider">Sin Agrupar</Typography>
                                                            </div>
                                                        )}
                                                        {ungroupedCategories.map(cat => {
                                                            const stats = getCategoryStats(cat.id, cat.allocatedAmount);
                                                            const categoryExpenses = activeBudget.expenses.filter(e => e.categoryId === cat.id);
                                                            const isExpanded = expandedCategoryId === cat.id;

                                                            return (
                                                                <SortableCategoryItem
                                                                    key={cat.id}
                                                                    category={cat}
                                                                    stats={stats}
                                                                    isExpanded={isExpanded}
                                                                    categoryExpenses={categoryExpenses}
                                                                    onToggleExpand={() => setExpandedCategoryId(isExpanded ? null : cat.id)}
                                                                    onEdit={() => openEditCategoryModal(cat)}
                                                                    onDelete={() => handleDeleteCategory(cat.id)}
                                                                    onToggleCompleted={() => onToggleCategoryCompleted(activeBudget.id, cat.id)}
                                                                    onDeleteExpense={onDeleteExpense}
                                                                    onUploadReceipt={onUploadReceipt}
                                                                    onEditExpense={handleOpenEditExpense}
                                                                    activeBudgetId={activeBudget.id}
                                                                    moneySources={moneySources}
                                                                 onEditCategory={onEditCategory}/>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            })()}
                                        </SortableContext>
                                    </div>
                                ) : (
                                    <div className="py-12 text-center text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-700  rounded-2xl">
                                        <p>No hay categorías creadas aún para este presupuesto.</p>
                                        {activeBudget.totalBudget && activeBudget.totalBudget > 0 && (
                                            <p className="mt-2 text-emerald-600 dark:text-emerald-400 font-medium">
                                                Presupuesto disponible: {formatCurrency(activeBudget.totalBudget)}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </DndContext>
                    )}

                    {viewMode === 'table' && (
                        /* Tabla view will go here */
                        <TableFrame minWidth={1256} label="Categorías del presupuesto" className="budget-category-table" columnKeys={["category", "group", "assigned", "spent", "available", "progress", "actions"]}>
                                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                                    <tr>
                                        <th scope="col" className="px-6 py-4">Categoría</th>
                                        <th scope="col" className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                Grupo
                                                <div className="relative" ref={filterRef}>
                                                    <button
                                                        aria-label="Filtrar por grupo" aria-expanded={isGroupFilterOpen} onClick={() => setIsGroupFilterOpen(!isGroupFilterOpen)}
                                                        className={`p-1 rounded-md transition-colors ${selectedGroupFilter.length > 0 ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 hover:text-slate-600'}`}
                                                    >
                                                        <Filter size={14} fill={selectedGroupFilter.length > 0 ? "currentColor" : "none"} />
                                                    </button>
                                                    {isGroupFilterOpen && (
                                                        <div
                                                            className="absolute left-0 top-full mt-2 w-56 bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-100 dark:border-slate-700 z-50 py-1 animate-scale-up origin-top-left"
                                                            onMouseEnter={() => {
                                                                if (filterTimeoutRef.current) {
                                                                    clearTimeout(filterTimeoutRef.current);
                                                                    filterTimeoutRef.current = null;
                                                                }
                                                            }}
                                                            onMouseLeave={() => {
                                                                filterTimeoutRef.current = setTimeout(() => {
                                                                    setIsGroupFilterOpen(false);
                                                                }, 500);
                                                            }}
                                                        >
                                                            <div className="max-h-[80vh] overflow-y-auto">
                                                                {activeBudget.categoryGroups?.map(group => (
                                                                    <button
                                                                        key={group.id}
                                                                        onClick={() => toggleGroupFilter(group.id)}
                                                                        className="w-full px-4 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2"
                                                                    >
                                                                        <div className={`w-4 h-4 rounded border flex items-center justify-center ${selectedGroupFilter.includes(group.id) ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                                                                            {selectedGroupFilter.includes(group.id) && <CheckCircle size={10} />}
                                                                        </div>
                                                                        <span style={{ color: group.color }}>{group.name}</span>
                                                                    </button>
                                                                ))}
                                                                <button
                                                                    onClick={() => toggleGroupFilter('ungrouped')}
                                                                    className="w-full px-4 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2 border-t border-slate-100 dark:border-slate-700 mt-1 pt-2"
                                                                >
                                                                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${selectedGroupFilter.includes('ungrouped') ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                                                                        {selectedGroupFilter.includes('ungrouped') && <CheckCircle size={10} />}
                                                                    </div>
                                                                    <span className="text-slate-500">Sin Agrupar</span>
                                                                </button>
                                                            </div>
                                                            {selectedGroupFilter.length > 0 && (
                                                                <div className="p-2 border-t border-slate-100 dark:border-slate-700">
                                                                    <button
                                                                        onClick={() => setSelectedGroupFilter([])}
                                                                        className="w-full py-1 text-xs text-center text-rose-500 hover:text-rose-600 font-medium"
                                                                    >
                                                                        Limpiar Filtros
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </th>
                                        <th data-align="right" scope="col" className="px-6 py-4 text-right">Asignado</th>
                                        <th data-align="right" scope="col" className="px-6 py-4 text-right">Ejecutado</th>
                                        <th data-align="right" scope="col" className="px-6 py-4 text-right">Disponible</th>
                                        <th data-align="center" scope="col" className="px-6 py-4 text-center">Progreso</th>
                                        <th data-align="right" scope="col" className="px-6 py-4 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {activeBudget.categoryGroups?.map(group => {
                                        if (selectedGroupFilter.length > 0 && !selectedGroupFilter.includes(group.id)) return null;
                                        const groupCategories = filteredCategories.filter(c => c.groupId === group.id);
                                        if (groupCategories.length === 0 && filteredCategories.length !== activeBudget.categories.length) return null; // Filtering

                                        const groupTotalAllocated = groupCategories.reduce((sum, cat) => sum + cat.allocatedAmount, 0);
                                        const groupTotalSpent = groupCategories.reduce((sum, cat) => {
                                            const stats = getCategoryStats(cat.id, cat.allocatedAmount);
                                            return sum + stats.spent;
                                        }, 0);

                                        return (
                                            <React.Fragment key={group.id}>
                                                {groupCategories.map(cat => {
                                                    const stats = getCategoryStats(cat.id, cat.allocatedAmount);
                                                    return (
                                                        <React.Fragment key={cat.id}>
                                                            <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                                                                <td className="px-6 py-3">
                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            aria-label={`Detalles de ${cat.name}`} aria-expanded={expandedCategoryId === cat.id} onClick={() => setExpandedCategoryId(expandedCategoryId === cat.id ? null : cat.id)}
                                                                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                                                                        >
                                                                            <ChevronDown size={16} className={`transition-transform duration-200 ${expandedCategoryId === cat.id ? 'rotate-180' : ''}`} />
                                                                        </button>
                                                                        {cat.icon && <span className="mr-2 text-lg">{cat.icon}</span>}
                                                                        <input
                                                                            type="text"
                                                                            title={cat.name} aria-label={`Nombre de categoría: ${cat.name}`} defaultValue={cat.name}
                                                                            className="bg-transparent border-none outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1.5 py-0.5 w-full font-medium text-slate-700 dark:text-slate-300 transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                            onBlur={(e) => {
                                                                                if (e.target.value !== cat.name) {
                                                                                    onEditCategory(activeBudget.id, cat.id, e.target.value, cat.allocatedAmount, cat.groupId);
                                                                                }
                                                                            }}
                                                                            onKeyDown={(e) => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.currentTarget.blur();
                                                                                }
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-3">
                                                                    <span
                                                                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white shadow-sm whitespace-nowrap"
                                                                        style={{ backgroundColor: group.color || defaultCategoryColor, color: contrastText(group.color || defaultCategoryColor) }}
                                                                    >
                                                                        {group.name}
                                                                    </span>
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right font-medium">
                                                                    <input
                                                                        type="text"
                                                                        aria-label={`Asignado a ${cat.name}`} defaultValue={formatCurrency(cat.allocatedAmount)}
                                                                        className="bg-transparent border-none outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1.5 py-0.5 w-full text-right font-medium text-slate-900 dark:text-white transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                        onBlur={(e) => {
                                                                            const val = Number(e.target.value.replace(/[^0-9.-]+/g, ""));
                                                                            if (!isNaN(val) && val !== cat.allocatedAmount) {
                                                                                onEditCategory(activeBudget.id, cat.id, cat.name, val, cat.groupId);
                                                                            }
                                                                            e.target.value = formatCurrency(val); // Re-format on blur
                                                                        }}
                                                                        onFocus={(e) => {
                                                                            e.target.value = cat.allocatedAmount.toString(); // Show raw number on focus
                                                                            e.target.select();
                                                                        }}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') {
                                                                                e.currentTarget.blur();
                                                                            }
                                                                        }}
                                                                    />
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right text-slate-600 dark:text-slate-400">
                                                                    {formatCurrency(stats.spent)}
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                                                    {formatCurrency(cat.allocatedAmount - stats.spent)}
                                                                </td>
                                                                <td className="px-6 py-3 flex justify-center">
                                                                    <div className="w-24 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-2">
                                                                        <div
                                                                            className={`h-full ${stats.percentage > 100 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                                                            style={{ width: `${Math.min(stats.percentage, 100)}%` }}
                                                                        ></div>
                                                                    </div>
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right">
                                                                    <div className="flex justify-end gap-2">
                                                                        <button disabled aria-label="No disponible en modo local" onClick={() => handleDeleteCategory(cat.id)} className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm" title="Eliminar">
                                                                            <Trash2 size={14} />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                            {expandedCategoryId === cat.id && (
                                                                <tr className="bg-slate-50 dark:bg-slate-800 shadow-inner">
                                                                    <td colSpan={7} className="px-6 py-4">
                                                                        <div className="pl-8">
                                                                            <Typography variant="muted" as="h4" className="font-semibold uppercase tracking-wider mb-3">Gastos Registrados</Typography>
                                                                            {activeBudget.expenses.filter(e => e.categoryId === cat.id).length > 0 ? (
                                                                                <Table
                                                                                    columns={categoryExpenseColumns}
                                                                                    data={activeBudget.expenses.filter(e => e.categoryId === cat.id)}
                                                                                    rowKey={(expense) => expense.id}
                                                                                />
                                                                            ) : (
                                                                                <p className="text-slate-400 text-sm italic">No hay gastos registrados en esta categoría.</p>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </React.Fragment>
                                        );
                                    })}
                                    {/* Ungrouped */}
                                    {(() => {
                                        if (selectedGroupFilter.length > 0 && !selectedGroupFilter.includes('ungrouped')) return null;
                                        const ungroupedCategories = filteredCategories.filter(c => !c.groupId);
                                        if (ungroupedCategories.length === 0) return null;

                                        return (
                                            <React.Fragment>
                                                {ungroupedCategories.map(cat => {
                                                    const stats = getCategoryStats(cat.id, cat.allocatedAmount);
                                                    return (
                                                        <React.Fragment key={cat.id}>
                                                            <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                                                                <td className="px-6 py-3">
                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            aria-label={`Detalles de ${cat.name}`} aria-expanded={expandedCategoryId === cat.id} onClick={() => setExpandedCategoryId(expandedCategoryId === cat.id ? null : cat.id)}
                                                                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                                                                        >
                                                                            <ChevronDown size={16} className={`transition-transform duration-200 ${expandedCategoryId === cat.id ? 'rotate-180' : ''}`} />
                                                                        </button>
                                                                        {cat.icon && <span className="mr-2 text-lg">{cat.icon}</span>}
                                                                        <input
                                                                            type="text"
                                                                            title={cat.name} aria-label={`Nombre de categoría: ${cat.name}`} defaultValue={cat.name}
                                                                            className="bg-transparent border-none outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1.5 py-0.5 w-full font-medium text-slate-700 dark:text-slate-300 transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                            onBlur={(e) => {
                                                                                if (e.target.value !== cat.name) {
                                                                                    onEditCategory(activeBudget.id, cat.id, e.target.value, cat.allocatedAmount, cat.groupId);
                                                                                }
                                                                            }}
                                                                            onKeyDown={(e) => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.currentTarget.blur();
                                                                                }
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-3">
                                                                    <span className="text-slate-400 text-xs uppercase tracking-wider pl-2">Sin Agrupar</span>
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right font-medium">
                                                                    <input
                                                                        type="text"
                                                                        aria-label={`Asignado a ${cat.name}`} defaultValue={formatCurrency(cat.allocatedAmount)}
                                                                        className="bg-transparent border-none outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1.5 py-0.5 w-full text-right font-medium text-slate-900 dark:text-white transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                        onBlur={(e) => {
                                                                            const val = Number(e.target.value.replace(/[^0-9.-]+/g, ""));
                                                                            if (!isNaN(val) && val !== cat.allocatedAmount) {
                                                                                onEditCategory(activeBudget.id, cat.id, cat.name, val, cat.groupId);
                                                                            }
                                                                            e.target.value = formatCurrency(val); // Re-format on blur
                                                                        }}
                                                                        onFocus={(e) => {
                                                                            e.target.value = cat.allocatedAmount.toString(); // Show raw number on focus
                                                                            e.target.select();
                                                                        }}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') {
                                                                                e.currentTarget.blur();
                                                                            }
                                                                        }}
                                                                    />
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right text-slate-600 dark:text-slate-400">
                                                                    {formatCurrency(stats.spent)}
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                                                    {formatCurrency(cat.allocatedAmount - stats.spent)}
                                                                </td>
                                                                <td className="px-6 py-3 flex justify-center">
                                                                    <div className="w-24 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-2">
                                                                        <div
                                                                            className={`h-full ${stats.percentage > 100 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                                                            style={{ width: `${Math.min(stats.percentage, 100)}%` }}
                                                                        ></div>
                                                                    </div>
                                                                </td>
                                                                <td data-align="right" className="px-6 py-3 text-right">
                                                                    <div className="flex justify-end gap-2">
                                                                        <button disabled aria-label="No disponible en modo local" onClick={() => handleDeleteCategory(cat.id)} className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm" title="Eliminar">
                                                                            <Trash2 size={14} />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                            {expandedCategoryId === cat.id && (
                                                                <tr className="bg-slate-50 dark:bg-slate-800 shadow-inner">
                                                                    <td colSpan={7} className="px-6 py-4">
                                                                        <div className="pl-8">
                                                                            <Typography variant="muted" as="h4" className="font-semibold uppercase tracking-wider mb-3">Gastos Registrados</Typography>
                                                                            {activeBudget.expenses.filter(e => e.categoryId === cat.id).length > 0 ? (
                                                                                <Table
                                                                                    columns={categoryExpenseColumns}
                                                                                    data={activeBudget.expenses.filter(e => e.categoryId === cat.id)}
                                                                                    rowKey={(expense) => expense.id}
                                                                                />
                                                                            ) : (
                                                                                <p className="text-slate-400 text-sm italic">No hay gastos registrados en esta categoría.</p>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </React.Fragment>
                                        );
                                    })()}
                                </tbody>
                        </TableFrame>
                    )}

                    {viewMode === 'history' && (
                        <div>
                            <div className="flex items-center gap-3 mb-6 animate-fade-in">
                                <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                                    <ReceiptText size={20} />
                                </div>
                                <div>
                                    <Typography variant="h2" as="h3">Historial</Typography>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Movimientos recientes</p>
                                </div>
                            </div>

                            <div className="animate-slide-up">
                                <ExpenseHistoryCard
                                    expenses={sortedExpenses}
                                    categories={activeBudget.categories}
                                    moneySources={moneySources}
                                    onDeleteExpense={(expenseId) => onDeleteExpense(activeBudget.id, expenseId)}
                                    onUploadReceipt={(expenseId, file) => onUploadReceipt(activeBudget.id, expenseId, file)}
                                    onEditExpense={handleOpenEditExpense}
                                    compact
                                    showToolbar
                                />
                            </div>
                        </div>
                    )}

                    {viewMode === 'charts' && chartData && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-down">
                            {/* Gráfico Circular - Distribución - Grupos (Presupuesto Asignado) */}
                            <Card>
                                <Typography variant="h3" className="mb-6 flex items-center gap-2">
                                    <div className="w-2 h-8 bg-blue-500 rounded-full" />
                                    Presupuesto por Grupo
                                </Typography>
                                {chartData.groupPieData.length > 0 ? (
                                    <div className="h-[300px]">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={chartData.groupPieData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-divider)" />
                                                <XAxis
                                                    dataKey="name"
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={chartTheme.tick} // pizarra-500
                                                    dy={10}
                                                />
                                                <YAxis
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={chartTheme.tick}
                                                    tickFormatter={(value) => `$${value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`}
                                                />
                                                <Tooltip
                                                    cursor={{ fill: 'var(--color-raised)' }}
                                                    contentStyle={chartTheme.tooltip}
                                                    formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Asignado']}
                                                    labelStyle={{ color: 'var(--color-muted)', marginBottom: 'var(--space-1)' }}
                                                />
                                                <Bar
                                                    dataKey="value"
                                                    radius={[6, 6, 0, 0]}
                                                    barSize={40}
                                                >
                                                    {chartData.groupPieData.map((entry, index) => (
                                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                ) : (
                                    <div className="h-[300px] flex items-center justify-center text-slate-400">
                                        <p>No hay presupuesto asignado</p>
                                    </div>
                                )}
                            </Card>

                            {/* Gráfico de Tendencia */}
                            <Card>
                                <Typography variant="h3" className="mb-6 flex items-center gap-2">
                                    <div className="w-2 h-8 bg-violet-500 rounded-full" />
                                    Tendencia de Gastos (Últimos 30 días)
                                </Typography>
                                <div className="h-[300px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={chartData.trendData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" opacity={0.5} />
                                            <XAxis
                                                dataKey="date"
                                                stroke="var(--color-muted)"
                                                fontSize="var(--text-caption)"
                                                tickLine={false}
                                                interval={4}
                                            />
                                            <YAxis
                                                stroke="var(--color-muted)"
                                                fontSize="var(--text-caption)"
                                                tickLine={false}
                                                tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                                            />
                                            <Tooltip
                                                contentStyle={chartTheme.tooltip}
                                                formatter={(value) => formatCurrency(Number(value ?? 0))}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="amount"
                                                stroke="var(--color-primary)"
                                                strokeWidth={3}
                                                dot={{ fill: 'var(--color-primary)', r: 4 }}
                                                activeDot={{ r: 6 }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </Card>
                        </div>
                    )
                    }

                </div >
            )
            }

            {/* Modal de Duplicar Presupuesto */}
            {
                isDuplicating && activeBudget && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-scale-up">
                            <div className="p-6">
                                <Typography variant="h2" as="h3" className="mb-4">Duplicar Presupuesto</Typography>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                                    Se creará una copia de <strong>{activeBudget.name}</strong> con todas sus categorías.
                                </p>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            Nombre del Nuevo Presupuesto
                                        </label>
                                        <input
                                            type="text"
                                            value={duplicateName}
                                            onChange={(e) => setDuplicateName(e.target.value)}
                                            placeholder={`${activeBudget.name} (Copia)`}
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 mt-6">
                                    <Button
                                        variant="ghost"
                                        onClick={() => setIsDuplicating(false)}
                                    >
                                        Cancelar
                                    </Button>
                                    <Button
                                        variant="primary"
                                        onClick={async () => {
                                            try { await onDuplicateGlobalBudget(activeBudget.id, duplicateName); } catch { return; }
                                            setIsDuplicating(false);
                                            setDuplicateName('');
                                        }}
                                    >
                                        Duplicar
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

        </div >
    );
};
