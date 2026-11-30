import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
const source = resolve('C:/Users/brian/CodosBrain/projects/monymi');
const target = resolve('src/monymi');
function copy(name) {
  const dest = resolve(target, name);
  if (existsSync(dest)) return;
  if (!/^(components|utils)\//.test(name)) throw Error('Dependency not allowlisted: ' + name);
  const file = resolve(source, name);
  let text = readFileSync(file, 'utf8');
  if (name.endsWith('MoneySourcesView.tsx')) {
    text = text.replace(/^import .*useInvestments.*\r?\n/m, '').replace(/^import .*utils\/investments.*\r?\n/m, '')
      .replace('interface MoneySourcesViewProps {', 'interface MoneySourcesViewProps {\n  investmentCop: number;\n  investmentUsd: number;')
      .replace('  moneySources,', '  investmentCop, investmentUsd,\n  moneySources,')
      .replace('  const { investments, stockData, loading: investmentsLoading } = useInvestments();', '  const investmentsLoading = false;')
      .replace('computePortfolioValue(investments, stockData)', 'investmentUsd')
      .replace('getUsdToCopRate(stockData)', 'undefined as number | undefined')
      .replace('usdToCopRate ? portfolioValue * usdToCopRate : 0', 'investmentCop')
      .replace('más el valor de tus acciones convertido a pesos', 'más las inversiones valoradas manualmente en COP')
      .replace('Valor de mercado de tus acciones (Mis Inversiones)', 'Valoración manual en USD; no se suma a los pesos');
  }
  if (name.endsWith('HomeView.tsx')) {
    text = text.replace(/^import .*use(DebtManager|Investments|Reminders).*\r?\n/gm, '')
      .replace(/^import .*utils\/(investments|debtStats).*\r?\n/gm, '')
      .replace('interface HomeViewProps {', `interface HomeViewProps {
    summary: { debtMetrics: { totalOriginal: number; totalPaid: number; totalRemaining: number }; debtCount: number; investmentCop: number; investmentUsd: number; reminders: import('../types').Reminder[] };
`)
      .replace('({ activeBudget, moneySources,', '({ summary, activeBudget, moneySources,')
      .replace('const { debts, loading: debtsLoading } = useDebtManager();', 'const debtsLoading = false;')
      .replace('const { investments, stockData, loading: investmentsLoading } = useInvestments();', 'const investmentsLoading = false;')
      .replace('const { reminders, loading: remindersLoading } = useReminders();', 'const reminders = summary.reminders; const remindersLoading = false;')
      .replace('computePortfolioValue(investments, stockData)', 'summary.investmentUsd')
      .replace('getUsdToCopRate(stockData)', 'undefined as number | undefined')
      .replace('usdToCopRate ? portfolioValue * usdToCopRate : 0', 'summary.investmentCop')
      .replace("const activeDebts = useMemo(() => debts.filter((d) => !d.isArchived), [debts]);", '')
      .replace('const debtMetrics = useMemo(() => computeDebtGlobalMetrics(debts), [debts]);', 'const debtMetrics = summary.debtMetrics;')
      .replaceAll('activeDebts.length', 'summary.debtCount');
  }
  if (name.endsWith('ArchivedBudgetsView.tsx')) text = text.replace(/^import .*useAuth.*\r?\n/m, '');
  text = text.replace(/<button\b[\s\S]*?<\/button>/g, button => /<Trash2/.test(button) ? button.replace('<button', '<button disabled aria-label="No disponible en modo local"') : button);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, text);
  for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    const path = resolve(dirname(file), match[1]);
    const dependency = ['', '.ts', '.tsx'].map(ext => path + ext).find(existsSync);
    if (!dependency) throw Error('Missing ' + path);
    copy(relative(source, dependency).replaceAll('\\', '/'));
  }
}
for (const page of ['MoneySourcesView', 'HomeView', 'ArchivedBudgetsView']) copy('components/' + page + '.tsx');
