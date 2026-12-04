export function formatBillingMoney(minor:string,currency:string){
 const value=BigInt(minor),fraction=(value%100n).toString().padStart(2,'0');
 return `${new Intl.NumberFormat('es-CO').format(value/100n)},${fraction} ${currency}`;
}
export function billingTotals(items:{amountMinor?:string;currency?:string;amountCop?:string}[]){
 const totals=new Map<string,bigint>();
 for(const item of items){if(item.amountMinor===undefined&&item.amountCop===undefined)continue;const currency=item.amountMinor!==undefined?item.currency??'COP':'COP';const amount=item.amountMinor!==undefined?BigInt(item.amountMinor):BigInt(item.amountCop!)*100n;totals.set(currency,(totals.get(currency)??0n)+amount);}
 return [...totals].map(([currency,total])=>formatBillingMoney(String(total),currency)).join(' · ');
}
