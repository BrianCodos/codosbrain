export const MARKET_RANGES = [['1d', '1D'], ['1w', '1S'], ['1mo', '1M'], ['3mo', '3M'], ['5mo', '5M'], ['1y', '1A']] as const;
export type MarketRange = typeof MARKET_RANGES[number][0];
export interface MarketSeries {
  symbol: string; currency: 'USD'; price: string; previousClose: number | null; marketAt: string; fetchedAt: string;
  exchange: string; session: string; points: { time: number; price: number }[]; range: MarketRange;
  stale: boolean; error?: string; source: string;
}
/** Multiply two decimal strings without floating point; round once to USD cents. */
export function positionValueMinor(quantity: string, price: string): string {
  const fixed = (value: string) => {
    if (!/^(0|[1-9]\d{0,12})(\.\d{1,8})?$/.test(value)) throw new Error('Decimal inválido.');
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, '0'));
  };
  return ((fixed(quantity) * fixed(price) + 50000000000000n) / 100000000000000n).toString();
}
/** Unit prices expressed in cents, including fractional quantities. */
export function positionUnitMinor(quantity:string,unitMinor:string):string {
  const unit=BigInt(unitMinor);
  return positionValueMinor(quantity,`${unit/100n}.${(unit%100n).toString().padStart(2,'0')}`);
}
export function usd(minor: string | bigint): string {
  const value = BigInt(minor), absolute = value < 0n ? -value : value;
  return `${value < 0n ? '−' : ''}US$ ${(absolute / 100n).toLocaleString('es-CO')},${(absolute % 100n).toString().padStart(2, '0')}`;
}
