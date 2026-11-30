import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractDebtPdf } from '../src/debt-pdf.ts';
import { parseDebtText } from '../src/debt-import.ts';
import { readDebtFile } from '../src/debt-file.ts';
import { openStore } from '../server/store.ts';
import type { FinanceRecord } from '../server/finance.ts';
test('PDF real y TXT: extrae localmente, calcula procedencia y conserva deuda tras reabrir SQLite',async()=>{
 const pdfText=await extractDebtPdf(getDocument({data:new Uint8Array(readFileSync(resolve('tests/fixtures/credit-letter.pdf'))),isEvalSupported:false,useSystemFonts:true}));
 const parsed=parseDebtText(pdfText);assert.equal(parsed.principalCop,'12000000');assert.equal(parsed.monthlyRatePercent,'1.2');assert.equal(parsed.firstDueDate,'2026-12-15');
 const result=await readDebtFile(new File([pdfText],'credito.txt',{type:'text/plain'}));
 assert.equal(result.draft.creditor,'Banco Norte');assert.match(result.sourceHash,/^[a-f0-9]{64}$/);
 await assert.rejects(()=>readDebtFile(new File(['x'],'foto.jpg')),/PDF/);
 await assert.rejects(()=>readDebtFile(new File([''],'vacio.txt')),/texto/);
 mkdirSync('.test-data',{recursive:true});const filename=join(mkdtempSync(resolve('.test-data/debt-')),'test.sqlite');let store=openStore(filename);
 const {draft}=result;
 try {store.finance.write('debts',{creditor:draft.creditor,concept:draft.concept,principalCop:draft.principalCop,date:draft.date,
   terms:{loanType:draft.loanType,termMonths:Number(draft.termMonths),monthlyRatePercent:draft.monthlyRatePercent,monthlyFeeCop:draft.monthlyFeeCop,firstDueDate:draft.firstDueDate,reference:draft.reference,notes:draft.notes},
   sourceFile:result.sourceFile,sourceHash:result.sourceHash,idempotencyKey:'file-debt'});}finally{store.close();}
 store=openStore(filename);try{const row:FinanceRecord=store.finance.state().debts[0];assert.equal(row.terms.termMonths,24);assert.equal(row.sourceHash,result.sourceHash);assert.equal(store.finance.state().payments.length,0);}finally{store.close();}
});
