import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
const source = resolve('C:/Users/brian/CodosBrain/projects/monymi'), target = resolve('src/monymi');
function copy(name) {
  const dest = resolve(target, name);
  if (existsSync(dest)) return;
  if (!/^(components|utils)\//.test(name)) throw Error('Not allowlisted: ' + name);
  const file = resolve(source, name);
  let text = readFileSync(file, 'utf8');
  if (name.endsWith('PaymentCalendarView.tsx')) {
    text = text.replace(/^import .*use(Reminders|CalendarCategories).*\r?\n/gm, '')
      .replace('interface PaymentCalendarViewProps {', `interface PaymentCalendarViewProps {
    api: {
      reminders: Reminder[]; categories: CalendarCategory[];
      addReminder: (input: Partial<Reminder>) => Promise<void>;
      updateReminder: (id: string, input: Partial<Reminder>) => Promise<void>;
      deleteReminder: (id: string) => Promise<void>;
      shareReminder: (id: string, permission: 'view' | 'edit') => Promise<void>;
      unshareReminder: (id: string) => Promise<void>;
      addCategory: (name: string, color: string) => Promise<string>;
      updateCategory: (id: string, name: string, color: string) => Promise<void>;
      deleteCategory: (id: string) => Promise<void>;
    };
`)
      .replace('({ moneySources })', '({ moneySources, api })')
      .replace('const { reminders, loading, addReminder, updateReminder, deleteReminder, shareReminder, unshareReminder } = useReminders();', 'const { reminders, addReminder, updateReminder, deleteReminder, shareReminder, unshareReminder } = api; const loading = false;')
      .replace('const { categories, addCategory, updateCategory, deleteCategory } = useCalendarCategories();', 'const { categories, addCategory, updateCategory, deleteCategory } = api;')
      .replaceAll('<option value="daily">', '<option disabled value="daily">').replaceAll('<option value="weekly">', '<option disabled value="weekly">').replaceAll('<option value="monthly">', '<option disabled value="monthly">')
      .replace('value={form.notifyTimeBeforeMinutes}', 'disabled title="Notificaciones no disponibles en modo local" value={form.notifyTimeBeforeMinutes}')
      .replaceAll('Pago registrado.', 'Obligación guardada; no se ha debitado dinero.').replaceAll('Pagado', 'Atendido');
  }
  text = text.replace(/<button\b[\s\S]*?<\/button>/g, button => /<Trash2|<Share2/.test(button) ? button.replace('<button', '<button disabled aria-label="No disponible en modo local"') : button);
  text = text.replace(/<Button\b[\s\S]*?\/\>/g, button => /<Trash2|<Share2/.test(button) ? button.replace('<Button', '<Button disabled') : button);
  mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, text);
  for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    const path = resolve(dirname(file), match[1]);
    const dependency = ['', '.ts', '.tsx'].map(ext => path + ext).find(existsSync);
    if (!dependency) throw Error('Missing ' + path);
    copy(relative(source, dependency).replaceAll('\\', '/'));
  }
}
copy('components/PaymentCalendarView.tsx');
