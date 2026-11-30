import React, { useState, useEffect } from 'react';
import { GlobalBudget, MoneySource } from '../types.ts';
import { ReceiptText, Layers, Wallet, CheckCircle, Plus } from 'lucide-react';
import { Card } from './ui/Card.tsx';
import { Input } from './ui/Input.tsx';
import { Select } from './ui/Select.tsx';
import { Button } from './ui/Button.tsx';
import { ReceiptFileInput } from './ReceiptFileInput.tsx';
import { Typography } from './ui/Typography.tsx';
import { useNotify } from '../contexts/NotificationContext.tsx';

interface ExpenseViewProps {
    budgets: GlobalBudget[];
    activeBudgetId: string;
    moneySources: MoneySource[];
    onAddExpense: (budgetId: string, categoryId: string, amount: number, description: string, isProjected: boolean, moneySourceId?: string, receiptFile?: File | null, date?: string) => Promise<void>;
    onNavigateToBudget?: () => void;
}

export const ExpenseView: React.FC<ExpenseViewProps> = ({ budgets, activeBudgetId, moneySources, onAddExpense, onNavigateToBudget }) => {
    const [selectedBudgetId, setSelectedBudgetId] = useState(activeBudgetId);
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

    // Update selected budget if activeBudgetId prop changes
    useEffect(() => {
        if (activeBudgetId) setSelectedBudgetId(activeBudgetId);
    }, [activeBudgetId]);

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
                // We keep the budget selected but clear specific fields
                setCategoryId('');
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

    const handleGoToBudget = () => {
        setShowSuccessModal(false);
        if (onNavigateToBudget) {
            onNavigateToBudget();
        }
    };

    return (
        <div className="flex justify-center items-start h-full">
            <div className="w-full max-w-lg lg:max-w-4xl xl:max-w-5xl transition-all duration-300">
                <Card className="shadow-lg shadow-emerald-500/5 border-emerald-100 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                            <ReceiptText size={24} />
                        </div>
                        <div>
                            <Typography variant="h2">Registrar Gasto</Typography>
                            <p className="text-slate-500 dark:text-slate-400 text-sm">Ingresa los detalles de la compra</p>
                        </div>
                    </div>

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
                                <option key={source.id} value={source.id}>{source.name} ({source.type === 'bank_account' ? 'Banco' : source.type === 'credit' ? 'Crédito' : source.type === 'debit' ? 'Débito' : 'Efectivo'})</option>
                            ))}
                        </Select>

                        <div className="lg:col-span-2">
                            <ReceiptFileInput file={receiptFile} onChange={setReceiptFile} />
                        </div>

                        <Button
                            type="submit"
                            fullWidth
                            size="lg"
                            className="lg:col-span-2 mt-4"
                            disabled={!selectedBudget || selectedBudget.categories.length === 0}
                            isLoading={saving}
                        >
                            {saving ? 'Guardando...' : 'Agregar Gasto'}
                        </Button>
                    </form>
                </Card>
            </div>

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-white dark:bg-slate-850 rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 animate-scale-up">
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
                                    onClick={handleGoToBudget}
                                >
                                    Ver Presupuesto
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};