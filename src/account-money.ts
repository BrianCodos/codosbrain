export const accountMinor = (row: Record<string, any>) => BigInt(row.balanceMinor ?? BigInt(row.balanceCop ?? '0') * 100n);
export function copMinor(value: string | bigint): string {
  const amount = BigInt(value), abs = amount < 0n ? -amount : amount;
  return `${amount < 0n ? '−' : ''}${new Intl.NumberFormat('es-CO').format(abs / 100n)},${String(abs % 100n).padStart(2, '0')} COP`;
}
export function inputMinor(value: number): string {
  if (!Number.isFinite(value) || value < 0 || !/^\d+(\.\d{1,2})?$/.test(String(value))) throw new Error('Usa un saldo positivo con hasta dos decimales.');
  const [whole, fraction = ''] = String(value).split('.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('El saldo requiere la vista de precisión extendida.');
  return minor.toString();
}
