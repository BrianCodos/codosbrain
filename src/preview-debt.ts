import type { FinanceRecord } from '../server/finance.ts';
/** Presentation-only loan. Never included in the personal ledger or sent to an API. */
export const previewDebt: FinanceRecord = {
 id:'preview-debt:personal',demo:true,createdAt:'2026-11-15',version:1,creditor:'Banco Norte',concept:'Crédito de libre inversión',
 principalCop:'12000000',remainingCop:'12000000',date:'2026-11-15',
 terms:{loanType:'personal',termMonths:24,monthlyRatePercent:'1.2',monthlyFeeCop:'18000',firstDueDate:'2026-12-15',reference:'CP-1042',notes:'Cuota mensual con seguro de vida. Pago el día 15 de cada mes.'},
};
