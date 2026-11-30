import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { GlobalBudget, MoneySource } from '../../types.ts';
import { ReceiptText, Layers, Wallet, CheckCircle, Plus } from 'lucide-react';
import { FormPage } from '../ui/FormPage.tsx';
import { Input } from '../ui/Input.tsx';
import { Select } from '../ui/Select.tsx';
import { Button } from '../ui/Button.tsx';
import { ReceiptFileInput } from '../ReceiptFileInput.tsx';
import { Typography } from '../ui/Typography.tsx';
import { useNotify } from '../../contexts/NotificationContext.tsx';

interface AddExpenseModalProps {
    onClose: () => void;
    budgets: GlobalBudget[];
    moneySources: MoneySource[];
    onAddExpense: (budgetId: string, categoryId: string, amount: number, description: string, isProjected: boolean, moneySourceId?: string, receiptFile?: File | null, date?: string) => Promise<void>;
    preSelectedBudgetId?: string;
    preSelectedCategoryId?: string;
}

// Se monta solo cuando el llamador decide mostrarla (ver BudgetView.tsx:
// `if (isAddingExpense) return <AddExpenseModal .../>`) - por eso ya no
// recibe `isOpen`, a diferencia de cuando envolvía un <Modal>.
export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
    onClose,
    budgets,
    moneySources,
    onAddExpense,
    preSelectedBudgetId,
    preSelectedCategoryId
}) => {
    const [selectedBudgetId, setSelectedBudgetId] = useState('');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
    const [description, setDescription] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [moneySourceId, setMoneySourceId] = useState('');
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [lastExpenseAmount, setLastExpenseAmount] = useState('');
    const [saving, setSaving] = useState(false);
    const { error: notifyError } = useNotify();

    // Initialize with pre-selected values (el componente se monta de cero cada
    // vez que se abre, ver comentario junto a la interfaz de props)
    useEffect(() => {
        if (preSelectedBudgetId) {
            setSelectedBudgetId(preSelectedBudgetId);
        } else if (budgets.length > 0) {
            setSelectedBudgetId(budgets[0].id);
        }
        if (preSelectedCategoryId) {
            setCategoryId(preSelectedCategoryId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selectedBudget = budgets.find(b => b.id === selectedBudgetId);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedBudget && amount && description && categoryId) {
            setSaving(true);
            try {
                await onAddExpense(selectedBudgetId, categoryId, Number(amount), description, true, moneySourceId || undefined, receiptFile, date);
                setLastExpenseAmount(amount);
                setShowSuccessModal(true);
                setAmount('');
                setDescription('');
                setCategoryId(preSelectedCategoryId || '');
                setMoneySourceId('');
                setReceiptFile(null);
            } catch (error) {
                console.error('Error registrando gasto:', error);
                notifyError('No se pudo registrar el gasto. Intenta de nuevo.');
            } finally {
                setSaving(false);
            }
        }
    };

    const handleNewExpense = () => {
        setShowSuccessModal(false);
    };

    const handleClose = () => {
        setShowSuccessModal(false);
        onClose();
    };

    return (
        <>
            <FormPage
                icon={<ReceiptText size={22} />}
                title="Registrar Gasto"
                subtitle="Ingresa los detalles de la compra"
                onBack={onClose}
            >
                <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Input label="Fecha del gasto" type="date" required value={date} onChange={e => setDate(e.target.value)} />
                    <Select
                        label="Presupuesto"
                        icon={<Layers size={18} />}
                        value={selectedBudgetId}
                        onChange={e => {
                            setSelectedBudgetId(e.target.value);
                            setCategoryId('');
                        }}
                    >
                        {budgets.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                    </Select>

                    <div>
                        <Select
                            required
                            label="Categoría"
                            value={categoryId}
                            onChange={e => setCategoryId(e.target.value)}
                            disabled={!selectedBudget || selectedBudget.categories.length === 0}
                        >
                            <option value="">
                                {selectedBudget?.categories.length === 0 ? "Sin categorías disponibles" : "Selecciona una categoría"}
                            </option>
                            {selectedBudget?.categories.map(cat => (
                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                        </Select>
                        {selectedBudget?.categories.length === 0 && (
                            <p className="text-xs text-amber-500 mt-1">
                                Este presupuesto no tiene categorías. Agrega una en la sección de Presupuestos.
                            </p>
                        )}
                    </div>

                    <Input
                        required
                        label="Concepto"
                        placeholder="Ej. Cena restaurante"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                    />

                    <Input
                        required
                        type="number"
                        label="Monto"
                        placeholder="0.00"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        icon={<span className="font-bold text-slate-500">$</span>}
                    />

                    <Select
                        label="Fuente de Dinero (Opcional)"
                        value={moneySourceId}
                        onChange={e => setMoneySourceId(e.target.value)}
                        icon={<Wallet size={18} />}
                    >
                        <option value="">-- Seleccionar --</option>
                        {moneySources.map(source => (
                            <option key={source.id} value={source.id}>
                                {source.name} ({source.type === 'bank_account' ? 'Banco' : source.type === 'credit' ? 'Crédito' : source.type === 'debit' ? 'Débito' : 'Efectivo'})
                            </option>
                        ))}
                    </Select>

                    <div className="lg:col-span-2">
                        <ReceiptFileInput file={receiptFile} onChange={setReceiptFile} />
                    </div>

                    <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
                        <Button
                            type="submit"
                            disabled={!selectedBudget || selectedBudget.categories.length === 0}
                            isLoading={saving}
                        >
                            {saving ? 'Guardando...' : 'Agregar Gasto'}
                        </Button>
                    </div>
                </form>
            </FormPage>

            {/* Success Modal */}
            {showSuccessModal && createPortal(
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-safe">
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-fadeIn" onClick={handleClose}></div>

                    <div className="relative bg-white dark:bg-slate-850 rounded-2xl shadow-2xl p-8 max-w-md w-full animate-scale-up">
                        <div className="text-center">
                            {/* Success Icon */}
                            <div className="mx-auto w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mb-6 animate-bounce-once">
                                <CheckCircle className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />
                            </div>

                            {/* Title */}
                            <Typography variant="h1" as="h3" className="mb-2">
                                ¡Gasto Registrado!
                            </Typography>

                            {/* Message */}
                            <p className="text-slate-600 dark:text-slate-400 mb-2">
                                Se agregó exitosamente el gasto de
                            </p>
                            <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-6">
                                ${Number(lastExpenseAmount).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>

                            {/* Action Buttons */}
                            <div className="space-y-3 mt-6">
                                <Button
                                    fullWidth
                                    onClick={handleNewExpense}
                                    icon={<Plus size={20} />}
                                >
                                    Ingresar Nuevo Gasto
                                </Button>
                                <Button
                                    fullWidth
                                    variant="secondary"
                                    onClick={handleClose}
                                >
                                    Cerrar
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.querySelector('.monymi-app') || document.body
            )}
        </>
    );
};
