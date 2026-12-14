import {ActionControl} from '../../form-controls.tsx';
import React, { useState, useMemo } from 'react';
import { MoneySource, GlobalBudget } from '../types.ts';
import { PageHeader } from './ui/PageHeader.tsx';
import { Card } from './ui/Card.tsx';
import { Button } from './ui/Button.tsx';
import { Badge } from './ui/Badge.tsx';
import { StatCard } from './ui/StatCard.tsx';
import { FormPage } from './ui/FormPage.tsx';
import { Input } from './ui/Input.tsx';
import { Select } from './ui/Select.tsx';
import { Plus, Trash2, CreditCard, Banknote, Building2, TrendingUp, ChevronDown, Edit2, Wallet, LineChart } from 'lucide-react';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { useNotify } from '../contexts/NotificationContext.tsx';
import { ExpenseHistoryCard } from './ExpenseHistoryCard.tsx';
import { formatCurrency } from '../utils/format.ts';
import { copMinor } from '../../account-money.ts';
import { computeTotalBalance } from '../utils/moneySources.ts';

interface MoneySourcesViewProps {
  investmentCop: number;
  investmentUsd: number;
  moneySources: MoneySource[];
  budgets?: GlobalBudget[]; // Made optional in case it's undefined
  onAddMoneySource: (moneySource: Omit<MoneySource, 'id'>) => Promise<void>;
  onEditMoneySource?: (id: string, updates: Partial<MoneySource>) => Promise<void>;
  onDeleteMoneySource: (id: string) => Promise<void>;
}

const TYPE_LABELS: Record<MoneySource['type'], string> = {
  cash: 'Efectivo',
  credit: 'Tarjeta de Crédito',
  debit: 'Tarjeta Débito',
  bank_account: 'Cuenta de Ahorros',
  cdt: 'Inversión / CDT',
  other: 'Otro'
};

