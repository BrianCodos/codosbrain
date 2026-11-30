export interface DebtDraft {
 creditor: string; concept: string; principalCop: string; date: string; loanType: string; termMonths: string;
 monthlyRatePercent: string; monthlyFeeCop: string; firstDueDate: string; reference: string; notes: string;
}
export const emptyDebtDraft = (): DebtDraft => ({creditor:'',concept:'',principalCop:'',date:'',loanType:'personal',termMonths:'',monthlyRatePercent:'',monthlyFeeCop:'',firstDueDate:'',reference:'',notes:''});
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const labels: Record<string,keyof DebtDraft> = {
 acreedor:'creditor', entidad:'creditor', banco:'creditor', concepto:'concept', descripcion:'concept', capital:'principalCop', 'capital inicial':'principalCop',
 'fecha de desembolso':'date', desembolso:'date', 'fecha de inicio':'date', 'primera cuota':'firstDueDate', 'primer vencimiento':'firstDueDate', plazo:'termMonths',
 'tasa mensual':'monthlyRatePercent', 'interes mensual':'monthlyRatePercent', 'seguro mensual':'monthlyFeeCop', 'seguro y cargos mensuales':'monthlyFeeCop', referencia:'reference', notas:'notes',
};
/** Conservative labels only. Ambiguous, duplicate and missing fields stay blank for review. */
export function parseDebtText(text: string): DebtDraft {
 const result=emptyDebtDraft(); result.loanType='other'; const seen=new Set<string>();
 for(const line of text.split(/\r?\n/)) {
  const match=line.match(/^\s*([^:]{1,45}):\s*(.*?)\s*$/); if(!match) continue;
  const key=labels[normalize(match[1])]; if(!key) continue;
  if(seen.has(key)) {result[key]='';continue;} seen.add(key);
  let value=match[2];
  if(key==='principalCop'||key==='monthlyFeeCop') {
   value=value.replace(/COP|\$/gi,'').trim();
   if(!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(value)) continue;
   value=value.replaceAll('.','');
  } else if(key==='monthlyRatePercent') {value=value.replace(/%/g,'').trim().replace(',','.');if(!/^\d+(\.\d{1,4})?$/.test(value))continue;}
  else if(key==='termMonths') {value=value.replace(/\s*meses?$/i,'');if(!/^\d+$/.test(value))continue;}
  else if(key==='date'||key==='firstDueDate') { const d=value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(d)value=`${d[3]}-${d[2]}-${d[1]}`;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))continue;}
  result[key]=value;
 }
 return result;
}
