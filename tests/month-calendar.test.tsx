import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('calendario compartido: semanas, selección, eventos y navegación sin acciones anidadas', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { MonthCalendar, MonthNavigation } = await import('../src/month-calendar.tsx');
  let selected = '', opened = '', month = '';
  try {
    const ui = render(<><MonthNavigation month="2026-11" onChange={value => { month = value; }} />
      <MonthCalendar month="2026-11" today="2026-11-30" selectedDay="2026-11-03" onSelectDay={value => { selected = value; }}
        itemsForDay={day => day === '2026-11-03' ? [{ id: 'a', title: 'Factura', typeLabel: 'Pago de factura', color: '#ff9988', onClick: () => { opened = 'a'; } }] : []} /></>);
    assert.equal(ui.container.querySelectorAll('.ui-calendar-day').length, 42);
    assert.ok(ui.getByRole('button', { name: '2026-11-03, 1 eventos' }).getAttribute('aria-pressed'));
    fireEvent.click(ui.getByRole('button', { name: '2026-11-04, 0 eventos' }));
    assert.equal(selected, '2026-11-04');
    fireEvent.click(ui.getByRole('button', { name: 'Pago de factura: Factura' }));
    assert.equal(opened, 'a'); assert.equal(selected, '2026-11-04');
    assert.equal(ui.container.querySelectorAll('button button').length, 0);
    assert.ok(ui.getByRole('button', { name: '2026-10-26, 0 eventos' }).hasAttribute('disabled'));
    fireEvent.click(ui.getByRole('button', { name: 'Mes siguiente' })); assert.equal(month, '2026-12');
    fireEvent.click(ui.getByRole('button', { name: 'Mes anterior' })); assert.equal(month, '2026-10');
  } finally { cleanup(); await window.happyDOM.close(); }
});

test('pagos comparte calendario: seleccionar filtra, crear usa fecha elegida y navegar no escribe', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { PaymentCalendarView } = await import('../src/monymi/components/PaymentCalendarView.tsx');
  const { ConfirmProvider } = await import('../src/monymi/contexts/ConfirmContext.tsx');
  const { NotificationProvider } = await import('../src/monymi/contexts/NotificationContext.tsx');
  const { bogotaDay } = await import('../src/reminder-dates.ts');
  const date = bogotaDay().slice(0,7) + '-03';
  let writes = 0; const write = async () => { writes++; };
  try {
    const ui = render(<ConfirmProvider><NotificationProvider><PaymentCalendarView moneySources={[]} api={{
      reminders: [{ id: 'bill', userId: 'local', title: 'Factura de prueba', type: 'one_time', specificDate: date, specificTime: '12:00', notifyTimeBeforeMinutes: 0, isActive: true, isPayment: true, nextNotificationAt: date + 'T17:00:00Z', createdAt: date + 'T17:00:00Z' }], categories: [],
      addReminder: write, updateReminder: write, deleteReminder: write, shareReminder: write, unshareReminder: write,
      addCategory: async () => { writes++; return 'cat'; }, updateCategory: write, deleteCategory: write,
    }} /></NotificationProvider></ConfirmProvider>);
    fireEvent.click(ui.getByRole('button', { name: date + ', 1 eventos' }));
    assert.equal(ui.getByRole('button', { name: date + ', 1 eventos' }).getAttribute('aria-pressed'), 'true');
    assert.ok(ui.getByRole('table', { name: 'Agenda de pagos' }));
    fireEvent.click(ui.getByRole('button', { name: 'Nuevo pago' }));
    assert.equal(ui.container.querySelector<HTMLInputElement>('input[type=date]')?.value, date);
    fireEvent.click(ui.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(ui.getByRole('button', { name: 'Mes siguiente' }));
    assert.equal(ui.container.querySelectorAll('.ui-calendar-select[aria-pressed=true]').length, 0);
    assert.equal(writes, 0);
  } finally { cleanup(); await window.happyDOM.close(); }
});
