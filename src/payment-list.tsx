import { Badge } from './ui.tsx';
import { money } from './finance-ui.tsx';
import { bogotaDay } from './reminder-dates.ts';

export interface PaymentItem { id: string; title: string; date: string; amountCop?: string }
export function PaymentList({ items, label = 'Próximos pagos' }: { items: PaymentItem[]; label?: string }) {
  const today = bogotaDay();
  return <ul className="ui-payment-list" aria-label={label}>{items.map(item => {
    const date = new Date(item.date.slice(0, 10) + 'T12:00:00-05:00');
    const overdue = item.date < today;
    return <li key={item.id}>
      <time dateTime={item.date} className="ui-date-tile"><strong>{date.getUTCDate()}</strong><span>{date.toLocaleDateString('es-CO', {month:'short',timeZone:'America/Bogota'})}</span></time>
      <div className="ui-payment-description"><strong>{item.title}</strong><Badge tone={overdue ? 'danger' : 'neutral'}>{overdue ? 'Vencido' : 'Pendiente'}</Badge></div>
      <span className="ui-payment-amount">{item.amountCop !== undefined ? money(item.amountCop) : '—'}</span>
    </li>;
  })}</ul>;
}
