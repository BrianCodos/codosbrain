import { MoneySource } from '../types.ts';

// Una tarjeta de crédito es dinero que se debe, no dinero disponible - el
// seguimiento de esa deuda ya vive en la sección Deudas, así que se excluye
// de "Dinero Total". Compartido por MoneySourcesView y HomeView para que
// ambas muestren exactamente el mismo total.
export const countsTowardTotal = (source: MoneySource) => source.type !== 'credit';

export const computeTotalBalance = (moneySources: MoneySource[]): number =>
    moneySources.filter(countsTowardTotal).reduce((sum, s) => sum + (s.balance || 0), 0);
