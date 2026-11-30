export const loanTypes = { personal: 'Libre inversión', vehicle: 'Vehículo', housing: 'Vivienda', education: 'Educación', other: 'Otro' } as const;
export interface DebtTerms { loanType: string; termMonths: number; monthlyRatePercent: string; monthlyFeeCop: string; firstDueDate: string; reference: string; notes: string }
export interface DebtInstallment { number: number; dueDate: string; capitalCop: string; interestCop: string; feeCop: string; totalCop: string; balanceCop: string }
const validDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number(v.slice(0,4)) >= 1900 && Number(v.slice(0,4)) <= 2100 && new Date(v + 'T12:00:00Z').toISOString().slice(0,10) === v;
export function validateDebtTerms(value: unknown, startDate: string): DebtTerms {
  const t = value as DebtTerms;
  if (!t || !Object.hasOwn(loanTypes, t.loanType)) throw new Error('Selecciona un tipo de crédito.');
  if (!Number.isInteger(t.termMonths) || t.termMonths < 1 || t.termMonths > 360) throw new Error('El plazo debe estar entre 1 y 360 meses.');
  if (typeof t.monthlyRatePercent !== 'string' || !/^\d{1,3}(\.\d{1,4})?$/.test(t.monthlyRatePercent) || Number(t.monthlyRatePercent) > 100) throw new Error('Tasa mensual inválida (0 a 100 %, hasta 4 decimales).');
  if (typeof t.monthlyFeeCop !== 'string' || !/^\d{1,18}$/.test(t.monthlyFeeCop)) throw new Error('Seguro y cargos: usa pesos COP enteros, sin separadores.');
  if (!validDate(t.firstDueDate) || !validDate(startDate) || t.firstDueDate <= startDate) throw new Error('La primera cuota debe ser una fecha válida posterior al desembolso.');
  if (typeof t.reference !== 'string' || t.reference.length > 100 || typeof t.notes !== 'string' || t.notes.length > 2000) throw new Error('Referencia o notas demasiado largas.');
  return {loanType:t.loanType,termMonths:t.termMonths,monthlyRatePercent:t.monthlyRatePercent,monthlyFeeCop:BigInt(t.monthlyFeeCop).toString(),firstDueDate:t.firstDueDate,reference:t.reference.trim(),notes:t.notes.trim()};
}
/** Fixed monthly principal+interest, rounded half up to whole COP. Final payment is adjusted.
 * The original schedule is a projection; recorded capital payments do not mark installments paid. */
export function debtSchedule(principalCop: string, terms: DebtTerms): DebtInstallment[] {
  if (!/^[1-9]\d{0,17}$/.test(principalCop)) throw new Error('Capital COP inválido (pesos enteros).');
  validateDebtTerms(terms, '1900-01-01');
  const principal = BigInt(principalCop), fee = BigInt(terms.monthlyFeeCop);
  const [whole, fraction = ''] = terms.monthlyRatePercent.split('.');
  const rate = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4,'0'));
  const interest = (balance: bigint) => (balance * rate + 500000n) / 1000000n;
  const ends = (payment: bigint) => { let b = principal; for(let i=0;i<terms.termMonths && b>0n;i++) b = b + interest(b) - payment; return b; };
  let low = 1n, high = principal + interest(principal);
  while(low < high) { const mid = (low + high) / 2n; if(ends(mid) <= 0n) high = mid; else low = mid + 1n; }
  const first = new Date(terms.firstDueDate + 'T12:00:00Z');
  let balance = principal;
  return Array.from({length:terms.termMonths},(_,i) => {
    const cost = interest(balance), capital = balance < low - cost ? balance : low - cost;
    const monthEnd = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i+1,0,12));
    monthEnd.setUTCDate(Math.min(first.getUTCDate(), monthEnd.getUTCDate()));
    const charge = balance > 0n ? fee : 0n;
    balance -= capital;
    return {number:i+1,dueDate:monthEnd.toISOString().slice(0,10),capitalCop:capital.toString(),interestCop:cost.toString(),feeCop:charge.toString(),totalCop:(capital+cost+charge).toString(),balanceCop:balance.toString()};
  });
}