export const MoneySourcesView: React.FC<MoneySourcesViewProps> = ({
  investmentCop, investmentUsd,
  moneySources,
  budgets = [],
  onAddMoneySource,
  onEditMoneySource,
  onDeleteMoneySource
}) => {
  const { confirm } = useConfirm();
  const { error: notifyError } = useNotify();
  const investmentsLoading = false;
  const [isAdding, setIsAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<MoneySource['type']>('cash');
  const [newBalance, setNewBalance] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [newInterestRate, setNewInterestRate] = useState('');

  // Fila expandida (acordeón, igual que las categorías en Presupuesto)
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);

  // Edit Modal State
  const [editingSource, setEditingSource] = useState<MoneySource | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<MoneySource['type']>('cash');
  const [editBalance, setEditBalance] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editInterestRate, setEditInterestRate] = useState('');

  const totalBalance = useMemo(
    () => computeTotalBalance(moneySources),
    [moneySources]
  );
  const portfolioValue = investmentUsd;
  const usdToCopRate = undefined as number | undefined;
  const portfolioValueCOP = investmentCop;
  const totalBalanceWithInvestments = totalBalance + portfolioValueCOP;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      setSaving(true);
      try {
        await onAddMoneySource({
          name: newName,
          type: newType,
          ...(newBalance ? { balance: Number(newBalance) } : {}),
          ...(newBudget ? { budget: Number(newBudget) } : {}),
          ...(newInterestRate ? { interestRate: Number(newInterestRate) } : {})
        });
        setNewName('');
        setNewType('cash');
        setNewBalance('');
        setNewBudget('');
        setNewInterestRate('');
        setIsAdding(false);
      } catch (error) {
        console.error('Error agregando cuenta:', error);
        notifyError('No se pudo agregar la cuenta. Intenta de nuevo.');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSource && editName.trim() && onEditMoneySource) {
      setSaving(true);
      try {
        await onEditMoneySource(editingSource.id, {
          name: editName,
          type: editType,
          balance: editBalance ? Number(editBalance) : undefined,
          budget: editBudget ? Number(editBudget) : undefined,
          interestRate: editInterestRate ? Number(editInterestRate) : undefined,
          yieldPercentage: undefined // consolidated into interestRate going forward
        });
        setEditingSource(null);
      } catch (error) {
        console.error('Error editando cuenta:', error);
        notifyError('No se pudo guardar el cambio. Intenta de nuevo.');
      } finally {
        setSaving(false);
      }
    }
  };

  const getIcon = (type: MoneySource['type']) => {
    switch (type) {
      case 'cash': return <Banknote size={18} className="text-emerald-500" />;
      case 'credit': return <CreditCard size={18} className="text-indigo-500" />;
      case 'debit': return <CreditCard size={18} className="text-blue-500" />;
      case 'bank_account': return <Building2 size={18} className="text-amber-500" />;
      case 'cdt': return <TrendingUp size={18} className="text-purple-500" />;
      default: return <WalletIcon />;
    }
  };

  const getTypeLabel = (type: MoneySource['type']) => TYPE_LABELS[type] || type;

  // Gastos y categorías de todos los presupuestos (una fuente de dinero puede
  // tener gastos repartidos en varios) - ya no hay filtro por presupuesto.
  const allExpenses = useMemo(() => budgets.flatMap(b => b.expenses || []), [budgets]);
  const allCategories = useMemo(() => budgets.flatMap(b => b.categories || []), [budgets]);

  const getSourceExpenses = (sourceId: string) => allExpenses.filter(e => e.moneySourceId === sourceId);

  if (isAdding) {
    return (
      <FormPage
        icon={<Wallet size={22} />}
        title="Agregar Cuenta"
        subtitle="Registra una cuenta o tarjeta con su saldo real"
        onBack={() => setIsAdding(false)}
      >
        <form onSubmit={handleAdd} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Input
            autoFocus
            required
            label="Nombre (ej. Nequi, Tarjeta Visa)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Select
            label="Tipo"
            value={newType}
            onChange={(e) => setNewType(e.target.value as MoneySource['type'])}
          >
            <option value="cash">Efectivo</option>
            <option value="bank_account">Cuenta de Ahorros</option>
            <option value="debit">Tarjeta Débito</option>
            <option value="credit">Tarjeta de Crédito</option>
            <option value="cdt">Inversión / CDT</option>
            <option value="other">Otro</option>
          </Select>

          <Input
            type="number"
            label="Saldo Actual (Opcional)"
            step="0.01"
            value={newBalance}
            onChange={(e) => setNewBalance(e.target.value)}
          />

          <Input
            type="number"
            label="Presupuesto/Límite (Opcional)"
            value={newBudget}
            onChange={(e) => setNewBudget(e.target.value)}
          />

          <Input
            type="number"
            step="0.01"
            label="Tasa de Interés (%) (Opcional)"
            value={newInterestRate}
            onChange={(e) => setNewInterestRate(e.target.value)}
          />

          <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setIsAdding(false)}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={saving}>{saving ? 'Guardando...' : 'Agregar'}</Button>
          </div>
        </form>
      </FormPage>
    );
  }

  if (editingSource) {
    return (
      <FormPage
        icon={<Wallet size={22} />}
        title="Editar Cuenta"
        subtitle="Actualiza los datos de tu cuenta"
        onBack={() => setEditingSource(null)}
      >
        <form onSubmit={handleEdit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Input
            autoFocus
            required
            label="Nombre (ej. Nequi, Tarjeta Visa)"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
          <Select
            label="Tipo"
            value={editType}
            onChange={(e) => setEditType(e.target.value as MoneySource['type'])}
          >
            <option value="cash">Efectivo</option>
            <option value="bank_account">Cuenta de Ahorros</option>
            <option value="debit">Tarjeta Débito</option>
            <option value="credit">Tarjeta de Crédito</option>
            <option value="cdt">Inversión / CDT</option>
            <option value="other">Otro</option>
          </Select>

          <Input
            type="number"
            label="Saldo Actual (Opcional)"
            value={editBalance}
            step="0.01"
            onChange={(e) => setEditBalance(e.target.value)}
          />

          <Input
            type="number"
            label="Presupuesto/Límite (Opcional)"
            value={editBudget}
            onChange={(e) => setEditBudget(e.target.value)}
          />

          <Input
            type="number"
            step="0.01"
            label="Tasa de Interés (%) (Opcional)"
            value={editInterestRate}
            onChange={(e) => setEditInterestRate(e.target.value)}
          />

          <div className="lg:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setEditingSource(null)}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={saving}>{saving ? 'Guardando...' : 'Guardar Cambios'}</Button>
          </div>
        </form>
      </FormPage>
    );
  }

  return (
    <div className="space-y-8 accounts-workspace">
      <PageHeader
        title="Mis Cuentas"
        subtitle="Registra tus cuentas y tarjetas con su saldo real y tasa de interés, y revisa tus gastos por fuente."
        action={
          <Button onClick={() => setIsAdding(true)} icon={<Plus size={18} />}>
            Nueva Cuenta
          </Button>
        }
      />

      {/* Totales */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <StatCard
          label="Dinero Total (COP)"
          value={investmentsLoading ? formatCurrency(totalBalance) : formatCurrency(totalBalanceWithInvestments)}
          icon={<Wallet size={16} />}
          color="emerald"
          subtitle={`Cuentas e inversiones en COP · excluye deuda${usdToCopRate ? ` · tasa ${formatCurrency(usdToCopRate)}/USD` : ''}`}
        />
        <StatCard
          label="Portafolio de Inversiones (USD)"
          value={investmentsLoading ? '...' : portfolioValue.toLocaleString('es-CO', { style: 'currency', currency: 'USD' })}
          icon={<LineChart size={16} />}
          color="indigo"
          subtitle={`Valoración disponible${usdToCopRate ? ` · ≈ ${formatCurrency(portfolioValueCOP)} incluidos en el total` : ' · detalle en Inversiones'}`}
        />
      </div>

      {/* Cuentas - lista compacta expandible, mismo patrón que las categorías
          de Presupuesto (BudgetView.tsx): fila con ícono/nombre/saldo que al
          hacer clic despliega el detalle de gastos con ExpenseHistoryCard,
          el mismo componente reusable que ya usan BudgetView y
          PublicBudgetView para listar gastos. */}
      {moneySources.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl text-slate-400">
          No tienes cuentas registradas.
        </div>
      ) : (
        <Card padding="p-0" className="divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {moneySources.map((source) => {
            const sourceExpenses = getSourceExpenses(source.id);
            const totalSpent = sourceExpenses.reduce((sum, e) => sum + e.amount, 0);
            const interestRate = source.interestRate ?? source.yieldPercentage;
            const isExpanded = expandedSourceId === source.id;

            return (
              <div key={source.id}>
                <div
                  className="bank-source-row flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group"
                  onClick={() => setExpandedSourceId(isExpanded ? null : source.id)}
                >
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-transform ${isExpanded ? '' : '-rotate-90'}`}
                  />
                  <div className={source.institution === 'bancolombia' ? 'bank-logo-wrap account-identity-icon' : 'account-identity-icon h-9 w-9 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0'}>
                    {source.institution === 'bancolombia' ? <img className="bank-logo" src="/banks/bancolombia.svg" alt="Bancolombia" /> : getIcon(source.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{source.name}</p>
                    <p className="account-inline-meta">{getIcon(source.type)}<span>{getTypeLabel(source.type)}</span>{source.last4 && <span>•••• {source.last4}</span>}</p>

                    {source.statementEnd && <p className="text-xs text-slate-500 dark:text-slate-400">Extracto al {source.statementEnd}</p>}
                  </div>
                  {!!source.budget && (
                    <Badge color="emerald" size="sm" className="hidden sm:inline-flex shrink-0">
                      Límite: {formatCurrency(source.budget)}
                    </Badge>
                  )}
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{formatCurrency(source.balance || 0)}</p>
                    {source.statementClosingMinor && <p className="text-xs text-slate-400 dark:text-slate-500" title={source.sourceFile}>Saldo de extracto: {copMinor(source.statementClosingMinor)}</p>}
                    {interestRate !== undefined && (
                      <p className="text-xs text-slate-400 dark:text-slate-500">{interestRate}% EA</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {onEditMoneySource && (
                      <ActionControl
                        onClick={() => {
                          setEditingSource(source);
                          setEditName(source.name);
                          setEditType(source.type);
                          setEditBalance(source.balance?.toString() || '');
                          setEditBudget(source.budget?.toString() || '');
                          setEditInterestRate(interestRate?.toString() || '');
                        }}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 dark:text-slate-600 dark:hover:text-emerald-400 dark:hover:bg-emerald-900/20 transition-colors"
                        title="Editar cuenta"
                      >
                        <Edit2 size={16} />
                      </ActionControl>
                    )}
                    <ActionControl
                      onClick={async () => {
                        const isConfirmed = await confirm({
                          title: '¿Eliminar Cuenta?',
                          message: 'Se eliminará esta cuenta. Si tiene movimientos u otros registros vinculados, primero debes desvincularlos.',
                          confirmText: 'Eliminar',
                          type: 'danger'
                        });
                        if (isConfirmed) {
                          try { await onDeleteMoneySource(source.id); } catch { /* El mensaje se muestra en la vista. */ }
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:text-slate-600 dark:hover:text-rose-400 dark:hover:bg-rose-900/20 transition-colors"
                      title="Eliminar cuenta"
                    >
                      <Trash2 size={16} />
                    </ActionControl>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pl-14 pb-4 border-t border-slate-100 dark:border-slate-800 animate-slide-down">
                    <div className="flex gap-6 pt-3 pb-1 text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block">Gastado</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{formatCurrency(totalSpent)}</span>
                      </div>
                    </div>
                    {sourceExpenses.length === 0 ? (
                      <p className="text-sm text-slate-400 text-center py-4">No hay gastos registrados en esta cuenta.</p>
                    ) : (
                      <ExpenseHistoryCard
                        expenses={sourceExpenses}
                        categories={allCategories}
                        moneySources={moneySources}
                        compact
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
};

const WalletIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" /></svg>
);
