import {formatBillingMoney} from './billing-format.ts';
import type { ReactNode } from 'react';
import type { DisplayReminder } from './reminder-demo.ts';
import { eventType } from '../shared/event-types.ts';
import { eventTime } from './reminder-dates.ts';
import { Badge, Disclosure, Surface, categoryStyle } from './ui.tsx';
import { money } from './finance-ui.tsx';

export function ReminderCard({ event, children }: { event: DisplayReminder; children?: ReactNode }) {
  return <Surface as="article" aria-label={event.title} className={`reminder-event panel ${event.source}`} style={categoryStyle(eventType(event.kind).color)}>
    <div className="reminder-event-meta"><Badge className="reminder-type-badge"><i className="event-type-dot" aria-hidden="true" />{eventType(event.kind).label}</Badge>
      {!event.demo && <span className="reminder-source">{event.managedBy ? 'Suscripciones y facturas' : event.source === 'google' ? 'Google Calendar · solo lectura' : 'CodosBrain · propio'}</span>}</div>
    <h4>{event.title}</h4>
    <p className="reminder-event-time">{eventTime(event)}</p>
    {event.amountMinor&&<strong className="payment-amount">{formatBillingMoney(event.amountMinor,event.currency??'COP')}</strong>}
    {!event.amountMinor && event.amountCop && <strong className="payment-amount">{money(event.amountCop)}</strong>}
    {event.location && <p className="reminder-location">{event.location}</p>}
    {event.notes && <Disclosure label="Ver notas"><p className="reminder-notes">{event.notes}</p></Disclosure>}
    {children}
  </Surface>;
}
