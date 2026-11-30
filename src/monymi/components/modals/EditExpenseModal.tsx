import React, { useState } from 'react';
import { Expense, MoneySource } from '../../types.ts';
import { Wallet, ReceiptText } from 'lucide-react';
import { FormPage } from '../ui/FormPage.tsx';
import { Input } from '../ui/Input.tsx';
import { Select } from '../ui/Select.tsx';
import { Button } from '../ui/Button.tsx';
import { ReceiptFileInput } from '../ReceiptFileInput.tsx';
import { useNotify } from '../../contexts/NotificationContext.tsx';
import { useConfirm } from '../../contexts/ConfirmContext.tsx';

interface EditExpenseModalProps {
    onClose: () => void;
    expense: Expense;
    moneySources: MoneySource[];
    onSave: (expenseId: string, updates: Partial<Pick<Expense, 'description' | 'amount' | 'moneySourceId'>>) => Promise<void>;
    onUploadReceipt: (expenseId: string, file: File) => Promise<void>;
    onRemoveReceipt: (expenseId: string) => Promise<void>;
}

// Se monta solo cuando el llamador decide mostrarla (ver BudgetView.tsx:
// `if (editingExpense) return <EditExpenseModal expense={editingExpense} .../>`)
// - por eso ya no recibe `isOpen`, y el formulario se inicializa directo desde
// `expense` (el componente se monta de cero cada vez que se edita un gasto).
export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({
    onClose,
    expense,
    moneySources,
    onSave,
    onUploadReceipt,
    onRemoveReceipt
}) => {
    const [description, setDescription] = useState(expense.description);
    const [amount, setAmount] = useState(String(expense.amount));
    const [moneySourceId, setMoneySourceId] = useState(expense.moneySourceId || '');
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [removeExisting, setRemoveExisting] = useState(false);
    const [saving, setSaving] = useState(false);
    const { error: notifyError } = useNotify();
    const { confirm } = useConfirm();

    const handleRemoveReceipt = async () => {
        const isConfirmed = await confirm({
            title: '¿Quitar Soporte?',
            message: 'Esta acción no se puede revertir. El archivo se borrará permanentemente al guardar.',
            confirmText: 'Quitar',
            type: 'danger'
        });
        if (isConfirmed) {
            setRemoveExisting(true);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updates: Partial<Pick<Expense, 'description' | 'amount' | 'moneySourceId'>> = {};
            const trimmedDescription = description.trim();
            const numericAmount = Number(amount);

            if (trimmedDescription && trimmedDescription !== expense.description) {
                updates.description = trimmedDescription;
            }
            if (amount && numericAmount !== expense.amount) {
                updates.amount = numericAmount;
            }
            if (moneySourceId !== (expense.moneySourceId || '')) {
                updates.moneySourceId = moneySourceId || undefined;
            }
            if (Object.keys(updates).length > 0) {
                await onSave(expense.id, updates);
            }

            if (receiptFile) {
                await onUploadReceipt(expense.id, receiptFile);
            } else if (removeExisting && expense.receipt) {
                await onRemoveReceipt(expense.id);
            }
            onClose();
        } catch (error) {
            console.error('Error saving expense edits:', error);
            notifyError('No se pudieron guardar los cambios. Intenta de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <FormPage
            icon={<ReceiptText size={22} />}
            title="Editar Gasto"
            subtitle="Actualiza los detalles de la compra"
            onBack={onClose}
        >
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Input
                    required
                    label="Concepto"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                />

                <Input
                    required
                    type="number"
                    label="Monto"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    icon={<span className="font-bold text-slate-500">$</span>}
                />

                <Select
                    label="Fuente de Dinero (Opcional)"
                    value={moneySourceId}
                    onChange={(e) => setMoneySourceId(e.target.value)}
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
                    <ReceiptFileInput
                        file={receiptFile}
                        onChange={setReceiptFile}
                        existingReceipt={removeExisting ? null : expense.receipt}
                        onRemoveExisting={handleRemoveReceipt}
                    />
                </div>

                <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" isLoading={saving}>
                        {saving ? 'Guardando...' : 'Guardar Cambios'}
                    </Button>
                </div>
            </form>
        </FormPage>
    );
};
