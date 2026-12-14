import type { DatabaseSync } from 'node:sqlite';
import {expenseFiles,expenseReceipts} from './expense-supports.ts';
import {nextBillingDate} from '../shared/billing.ts';
import { randomUUID, randomBytes } from 'node:crypto';
import { InputError, textField, type Expense } from './store.ts';
import { positionValueMinor, positionUnitMinor } from '../src/investment-model.ts';
import { validateDebtTerms, debtSchedule } from '../shared/debt-terms.ts';

export interface FinanceRecord {
  id: string;
  createdAt: string;
  version: number;
  [key: string]: any;
}
export type FinanceInput = Record<string, any>;
export function integer(value: unknown, zero = false): string {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(value) ||
      BigInt(value) > 9223372036854775807n || (!zero && value === '0')) {
    throw new InputError('Importe: usa enteros positivos exactos hasta 9223372036854775807.');
  }
  return value;
}
export function date(value: unknown): string {
  if (typeof value !== 'string' || !/^[1-9][0-9]{3}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new InputError('Fecha inválida.');
  }
  return value;
}
function choice(value: unknown, choices: string[]): string {
  if (typeof value !== 'string' || !choices.includes(value)) throw new InputError('Opción inválida.');
  return value;
}

export function financeStore(db: DatabaseSync, owner: string) {
  db.exec(`CREATE TABLE IF NOT EXISTS finance_records (
    owner TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL,
    PRIMARY KEY(owner,kind,id));
    CREATE TABLE IF NOT EXISTS finance_operations (
    owner TEXT NOT NULL, key TEXT NOT NULL, original TEXT NOT NULL, result TEXT NOT NULL,
    PRIMARY KEY(owner,key));`);
  db.exec(`CREATE TABLE IF NOT EXISTS budget_shares(owner TEXT NOT NULL,budget TEXT NOT NULL,token TEXT UNIQUE NOT NULL,PRIMARY KEY(owner,budget));
    CREATE TRIGGER IF NOT EXISTS revoke_archived_budget AFTER UPDATE OF payload ON finance_records WHEN NEW.kind='budgets' AND json_extract(NEW.payload,'$.archived')=1
    BEGIN DELETE FROM budget_shares WHERE owner=NEW.owner AND budget=NEW.id; END;
    CREATE TRIGGER IF NOT EXISTS revoke_removed_budget AFTER DELETE ON finance_records WHEN OLD.kind='budgets'
    BEGIN DELETE FROM budget_shares WHERE owner=OLD.owner AND budget=OLD.id; END;`);
  function list(kind: string): FinanceRecord[] {
    return db.prepare('SELECT payload FROM finance_records WHERE owner=? AND kind=? ORDER BY rowid').all(owner, kind)
      .map(row => JSON.parse(row.payload as string));
  }
  function requireRecord(kind: string, id: unknown, label: string): FinanceRecord {
    const record = list(kind).find(row => row.id === id);
    if (!record || record.archived) throw new InputError(`${label} no disponible.`);
    return record;
  }
  function save(kind: string, record: FinanceRecord) {
    db.prepare('INSERT INTO finance_records VALUES(?,?,?,?) ON CONFLICT(owner,kind,id) DO UPDATE SET payload=excluded.payload')
      .run(owner, kind, record.id, JSON.stringify(record));
    return record;
  }
  function movements(): FinanceRecord[] {
    const legacy = db.prepare('SELECT payload FROM expenses WHERE owner=? ORDER BY rowid').all(owner)
      .map(row => JSON.parse(row.payload as string) as Expense);
    return [...legacy.map(row => ({ version: 1, kind: 'expense', accountId: '', budgetId: '', source: 'Formulario local / registro anterior', ...row,receipts:expenseReceipts(db,owner,row.fileIds) })), ...list('incomes')];
  }
  function updateExpense(record: FinanceRecord) {
    record={...record,receipts:expenseReceipts(db,owner,record.fileIds)};
    const row = db.prepare('SELECT key FROM expenses WHERE owner=? AND json_extract(payload,\'$.id\')=?').get(owner, record.id);
    if (!row) throw new InputError('Gasto no disponible.');
    db.prepare('UPDATE expenses SET payload=? WHERE owner=? AND key=?').run(JSON.stringify(record), owner, row.key as string);
    return record;
  }
  function movement(input: FinanceInput, id: string, source = 'Formulario financiero local'): FinanceRecord {
    const valid = {
      concept: textField(input.concept, 'Concepto'), amountCop: integer(input.amountCop),
      category: textField(input.category, 'Categoría', 80), date: date(input.date),
      kind: choice(input.kind, ['income', 'expense']), accountId: input.accountId || '',
      budgetId: input.budgetId || '', source,
      fileIds: expenseFiles(db,owner,input.fileIds),
      idempotencyKey: textField(input.idempotencyKey, 'Clave', 128),
    };
    if (valid.accountId) requireRecord('accounts', valid.accountId, 'Cuenta');
    if (valid.budgetId) {
      const budget = requireRecord('budgets', valid.budgetId, 'Presupuesto');
      if (valid.kind !== 'expense') throw new InputError('Solo los gastos ejecutan presupuesto.');
      if (valid.date < budget.start || valid.date > budget.end) throw new InputError('Fecha fuera del periodo del presupuesto.');
      if (!list('categories').some(row => row.budgetId === budget.id && row.name === valid.category)) {
        throw new InputError('Categoría no pertenece al presupuesto.');
      }
    }
    const record = { ...valid, id, createdAt: new Date().toISOString(), version: 1 };
    if (valid.kind === 'expense') {
      // Existing expenses remain the canonical expense ledger and chat source.
      if (db.prepare('SELECT key FROM expenses WHERE owner=? AND key=?').get(owner, valid.idempotencyKey)) {
        throw new InputError('Clave ya utilizada con otro contenido.');
      }
      db.prepare('INSERT INTO expenses VALUES(?,?,?)').run(owner, valid.idempotencyKey, JSON.stringify(record));
    } else save('incomes', record);
    return record;
  }
  function write(kind: string, input: FinanceInput, origin?:string): FinanceRecord {
    if (!input || typeof input !== 'object') throw new InputError('Datos obligatorios.');
    const key = textField(input.idempotencyKey, 'Clave', 128);
    const original = JSON.stringify({ kind, input, ...(origin?{origin}:{}) });
    db.exec('SAVEPOINT finance_write');
    try {
      const prior = db.prepare('SELECT original,result FROM finance_operations WHERE owner=? AND key=?').get(owner, key);
      if (prior) {
        if (prior.original !== original) throw new InputError('Clave ya utilizada con otro contenido.');
        db.exec('RELEASE finance_write');
        return JSON.parse(prior.result as string);
      }
      const base: FinanceRecord = { id: randomUUID(), createdAt: new Date().toISOString(), version: 1 };
      let result: FinanceRecord;
      if (kind === 'cards') {
        const allowed=['id','version','idempotencyKey','name','bank','network','type','last4','accountId','closingDay','paymentDay'];
        if(Object.keys(input).some(key=>!allowed.includes(key)))throw new InputError('La tarjeta solo admite sus datos de identificación y últimos cuatro dígitos.');
        const current=input.id?requireRecord('cards',input.id,'Tarjeta'):base;
        if(input.id && input.version!==current.version)throw new InputError('La tarjeta cambió; actualiza los datos.');
        if(typeof input.last4!=='string'||!/^\d{4}$/.test(input.last4))throw new InputError('Indica los últimos cuatro dígitos.');
        const day=(value:unknown)=>{if(value===''||value===undefined)return '';if(typeof value!=='string'||!/^\d{1,2}$/.test(value)||Number(value)<1||Number(value)>31)throw new InputError('Día inválido (1–31).');return String(Number(value));};
        if(input.accountId)requireRecord('accounts',input.accountId,'Cuenta');
        result=save('cards',{...current,name:textField(input.name,'Nombre',100),bank:textField(input.bank,'Banco',100),network:choice(input.network,['visa','mastercard','amex','other']),type:choice(input.type,['credit','debit']),last4:input.last4,
          accountId:input.accountId||'',closingDay:day(input.closingDay),paymentDay:day(input.paymentDay),version:input.id?current.version+1:1});
      } else if (kind === 'subscriptions') {
        const current = input.id ? requireRecord('subscriptions', input.id, 'Suscripción') : base;
        if (input.id && input.version !== current.version) throw new InputError('La suscripción cambió; actualiza los datos.');
        if (typeof input.amount !== 'string' || !/^(0|[1-9][0-9]{0,16})([.,][0-9]{1,2})?$/.test(input.amount)) throw new InputError('Precio: usa un valor positivo o cero, con hasta dos decimales.');
        const [whole, fraction = ''] = input.amount.replace(',', '.').split('.');
        const amountMinor = integer((BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))).toString(), true);
        if (typeof input.notes !== 'string' || input.notes.length > 1000) throw new InputError('Notas: máximo 1000 caracteres.');
        if(input.cardId!==undefined && typeof input.cardId!=='string')throw new InputError('Tarjeta inválida.');
        if(input.cardId)requireRecord('cards',input.cardId,'Tarjeta');
        const sourceFile=input.sourceFile===undefined?current.sourceFile:textField(input.sourceFile,'Archivo',200);
        const sourceHash=input.sourceHash===undefined?current.sourceHash:input.sourceHash;
        if(sourceHash!==undefined && (typeof sourceHash!=='string'||! /^[a-f0-9]{64}$/.test(sourceHash)))throw new InputError('Referencia de archivo inválida.');
        if(!input.id&&sourceHash&&list('subscriptions').some(r=>r.sourceHash===sourceHash&&r.name===String(input.name).trim()))throw new InputError('Este servicio ya fue registrado desde el archivo.');
        result = save('subscriptions', { ...current, name: textField(input.name, 'Servicio', 100), amountMinor,
          recordType: choice(input.recordType ?? current.recordType ?? 'subscription', ['subscription','bill']),
          currency: choice(input.currency, ['COP', 'USD']), cycle: choice(input.cycle, ['once','weekly', 'monthly', 'quarterly', 'yearly']),
          billingDay: current.renewal===input.renewal ? current.billingDay??Number(String(input.renewal).slice(8)) : Number(String(input.renewal).slice(8)),
          settled: current.renewal===input.renewal ? current.settled??false : false,
          renewal: date(input.renewal), notes: input.notes.trim(), archived: false, cardId:input.cardId ?? current.cardId ?? '',
          source:origin??(sourceFile?'Archivo: '+sourceFile:'Registro manual'), ...(sourceFile?{sourceFile,sourceHash}:{}), updatedAt: base.createdAt, version: input.id ? current.version + 1 : 1 });
      } else if (kind === 'subscription-paid') {
        const current=requireRecord('subscriptions',input.id,'Servicio');
        if(current.archived||current.settled||input.version!==current.version)throw new InputError('El vencimiento cambió; actualiza los datos.');
        result=save('subscriptions',{...current,settled:current.cycle==='once',renewal:current.cycle==='once'?current.renewal:nextBillingDate(current.renewal,current.cycle,current.billingDay),
          payments:[...(current.payments??[]),{due:current.renewal,amountMinor:current.amountMinor,currency:current.currency,recordedAt:base.createdAt}],updatedAt:base.createdAt,version:current.version+1});
      } else if (kind === 'subscription-archive') {
        const current = list('subscriptions').find(row => row.id === input.id);
        if (!current) throw new InputError('Suscripción no disponible.');
        if (input.version !== current.version) throw new InputError('La suscripción cambió; actualiza los datos.');
        if (typeof input.archived !== 'boolean') throw new InputError('Estado inválido.');
        result = save('subscriptions', { ...current, archived: input.archived, updatedAt: base.createdAt, version: current.version + 1 });
      } else if (kind === 'monymi-import') {
        const sourceKey = textField(input.sourceKey, 'Referencia de origen', 128);
        if (list('budgets').some(row => row.sourceKey === sourceKey)) throw new InputError('Presupuesto ya importado.');
        if (!Array.isArray(input.categories) || input.categories.length > 200 ||
            !Array.isArray(input.expenses) || input.expenses.length > 1000) throw new InputError('Contenido de importación inválido.');
        const start = date(input.start), end = date(input.end);
        if (start > end) throw new InputError('Periodo inválido.');
        result = save('budgets', { ...base, name: textField(input.name, 'Nombre'), limitCop: integer(input.limitCop),
          start, end, sourceKey, source: 'Monymi · copia local desde interfaz', archived: false,
          importedAt: base.createdAt, periodNote: 'Periodo local definido para incluir el historial de origen.' });
        const names = new Set<string>();
        for (const row of input.categories) {
          if (!row || typeof row !== 'object') throw new InputError('Categoría inválida.');
          const name = textField(row.name, 'Categoría', 80);
          if (names.has(name)) throw new InputError('Categoría duplicada.');
          names.add(name);
          if (typeof row.completed !== 'boolean') throw new InputError('Estado de categoría inválido.');
          save('categories', { ...base, id: randomUUID(), budgetId: result.id, name,
            group: textField(row.group, 'Grupo', 80), allocatedCop: integer(row.allocatedCop, true), completed: row.completed });
        }
        for (const [index, row] of input.expenses.entries()) {
          if (!row || typeof row !== 'object' || row.isProjected) throw new InputError('Proyección no admitida como gasto real.');
          movement({ ...row, accountId: '', budgetId: result.id, kind: 'expense',
            idempotencyKey: 'monymi:' + result.id + ':' + index }, randomUUID(), 'Monymi · historial importado, sin cuenta vinculada');
        }
      } else if (kind === 'bank-statement') {
        const institution = choice(input.institution, ['bancolombia', 'nu', 'lulo']);
        if (typeof input.last4 !== 'string' || !/^\d{4}$/.test(input.last4)) throw new InputError('Últimos cuatro dígitos inválidos.');
        if (list('accounts').some(row => row.institution === institution && row.last4 === input.last4)) throw new InputError('Cuenta ya registrada; revisa su saldo antes de importar otro extracto.');
        const start = date(input.statementStart), end = date(input.statementEnd);
        if (start > end) throw new InputError('Periodo del extracto inválido.');
        const closingMinor = integer(input.closingMinor, true);
        result = save('accounts', { ...base, name: textField(input.name, 'Nombre'), type: 'bank_account', currency: 'COP',
          institution, last4: input.last4, initialMinor: closingMinor, initialCop: (BigInt(closingMinor) / 100n).toString(),
          statementClosingMinor: closingMinor, statementStart: start, statementEnd: end,
          sourceFile: textField(input.sourceFile, 'Archivo de origen'), sourceId: textField(input.sourceId, 'Referencia de origen', 128),
          source: 'Extracto bancario · copia local', importedAt: base.createdAt, budgetCop: '0' });
      } else if (kind === 'accounts' || kind === 'edit-account') {
        const current = kind === 'edit-account' ? requireRecord('accounts', input.id, 'Cuenta') : base;
        if (kind === 'edit-account' && input.version !== current.version) throw new InputError('La cuenta cambió; actualiza los datos.');
        const interestRate = input.interestRate || '0';
        if (typeof interestRate !== 'string' || !/^\d{1,3}(\.\d{1,4})?$/.test(interestRate)) throw new InputError('Tasa inválida.');
        const delta = movements().filter(m => m.accountId === current.id).reduce((n, m) => n + (m.kind === 'income' ? 1n : -1n) * BigInt(m.amountCop), 0n);
        const suppliedMinor = kind === 'edit-account' ? input.balanceMinor : input.initialMinor;
        const initialMinor = (suppliedMinor !== undefined ? BigInt(integer(suppliedMinor, true))
          : BigInt(integer(kind === 'edit-account' ? input.balanceCop : input.initialCop, true)) * 100n) - (kind === 'edit-account' ? delta * 100n : 0n);
        const initialCop = (initialMinor / 100n).toString();
        result = save('accounts', { ...current, name: textField(input.name, 'Nombre'),
          type: choice(input.type, ['cash', 'debit', 'credit', 'bank_account', 'cdt', 'other']), initialCop, initialMinor: initialMinor.toString(),
          budgetCop: integer(input.budgetCop || '0', true), interestRate, version: kind === 'edit-account' ? current.version + 1 : 1 });
      } else if (kind === 'movements') {
        result = movement(input, base.id, origin);
      } else if (kind === 'remove-record') {
        const scope = choice(input.scope, ['accounts','budgets','categories','calendar','calendarCategories']);
        const current = list(scope).find(row => row.id === input.id);
        if (!current || current.version !== input.version) throw new InputError('El registro cambió o no existe.');
        if (scope === 'categories' || scope === 'budgets') {
          const expenses = movements().filter(row => row.budgetId === (scope === 'budgets' ? current.id : current.budgetId) && (scope === 'budgets' || row.category === current.name));
          for (const expense of expenses) remove('movements', expense.id, expense.version);
          if (scope === 'budgets') {
            for (const category of list('categories').filter(row => row.budgetId === current.id)) remove('categories', category.id, category.version);
            for (const group of list('groups').filter(row => row.budgetId === current.id)) remove('groups', group.id, group.version);
          }
        }
        if (scope === 'calendarCategories') for (const row of list('calendar').filter(row => row.categoryId === current.id)) save('calendar', {...row,categoryId:'',version:row.version+1});
        remove(scope, current.id, current.version);
        result = {...current,deleted:true};
      } else if (kind === 'remove-group') {
        const budget = requireRecord('budgets',input.budgetId,'Presupuesto');
        const name = textField(input.name,'Grupo',80);
        const group = list('groups').find(row => row.budgetId === budget.id && row.name === name);
        const categories = list('categories').filter(row => row.budgetId === budget.id && row.group === name);
        if (!group && !categories.length) throw new InputError('El grupo no existe.');
        if (group && group.version !== input.version) throw new InputError('El grupo cambió; actualiza los datos.');
        for (const category of categories) save('categories', {...category,group:'',version:category.version+1});
        if (group) remove('groups',group.id,group.version);
        save('budgets', {...budget,groupOrder:(budget.groupOrder ?? []).filter((item:string)=>item !== name),version:budget.version+1});
        result = { ...base, deleted:true };
      } else if (kind === 'delete-expense') {
        const current=movements().find(row=>row.id===input.id&&row.kind==='expense');
        if(!current||input.version!==current.version)throw new InputError('El gasto cambió o no está disponible.');
        remove('movements',current.id,current.version);
        result={...current,deleted:true};
      } else if (kind === 'expense-supports') {
        const current=movements().find(row=>row.id===input.id&&row.kind==='expense');
        if(!current||input.version!==current.version)throw new InputError('El gasto cambió o no está disponible.');
        result=updateExpense({...current,fileIds:expenseFiles(db,owner,input.fileIds),version:current.version+1});
      } else if (kind === 'edit-movement') {
        const current = movements().find(row => row.id === input.id && row.kind === 'expense');
        if (!current) throw new InputError('Gasto no disponible.');
        if (input.version !== current.version) throw new InputError('El gasto cambió; actualiza los datos.');
        if (current.budgetId) requireRecord('budgets', current.budgetId, 'Presupuesto');
        if (list('payments').some(row => row.movementId === current.id)) throw new InputError('Edita el abono desde su deuda.');
        const accountId = input.accountId || '';
        if (accountId) requireRecord('accounts', accountId, 'Cuenta');
        result = updateExpense({ ...current, concept: textField(input.concept, 'Concepto'),
          amountCop: integer(input.amountCop), accountId, ...(input.fileIds!==undefined?{fileIds:expenseFiles(db,owner,input.fileIds)}:{}), version: current.version + 1 });
      } else if (kind === 'edit-ledger') {
        const current=movements().find(r=>r.id===input.id);
        if(!current||current.version!==input.version)throw new InputError('El movimiento cambió o no existe.');
        if(current.kind!==input.kind)throw new InputError('No se puede cambiar el tipo de movimiento.');
        if(list('payments').some(r=>r.movementId===current.id))throw new InputError('Edita el abono desde su deuda.');
        // Reuse the same reference/date/money validation as creation, then replace atomically.
        const temporary=movement({...input,fileIds:input.fileIds??current.fileIds,idempotencyKey:key+':edit'},randomUUID(),current.source);
        const revised={...current,...temporary,id:current.id,createdAt:current.createdAt,idempotencyKey:current.idempotencyKey,version:current.version+1};
        if(current.kind==='expense'){
          db.prepare('DELETE FROM expenses WHERE owner=? AND key=?').run(owner,key+':edit');result=updateExpense(revised);
        }else {db.prepare('DELETE FROM finance_records WHERE owner=? AND kind=? AND id=?').run(owner,'incomes',temporary.id);result=save('incomes',revised);}
      } else if (kind === 'edit-debt') {
        const current=requireRecord('debts',input.id,'Deuda');
        if(current.version!==input.version)throw new InputError('La deuda cambió.');
        const principalCop=integer(input.principalCop),started=date(input.date),payments=list('payments').filter(r=>r.debtId===current.id);
        if(payments.reduce((sum,r)=>sum+BigInt(r.amountCop),0n)>BigInt(principalCop)||payments.some(r=>r.date<started))throw new InputError('Los cambios excluyen abonos registrados.');
        let terms=current.terms;
        if(input.terms!==undefined){try{terms=validateDebtTerms(input.terms,started);debtSchedule(principalCop,terms);}catch{throw new InputError('Condiciones de deuda inválidas.');}}
        result=save('debts',{...current,creditor:textField(input.creditor,'Acreedor'),concept:textField(input.concept,'Concepto'),principalCop,date:started,...(terms?{terms}:{}),version:current.version+1});
      } else if (kind === 'edit-payment') {
        const current=requireRecord('payments',input.id,'Abono'),debt=requireRecord('debts',input.debtId,'Deuda');
        if(current.version!==input.version)throw new InputError('El abono cambió.');
        const amountCop=integer(input.amountCop),paidDate=date(input.date);
        const paid=list('payments').filter(r=>r.debtId===debt.id&&r.id!==current.id).reduce((sum,r)=>sum+BigInt(r.amountCop),0n);
        if(paid+BigInt(amountCop)>BigInt(debt.principalCop)||paidDate<debt.date)throw new InputError('Importe o fecha del abono incompatible con la deuda.');
        if(current.movementId)db.prepare("DELETE FROM expenses WHERE owner=? AND json_extract(payload,'$.id')=?").run(owner,current.movementId);
        const movementId=input.accountId?movement({concept:`Abono: ${debt.concept}`,category:'Abono de deuda',kind:'expense',amountCop,date:paidDate,accountId:input.accountId,idempotencyKey:key+':payment'},randomUUID(),origin).id:'';
        result=save('payments',{...current,debtId:debt.id,amountCop,date:paidDate,accountId:input.accountId||'',movementId,version:current.version+1});
      } else if (kind === 'edit-investment') {
        const current=requireRecord('investments',input.id,'Inversión');
        if(current.version!==input.version)throw new InputError('La inversión cambió.');
        if(typeof input.quantity!=='string'||!/^(0|[1-9]\d{0,9})(\.\d{1,8})?$/.test(input.quantity)||Number(input.quantity)<=0)throw new InputError('Cantidad fraccionaria inválida.');
        const symbol=textField(input.symbol,'Símbolo',30),currency=choice(input.currency,['COP','USD']);
        if(current.sourceKey&&currency!==current.currency&&input.valueMinor===undefined)throw new InputError('Indica una valoración en la nueva moneda.');
        result=save('investments',{...current,...(current.sourceKey?{originalPosition:current.originalPosition??{...current},correctedAt:base.createdAt}:{}),symbol,currency,quantity:input.quantity,
          ...(input.name!==undefined?{name:textField(input.name,'Nombre')}:{}),costMinor:input.costMinor===null?null:integer(input.costMinor),
          ...(input.valueMinor!==undefined?{valueMinor:integer(input.valueMinor,true),totalValueMinor:undefined,marketEnabled:false}:{}),
          ...(symbol!==current.symbol||currency!==current.currency?{marketEnabled:false}:{}),version:current.version+1});
      } else if (kind === 'category-order' || kind === 'group-order') {
        const budget = requireRecord('budgets', input.budgetId, 'Presupuesto');
        const collection = kind === 'category-order' ? 'categories' : 'groups';
        const rows = list(collection).filter(row => row.budgetId === budget.id);
        if (!Array.isArray(input.ids) || input.ids.length !== rows.length || new Set(input.ids).size !== rows.length ||
            input.ids.some((id: unknown) => !rows.some(row => row.id === id))) throw new InputError('Orden inválido; actualiza los datos.');
        input.ids.forEach((id: string, order: number) => { const row = rows.find(row => row.id === id)!; save(collection, { ...row, order }); });
        result = budget;
      } else if (kind === 'budgets') {
        const current = input.id ? requireRecord('budgets', input.id, 'Presupuesto') : base;
        if (input.id && input.version !== current.version) throw new InputError('El presupuesto cambió; actualiza antes de editar.');
        const start = date(input.start), end = date(input.end), limitCop = integer(input.limitCop);
        if (start > end) throw new InputError('Periodo inválido.');
        if (movements().some(row => row.budgetId === current.id && (row.date < start || row.date > end))) {
          throw new InputError('El periodo excluiría movimientos históricos.');
        }
        result = save(kind, { ...current, name: textField(input.name, 'Nombre'), start, end, limitCop,
          archived: false, version: input.id ? current.version + 1 : 1 });
      } else if (kind === 'groups') {
        const budget = requireRecord('budgets', input.budgetId, 'Presupuesto');
        const name = textField(input.name, 'Grupo', 80);
        if (list('groups').some(row => row.budgetId === budget.id && row.name === name) ||
            list('categories').some(row => row.budgetId === budget.id && row.group === name)) throw new InputError('El grupo ya existe.');
        result = save('groups', { ...base, budgetId: budget.id, name,
          color: /^#[0-9a-f]{6}$/i.test(input.color ?? '') ? input.color : '#898be6',
          icon: input.icon ? textField(input.icon, 'Icono', 40) : 'Folder' });
      } else if (kind === 'edit-group' || kind === 'group-layout') {
        const budget = requireRecord('budgets', input.budgetId, 'Presupuesto');
        const groups = list('groups').filter(g => g.budgetId === budget.id);
        const categories = list('categories').filter(c => c.budgetId === budget.id);
        const names = [...new Set([...groups.map(g => g.name), ...categories.map(c => c.group).filter(Boolean)])];
        if (kind === 'group-layout') {
          if (!Array.isArray(input.names) || input.names.length !== names.length || new Set(input.names).size !== names.length ||
            input.names.some((name: unknown) => !names.includes(name))) throw new InputError('Orden de grupos inválido.');
          result = save('budgets', { ...budget, groupOrder: input.names, version: budget.version + 1 });
        } else {
          const originalName = textField(input.originalName, 'Grupo', 80), name = textField(input.name, 'Nombre', 80);
          if (!names.includes(originalName) || (name !== originalName && names.includes(name))) throw new InputError('Grupo no disponible o nombre duplicado.');
          const current = groups.find(g => g.name === originalName) ?? base;
          result = save('groups', { ...current, budgetId: budget.id, name,
            color: /^#[0-9a-f]{6}$/i.test(input.color ?? '') ? input.color : '#898be6',
            icon: input.icon ? textField(input.icon, 'Icono', 40) : 'Folder', version: current.version + 1 });
          for (const c of categories.filter(c => c.group === originalName)) save('categories', { ...c, group: name, version: c.version + 1 });
          save('budgets', { ...budget, groupOrder: (budget.groupOrder ?? names).map((n: string) => n === originalName ? name : n), version: budget.version + 1 });
        }
      } else if (kind === 'duplicate-budget') {
        const current = requireRecord('budgets', input.id, 'Presupuesto');
        if (input.version !== current.version) throw new InputError('El presupuesto cambió; actualiza antes de duplicar.');
        const start = date(input.start), end = date(input.end);
        if (start > end) throw new InputError('Periodo inválido.');
        result = save('budgets', { ...base, name: textField(input.name, 'Nombre'), limitCop: current.limitCop, start, end, archived: false, groupOrder: current.groupOrder });
        for (const row of list('groups').filter(row => row.budgetId === current.id)) {
          save('groups', { ...base, id: randomUUID(), budgetId: result.id, name: row.name, color: row.color, icon: row.icon });
        }
        for (const row of list('categories').filter(row => row.budgetId === current.id)) {
          save('categories', { ...base, id: randomUUID(), budgetId: result.id, name: row.name,
            group: row.group ?? '', allocatedCop: row.allocatedCop, completed: false, order: row.order });
        }
      } else if (kind === 'categories') {
        const budget = requireRecord('budgets', input.budgetId, 'Presupuesto');
        const current = input.id ? requireRecord(kind, input.id, 'Categoría') : base;
        if (input.id && (current.budgetId !== budget.id || input.version !== current.version)) {
          throw new InputError('La categoría cambió o pertenece a otro presupuesto.');
        }
        const name = textField(input.name, 'Categoría', 80), allocatedCop = integer(input.allocatedCop, true);
        const categories = list(kind).filter(row => row.budgetId === budget.id && row.id !== current.id);
        if (categories.some(row => row.name === name)) throw new InputError('Categoría duplicada.');
        const group = input.group === undefined ? current.group ?? '' : input.group === '' ? '' : textField(input.group, 'Grupo', 80);
        if (input.id && name !== current.name) {
          for (const row of movements().filter(row => row.kind === 'expense' && row.budgetId === budget.id && row.category === current.name)) {
            updateExpense({ ...row, category: name, version: row.version + 1 });
          }
        }
        result = save(kind, { ...current, budgetId: budget.id, name, group, allocatedCop, version: input.id ? current.version + 1 : 1 });
      } else if (kind === 'category-status') {
        const current = requireRecord('categories', input.id, 'Categoría');
        requireRecord('budgets', current.budgetId, 'Presupuesto');
        if (input.version !== current.version) throw new InputError('La categoría cambió; actualiza los datos.');
        if (typeof input.completed !== 'boolean') throw new InputError('Estado de categoría inválido.');
        result = save('categories', { ...current, completed: input.completed, version: current.version + 1 });
      } else if (kind === 'archive') {
        const current = list('budgets').find(row => row.id === input.id);
        if (!current) throw new InputError('Presupuesto no encontrado.');
        if (input.version !== current.version) throw new InputError('El presupuesto cambió; actualiza antes de archivar.');
        if (typeof input.archived !== 'boolean') throw new InputError('Estado inválido.');
        result = save('budgets', { ...current, archived: input.archived, version: current.version + 1 });
      } else if (kind === 'debts') {
        let terms;
        if (input.terms !== undefined) {
          try { terms = validateDebtTerms(input.terms, input.date); debtSchedule(input.principalCop, terms); }
          catch (error) { throw new InputError(error instanceof Error ? error.message : 'Condiciones de deuda inválidas.'); }
        }
        if (input.sourceFile && (typeof input.sourceHash !== 'string' || !/^[a-f0-9]{64}$/.test(input.sourceHash))) throw new InputError('Procedencia de archivo inválida.');
        if (input.sourceFile && list('debts').some(row => row.sourceHash === input.sourceHash)) throw new InputError('Este archivo ya se utilizó para registrar una deuda.');
        result = save(kind, { ...base, creditor: textField(input.creditor, 'Acreedor'),
          concept: textField(input.concept, 'Concepto'), principalCop: integer(input.principalCop), date: date(input.date),
          ...(terms ? { terms } : {}), ...(input.sourceFile ? { sourceFile: textField(input.sourceFile, 'Archivo', 255), sourceHash: input.sourceHash } : {}) });
      } else if (kind === 'debt-text') {
        const current = requireRecord('debts', input.id, 'Deuda');
        if (input.version !== current.version) throw new InputError('La deuda cambió; actualiza los datos.');
        result = save('debts', { ...current, creditor: textField(input.creditor, 'Acreedor'),
          concept: textField(input.concept, 'Concepto'), version: current.version + 1 });
      } else if (kind === 'payments') {
        const debt = requireRecord('debts', input.debtId, 'Deuda');
        const amountCop = integer(input.amountCop), paidDate = date(input.date);
        const paid = list(kind).filter(row => row.debtId === debt.id).reduce((sum, row) => sum + BigInt(row.amountCop), 0n);
        if (paid + BigInt(amountCop) > BigInt(debt.principalCop)) throw new InputError('El abono excede el capital pendiente.');
        if (paidDate < debt.date) throw new InputError('Fecha anterior a la deuda.');
        let movementId = '';
        if (input.accountId) {
          movementId = movement({ concept: `Abono: ${debt.concept}`, category: 'Abono de deuda',
            kind: 'expense', amountCop, date: paidDate, accountId: input.accountId, idempotencyKey: key }, randomUUID()).id;
        }
        result = save(kind, { ...base, debtId: debt.id, amountCop, date: paidDate, accountId: input.accountId || '', movementId });
      } else if (kind === 'calendar-category') {
        const current = input.id ? requireRecord('calendarCategories', input.id, 'Categoría') : base;
        if (input.id && current.version !== input.version) throw new InputError('La categoría cambió.');
        const name = textField(input.name, 'Nombre', 80);
        if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new InputError('Color inválido.');
        if (list('calendarCategories').some(c => c.id !== current.id && c.name === name)) throw new InputError('Categoría duplicada.');
        result = save('calendarCategories', { ...current, name, color: input.color, version: input.id ? current.version + 1 : 1 });
      } else if (kind === 'calendar-entry') {
        const current = input.id ? requireRecord('calendar', input.id, 'Obligación') : base;
        if (input.id && current.version !== input.version) throw new InputError('La obligación cambió.');
        if (typeof input.isPayment !== 'boolean' || typeof input.attended !== 'boolean') throw new InputError('Estado inválido.');
        const categoryId = input.categoryId || '', accountId = input.accountId || '';
        if (categoryId) requireRecord('calendarCategories', categoryId, 'Categoría');
        if (accountId) requireRecord('accounts', accountId, 'Cuenta');
        if (typeof input.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) throw new InputError('Hora inválida.');
        result = save('calendar', { ...current, concept: textField(input.concept, 'Concepto'), date: date(input.date), time: input.time,
          amountCop: integer(input.amountCop, !input.isPayment), isPayment: input.isPayment, attended: input.attended,
          categoryId, accountId, version: input.id ? current.version + 1 : 1 });
      } else if (kind === 'calendar') {
        result = save(kind, { ...base, concept: textField(input.concept, 'Concepto'),
          amountCop: integer(input.amountCop), date: date(input.date), attended: false });
      } else if (kind === 'attend') {
        const current = requireRecord('calendar', input.id, 'Obligación');
        if (input.version !== current.version) throw new InputError('La obligación cambió; actualiza los datos.');
        if (typeof input.attended !== 'boolean') throw new InputError('Estado inválido.');
        result = save('calendar', { ...current, attended: input.attended, version: current.version + 1 });
      } else if (kind === 'investment-snapshot') {
        const sourceKey = textField(input.sourceKey, 'Referencia', 128), snapshotDate = date(input.date);
        if (list('investmentSnapshots').some(row => row.sourceKey === sourceKey)) throw new InputError('Captura ya importada.');
        if (!Array.isArray(input.positions) || !input.positions.length || input.positions.length > 50) throw new InputError('Posiciones inválidas.');
        const reportedTotalMinor = integer(input.reportedTotalMinor, true);
        const symbols = new Set<string>();
        let total = 0n;
        for (const row of input.positions) {
          if (!row || typeof row.symbol !== 'string' || !/^[A-Z][A-Z0-9.-]{0,9}$/.test(row.symbol) || symbols.has(row.symbol)) throw new InputError('Símbolo inválido o duplicado.');
          symbols.add(row.symbol);
          if (typeof row.quantity !== 'string' || !/^(0|[1-9]\d{0,9})(\.\d{1,8})?$/.test(row.quantity) || Number(row.quantity) <= 0) throw new InputError('Cantidad fraccionaria inválida.');
          const totalValueMinor = integer(row.totalValueMinor, true);
          if (typeof row.displayedPnlMinor !== 'string' || !/^-?(0|[1-9]\d{0,15})$/.test(row.displayedPnlMinor) || typeof row.displayedPnlPercent !== 'string' || !/^-?\d{1,5}(\.\d{1,4})?$/.test(row.displayedPnlPercent)) throw new InputError('Variación de captura inválida.');
          total += BigInt(totalValueMinor);
          save('investments', { ...base, id: randomUUID(), symbol: row.symbol, name: textField(row.name, 'Nombre'), quantity: row.quantity,
            currency: 'USD', costMinor: null, totalValueMinor, sourceKey, snapshotDate,
            source: 'Capturas proporcionadas por Brian', marketEnabled: true,
            displayedPnlMinor: row.displayedPnlMinor, displayedPnlPercent: row.displayedPnlPercent, pnlPeriod: 'no indicado' });
        }
        result = save('investmentSnapshots', { ...base, sourceKey, snapshotDate, reportedTotalMinor,
          totalValueMinor: total.toString(), differenceMinor: (BigInt(reportedTotalMinor) - total).toString(), currency: 'USD' });
      } else if (kind === 'investments') {
        result = save(kind, { ...base, symbol: textField(input.symbol, 'Símbolo', 30),
          currency: choice(input.currency, ['COP', 'USD']), quantity: integer(input.quantity),
          costMinor: integer(input.costMinor), valueMinor: integer(input.valueMinor, true) });
      } else if (kind === 'valuation') {
        const current = requireRecord('investments', input.id, 'Posición');
        if (current.sourceKey) throw new InputError('La valoración de la captura se conserva como referencia.');
        if (input.version !== current.version) throw new InputError('La posición cambió; actualiza los datos.');
        result = save('investments', { ...current, valueMinor: integer(input.valueMinor, true),
          version: current.version + 1, valuedAt: new Date().toISOString() });
      } else throw new InputError('Operación financiera desconocida.');
      db.prepare('INSERT INTO finance_operations VALUES(?,?,?,?)').run(owner, key, original, JSON.stringify(result));
      db.exec('RELEASE finance_write');
      return result;
    } catch (error) { db.exec('ROLLBACK TO finance_write; RELEASE finance_write'); throw error; }
  }
  function state() {
    function investmentValue(row: FinanceRecord) {
      if (row.marketEnabled) {
        const cached = db.prepare('SELECT payload FROM market_cache WHERE key=?').get(`${row.symbol}:1d`);
        if (cached) {
          const quote = JSON.parse(cached.payload as string);
          if (quote.symbol === row.symbol && quote.currency === row.currency) return BigInt(positionValueMinor(row.quantity, quote.price));
        }
      }
      return row.totalValueMinor !== undefined ? BigInt(row.totalValueMinor) : BigInt(positionUnitMinor(row.quantity,row.valueMinor));
    }
    const ledger = movements();
    const accounts = list('accounts').map((account): FinanceRecord => {
      const balance = ledger.filter(row => row.accountId === account.id)
        .reduce((sum, row) => sum + (row.kind === 'income' ? 1n : -1n) * BigInt(row.amountCop) * 100n,
          BigInt(account.initialMinor ?? BigInt(account.initialCop) * 100n));
      return { ...account, balanceMinor: balance.toString(), balanceCop: (balance / 100n).toString() };
    });
    const spent = (budgetId: string, category?: string) => ledger
      .filter(row => row.kind === 'expense' && row.budgetId === budgetId && (!category || row.category === category))
      .reduce((sum, row) => sum + BigInt(row.amountCop), 0n).toString();
    const categories: FinanceRecord[] = list('categories').sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(row => {
      const actual = spent(row.budgetId, row.name);
      return { ...row, spentCop: actual, executedCop: row.completed && BigInt(row.allocatedCop) > BigInt(actual) ? row.allocatedCop : actual };
    });
    const budgets: FinanceRecord[] = list('budgets').map(row => ({ ...row, spentCop: spent(row.id),
      executedCop: categories.filter(category => category.budgetId === row.id)
        .reduce((total, category) => total + BigInt(category.executedCop), 0n).toString(),
      allocatedCop: categories.filter(category => category.budgetId === row.id)
        .reduce((total, category) => total + BigInt(category.allocatedCop), 0n).toString(),
    }));
    return { accounts, cards:list('cards'), movements: ledger, budgets, categories, groups: list('groups'), subscriptions: list('subscriptions'),
      debts: list('debts').map(row => ({ ...row, remainingCop: (BigInt(row.principalCop) - list('payments')
        .filter(payment => payment.debtId === row.id).reduce((sum, payment) => sum + BigInt(payment.amountCop), 0n)).toString() })),
      payments: list('payments'),
      calendar: list('calendar').sort((a, b) => a.date.localeCompare(b.date)), calendarCategories: list('calendarCategories'),
      investments: list('investments'), investmentSnapshots: list('investmentSnapshots'),
      investmentTotals: ['COP', 'USD'].map(currency => ({ id: currency, createdAt: '', version: 1, currency,
        costMinor: list('investments').filter(row => row.currency === currency)
          .reduce((sum, row) => sum + (row.costMinor === null ? 0n : BigInt(positionUnitMinor(row.quantity,row.costMinor))), 0n).toString(),
        costComplete: !list('investments').some(row => row.currency === currency && row.costMinor === null),
        valueMinor: list('investments').filter(row => row.currency === currency)
          .reduce((sum, row) => sum + investmentValue(row), 0n).toString(),
      })),
    };
  }
  function remove(kind:string,id:string,version:number) {
    const allowed=['accounts','cards','movements','budgets','categories','groups','debts','payments','investments','subscriptions','calendar','calendarCategories'];
    if(!allowed.includes(kind))throw new InputError('Sección no disponible.');
    db.exec('SAVEPOINT finance_remove');
    try {
      const current=(kind==='movements'?movements():list(kind)).find(r=>r.id===id);
      if(!current||current.version!==version)throw new InputError('El registro cambió o no existe.');
      const linked=()=>{throw new InputError('Hay registros vinculados. Indica primero cómo gestionarlos; no se borrarán en cascada.');};
      if(kind==='accounts'&&[...movements(),...list('cards'),...list('payments'),...list('calendar')].some(r=>r.accountId===id))linked();
      if(kind==='cards'&&list('subscriptions').some(r=>r.cardId===id))linked();
      if(kind==='budgets'&&[...movements(),...list('categories'),...list('groups')].some(r=>r.budgetId===id))linked();
      if(kind==='categories'&&movements().some(r=>r.budgetId===current.budgetId&&r.category===current.name))linked();
      if(kind==='groups'&&list('categories').some(r=>r.budgetId===current.budgetId&&r.group===current.name))linked();
      if(kind==='debts'&&list('payments').some(r=>r.debtId===id))linked();
      if(kind==='calendarCategories'&&list('calendar').some(r=>r.categoryId===id))linked();
      if(kind==='movements'&&list('payments').some(r=>r.movementId===id))throw new InputError('Borra el abono desde su deuda para ajustar ambos registros.');
      if(kind==='payments'&&current.movementId)db.prepare("DELETE FROM expenses WHERE owner=? AND json_extract(payload,'$.id')=?").run(owner,current.movementId);
      if(kind==='movements'&&current.kind==='expense')db.prepare("DELETE FROM expenses WHERE owner=? AND json_extract(payload,'$.id')=?").run(owner,id);
      else db.prepare('DELETE FROM finance_records WHERE owner=? AND kind=? AND id=?').run(owner,kind==='movements'?'incomes':kind,id);
      db.exec('RELEASE finance_remove');return {id,deleted:true};
    }catch(error){db.exec('ROLLBACK TO finance_remove; RELEASE finance_remove');throw error;}
  }
  function shareStatus(id:string) { requireRecord('budgets',id,'Presupuesto');const row=db.prepare('SELECT token FROM budget_shares WHERE owner=? AND budget=?').get(owner,id);return {path:row?'/s/presupuestos/'+row.token:null}; }
  function setShare(id:string,enabled:boolean) {
    requireRecord('budgets',id,'Presupuesto');if(typeof enabled!=='boolean')throw new InputError('Permiso inválido.');
    if(enabled)db.prepare('INSERT INTO budget_shares VALUES(?,?,?) ON CONFLICT(owner,budget) DO NOTHING').run(owner,id,randomBytes(32).toString('hex'));
    else db.prepare('DELETE FROM budget_shares WHERE owner=? AND budget=?').run(owner,id);
    return shareStatus(id);
  }
  function fromShare(token:string) {
    if(!/^[a-f0-9]{64}$/.test(token))return;
    const shared=db.prepare('SELECT budget FROM budget_shares WHERE owner=? AND token=?').get(owner,token);if(!shared)return;
    const current=state(),b=current.budgets.find(b=>b.id===shared.budget&&!b.archived);if(!b)return;
    return {budget:{name:b.name,start:b.start,end:b.end,limitCop:b.limitCop,executedCop:b.executedCop},categories:current.categories.filter(c=>c.budgetId===b.id).map(c=>({name:c.name,group:c.group,allocatedCop:c.allocatedCop,spentCop:c.spentCop,completed:c.completed}))};
  }
  return { write, state, remove, shareStatus, setShare, fromShare };
}
