
export interface MoneySource {
  institution?: string;
  last4?: string;
  statementEnd?: string;
  statementClosingMinor?: string;
  sourceFile?: string;
  id: string;
  name: string;
  type: 'cash' | 'debit' | 'credit' | 'bank_account' | 'cdt' | 'other';
  balance?: number; // dinero real que hay en la cuenta hoy
  budget?: number; // límite de gasto usado para categorizar/filtrar gastos por fuente
  interestRate?: number; // tasa cobrada (crédito) o ganada (ahorros/cdt), para cualquier tipo
  yieldPercentage?: number; // deprecado, solo se lee para cuentas viejas (usar interestRate en su lugar)
}

export interface ExpenseReceipt {
  url: string; // download URL (Firebase Storage, token-gated - ver storage.rules)
  path: string; // storage path (receipts/{userId}/{expenseId}.{ext}), para poder borrarlo
  fileName: string;
  mimeType: string;
  uploadedAt: string;
}

export interface Expense {
  receipts?: ExpenseReceipt[];
  id: string;
  amount: number;
  description: string;
  date: string;
  categoryId: string;
  isProjected?: boolean;
  moneySourceId?: string;
  receipt?: ExpenseReceipt; // soporte/factura (imagen o PDF) subido desde la web o el bot
}

export interface BudgetCategory {
  icon?: string;
  id: string;
  name: string;
  allocatedAmount: number; // The limit (e.g., 800,000)
  color: string;
  groupId?: string; // Optional group assignment
  isCompleted?: boolean; // Track if budget was executed successfully
}

export interface CategoryGroup {
  id: string;
  name: string;
  color: string;
  icon?: string;
  budgetId: string;
}

export interface GlobalBudget {
  id: string;
  name: string; // e.g., "December 2024"
  totalBudget?: number; // The overall budget limit for the period
  categories: BudgetCategory[]; // Contains the individual budgets
  categoryGroups?: CategoryGroup[]; // Optional category groups
  expenses: Expense[]; // Flat list of expenses for this global budget
  sharedConfig?: SharedBudgetConfig; // Optional sharing configuration
  isArchived?: boolean;
  archivedAt?: string | null;
  isDeleted?: boolean; // en la papelera - se purga a los 30 días de deletedAt
  deletedAt?: string | null;
  isPinned?: boolean; // New field for pinning
  isActive?: boolean; // Presupuesto activo por defecto para el bot de Telegram y app
  order?: number;
}

export interface SharedBudgetConfig {
  shareId: string;
  isPublic: boolean;
  permission: 'view' | 'edit' | 'duplicate';
  includeHistory: boolean;
  lastUpdated: string;
}

export interface DebtAttachment {
  name: string;
  type: string;
  size: number;
  base64Data: string;
}

export interface Installment {
  id: string;
  userId: string;
  debtId: string;
  number: number;
  dueDate: string;
  capitalAmount: number;
  interestAmount: number;
  additionalCosts?: number; // Seguros, comisiones
  extraPayment?: number; // Abono extra a capital
  totalAmount: number; // capital + interest + additionalCosts
  isPaid: boolean;
  paidDate?: string;
}

export interface Debt {
  id: string;
  userId: string;
  bank: string;
  description: string;
  amount: number;
  loanType: 'free_investment' | 'credit_card' | 'housing' | 'vehicle' | 'other';
  installmentsCount: number;
  interestRate: number; // Tasa mensual
  annualInterestRate: number; // Tasa anual
  additionalMonthlyFee?: number; // Seguros, etc.
  startDate: string;
  isArchived?: boolean;
  archivedAt?: string | null;
  initialPaidInstallments?: number; // Cuotas inicialmente pagas al crear
  attachments?: DebtAttachment[];
  installments?: Installment[];
  createdAt?: any;
  updatedAt?: any;
}

export interface Investment {
  id: string;
  userId: string;
  symbol: string;
  shares: number;
  purchaseDate: string;
  createdAt?: string;
}

export interface WatchlistItem {
  id: string;
  userId: string;
  symbol: string;
  addedAt: string;
}

export interface Reminder {
  id: string;
  userId: string;
  title: string;
  description?: string;
  type: 'one_time' | 'recurring';
  
  // For one_time
  specificDate?: string; // YYYY-MM-DD
  specificTime?: string; // HH:MM (24h)
  
  // For recurring
  frequency?: 'daily' | 'weekly' | 'monthly';
  recurringTime?: string; // HH:MM (24h)
  recurringDays?: number[]; // [0-6] for weekly (0=Sunday), or [1-31] for monthly
  
  // Notification config
  notifyTimeBeforeMinutes: number; // e.g. 0 (at event time), 15, 30, 60, 1440 (1 day)
  
  // Scheduler status
  isActive: boolean;
  lastNotifiedAt?: string | null;
  nextNotificationAt: string; // Calculated ISO timestamp for the scheduler to trigger
  createdAt: string;

  // Payment calendar fields (Calendario de Pagos) - a reminder becomes a
  // "payment" when isPayment is set, reusing the same scheduling/notification
  // machinery instead of a separate collection.
  isPayment?: boolean;
  amount?: number;
  moneySourceId?: string;
  isPaid?: boolean;

  // Categorización opcional (Calendario de Pagos) - agrupa/filtra pagos y
  // recordatorios (ej. Hogar, Familia) y define el color con el que se
  // pintan en el calendario. Ver CalendarCategory.
  categoryId?: string;

  // Compartir por enlace público (mismo patrón que GlobalBudget.sharedConfig,
  // ver SharedReminderConfig) - opcional, un evento sin este campo no está
  // compartido.
  sharedConfig?: SharedReminderConfig;
}

export interface SharedReminderConfig {
  shareId: string;
  isPublic: boolean;
  permission: 'view' | 'edit'; // 'edit' permite marcar pagado/hecho y editar título/monto
  lastUpdated: string;
}

export interface CalendarCategory {
  id: string;
  userId: string;
  name: string;
  color: string; // hex
  createdAt: string;
}

export type ViewState = 'dashboard' | 'budgets' | 'expenses' | 'money-sources' | 'debts' | 'archived-budgets' | 'trash-budgets' | 'investments' | 'payment-calendar' | 'design-admin' | 'profile' | 'settings';

// Tokens de diseño editables en vivo por el superadmin (ver
// contexts/DesignTokensContext.tsx, components/admin/DesignTokensAdmin.tsx,
// services/designTokens.service.ts). Persistidos en Firestore
// (app_config/theme) como el set completo, no un diff.
export interface DesignTokens {
  primary: string; // hex, shade 500 - el resto de la escala 50-900 se deriva
  danger: string;
  warning: string;
  info: string;
  radiusMd: number; // px, hoy rounded-xl
  radiusLg: number; // px, hoy rounded-2xl
  textH1: number; // px
  textH2: number;
  textH3: number;
  textBody: number;
  textMuted: number;
  textLabel: number;
}

export interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  message: string;
  title?: string;
  duration?: number; // ms; 0 = no se auto-cierra
}
