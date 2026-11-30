import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const source = 'C:/Users/brian/CodosBrain/projects/monymi/components/';
let debt = readFileSync(source + 'debts/DebtList.tsx', 'utf8')
  .replace("import { Debt, Installment } from '../../types';", `export interface Debt { id: string; bank: string; loanType: 'other'; startDate: string; amount: string; remaining: string; paidCount: number; isArchived?: boolean; }`)
  .replace("import { formatCurrency } from '../../utils/format';", "import { money as formatCurrency } from '../../../finance-ui.tsx';")
  .replace("import { computeDebtGlobalMetrics } from '../../utils/debtStats';", '')
  .replace('computeDebtGlobalMetrics(debts)', "({ totalOriginal: debts.reduce((n, d) => n + BigInt(d.amount), 0n).toString() })")
  .replace("header: 'Banco'", "header: 'Acreedor'").replace("header: 'Tasa'", "header: 'Registro'")
  .replace('{debt.annualInterestRate}% E.A.', 'Capital manual')
  .replace("header: 'Cuotas Pagadas'", "header: 'Abonos registrados'")
  .replace(/const insts = debt.installments \|\| \[\];[\s\S]*?return `\$\{paidCuotas\}\/\$\{totalCuotas\}`;/, 'return debt.paidCount;')
  .replace('title="Eliminar Deuda"', 'disabled title="Borrado no disponible en modo local"');
mkdirSync('src/monymi/components/debts', { recursive: true });
writeFileSync('src/monymi/components/debts/DebtList.tsx', debt);
let portfolio = readFileSync(source + 'investments/PortfolioList.tsx', 'utf8')
  .replace("import { Investment } from '../../types';", `export interface Investment { id: string; symbol: string; shares: string; currency: string; valueMinor: string; }`)
  .replace("import { YahooFinanceData } from '../../services/yahooFinance.service';", '')
  .replace('    stockData: Record<string, YahooFinanceData>;', '')
  .replace('investments, stockData, onEdit', 'investments, onEdit')
  .replace(/    \/\/ Calculate total portfolio[\s\S]*?    const columns:/, `    const format = (minor: bigint, currency: string) => currency === 'USD' ? (minor / 100n).toLocaleString('es-CO') + ',' + (minor % 100n).toString().padStart(2, '0') + ' USD' : minor.toLocaleString('es-CO') + ' COP';
    const columns:`)
  .replace(/                const currentPrice = stockData\[inv.symbol\]\?\.regularMarketPrice \|\| 0;\r?\n                const currentValue = inv.shares \* currentPrice;\r?\n                const percent = totalPortfolioValue > 0 \? \(currentValue \/ totalPortfolioValue\) \* 100 : 0;/, '')
  .replace('{currentPrice > 0 && <Badge size="sm" color="slate">{percent.toFixed(1)}%</Badge>}', '<Badge size="sm" color="slate">{inv.currency}</Badge>')
  .replace("header: 'Precio Actual'", "header: 'Valoración manual'")
  .replace(/                const currentPrice = stockData\[inv.symbol\]\?\.regularMarketPrice \|\| 0;\r?\n                return currentPrice > 0 \? `\$\$\{currentPrice.toFixed\(2\)\}` : 'Cargando...';/, '                return format(BigInt(inv.valueMinor), inv.currency);')
  .replace(/                const currentPrice = stockData\[inv.symbol\]\?\.regularMarketPrice \|\| 0;\r?\n                const currentValue = inv.shares \* currentPrice;\r?\n                return currentPrice > 0 \? `\$\$\{currentValue.toFixed\(2\)\}` : '-';/, '                return format(BigInt(inv.shares) * BigInt(inv.valueMinor), inv.currency);')
  .replace('title="Editar inversión"', 'title="Actualizar valoración"')
  .replace('title="Eliminar inversión"', 'disabled title="Borrado no disponible en modo local"');
mkdirSync('src/monymi/components/investments', { recursive: true });
writeFileSync('src/monymi/components/investments/PortfolioList.tsx', portfolio);
