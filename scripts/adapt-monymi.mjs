import { readFileSync, writeFileSync } from 'node:fs';
function edit(path, fn) { const p = 'src/monymi/' + path; writeFileSync(p, fn(readFileSync(p, 'utf8'))); }
edit('components/BudgetView.tsx', s => s.replace("type: 'default'", "type: 'info'")
  .replace('onShare={onShareBudget}', 'onShare={async (...args) => { await onShareBudget(...args); }}')
  .replace('onUnshare={onUnshareBudget}', 'onUnshare={async (...args) => { await onUnshareBudget(...args); }}')
  .replaceAll('formatter={(value: number) =>', 'formatter={(value) =>')
  .replaceAll('formatCurrency(value)', 'formatCurrency(Number(value ?? 0))')
  .replaceAll('moneySources={moneySources}\n', 'moneySources={moneySources}\n')
  .replace(/(<SortableCategoryItem\s[\s\S]*?)(\/\>)/g, (all, props, end) => props.includes('onEditCategory=') ? all : props + ' onEditCategory={onEditCategory}' + end));
edit('types.ts', s => s.replace('export interface BudgetCategory {', 'export interface BudgetCategory {\n  icon?: string;'));
edit('components/ui/InlineEditableCurrency.tsx', s => s.replace('    value: number;', '    style?: React.CSSProperties;\n    value: number;').replace('    value,', '    style,\n    value,').replace('onClick={handleStartEdit}', 'style={style} onClick={handleStartEdit}'));
for (const file of ['components/ui/Input.tsx', 'components/ui/Select.tsx']) {
  edit(file, s => s.replace("import React from 'react';", "import React, { useId } from 'react';")
    .replace('  return (', '  const generatedId = useId();\n  const id = props.id ?? generatedId;\n  return (')
    .replace('<label className=', '<label htmlFor={id} className=').replace('<input ', '<input id={id} ').replace('<select ', '<select id={id} '));
}
for (const file of ['components/BudgetView.tsx', 'components/ExpenseView.tsx', 'components/modals/AddExpenseModal.tsx']) {
  edit(file, s => s.replaceAll('receiptFile?: File | null) =>', 'receiptFile?: File | null, date?: string) =>'));
}
for (const file of ['components/ExpenseView.tsx', 'components/modals/AddExpenseModal.tsx']) {
  edit(file, s => s.replace("    const [amount, setAmount] = useState('');", "    const [amount, setAmount] = useState('');\n    const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));")
    .replace('moneySourceId || undefined, receiptFile);', 'moneySourceId || undefined, receiptFile, date);')
    .replace(/(<form[^>]*>)/, '$1\n                    <Input label="Fecha del gasto" type="date" required value={date} onChange={e => setDate(e.target.value)} />')
    .replace('document.body', "document.querySelector('.monymi-app') || document.body"));
}
edit('components/ui/ToastContainer.tsx', s => s.replace('document.body', "document.querySelector('.monymi-app') || document.body"));
// Keep unavailable capabilities visibly disabled; never attach a fake save handler.
for (const file of ['components/BudgetView.tsx', 'components/ExpenseHistoryCard.tsx']) {
  edit(file, s => s.replace(/<button\b[\s\S]*?<\/button>/g, button => /<Trash2|<Share2/.test(button) ? button.replace('<button', '<button disabled aria-label="No disponible en modo local"') : button)
    .replaceAll('onUploadReceipt={(expenseId)', 'onUploadReceipt={undefined} data-unused-upload={(expenseId: string)'));
}
