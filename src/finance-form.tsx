import {InputControl, SelectControl} from './form-controls.tsx';
import { Button } from './ui.tsx';
import { useState } from 'react';
import { pendingKey, request } from './api.ts';
import { FinanceDrafts } from './finance-drafts.ts';
export type Field = { name: string; label: string; type?: string; options?: { id: string; name: string }[]; optional?: boolean; value?: string };
const drafts = new FinanceDrafts();
export function FinanceForm({ title, operation, fields, extra = {}, refresh, busy, execute, onSaved }: {
  title: string; operation: string; fields: Field[]; extra?: Record<string, unknown>;
  refresh: () => Promise<void>; busy: boolean;
  execute: (work: () => Promise<void>) => Promise<void>;
  onSaved?: (record: any) => void;
}) {
  const slot = operation + ':' + String(extra.id ?? extra.budgetId ?? 'new');
  const [, redraw] = useState(0);
  const cached = drafts.read(slot);
  return <form onChange={event => {
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    drafts.put(slot, fields, extra);
  }} onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = { ...Object.fromEntries(new FormData(form)), ...(drafts.read(slot)?.extra ?? extra) };
    void execute(async () => {
      const pending = pendingKey('/finance/' + operation, body);
      const saved = await request('/finance/' + operation, { ...body, idempotencyKey: pending.key });
      await refresh();
      pending.complete();
      drafts.complete(slot);
      form.reset();
      onSaved?.(saved);
    });
  }}>
    <h3>{title}</h3>
    <fieldset disabled={busy}>
      {fields.map(field => <label key={field.name}>{field.label}
        {field.options ? <SelectControl name={field.name} required={!field.optional} defaultValue={cached?.fields[field.name] ?? field.value ?? ''}>
          <option value="">{field.optional ? 'Sin asignar' : 'Seleccionar'}</option>
          {field.options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </SelectControl> : <InputControl name={field.name} type={field.type ?? 'text'} required={!field.optional}
          defaultValue={cached?.fields[field.name] ?? field.value} maxLength={200} />}
      </label>)}
      <Button>{busy ? 'Guardando…' : title}</Button>
      {extra.version !== undefined && <Button type="button" className="secondary" onClick={() => {
        const saved = drafts.read(slot);
        if (saved) {
          drafts.complete(slot); drafts.put(slot, saved.fields, extra); redraw(value => value + 1);
        }
      }}>He revisado los datos: aplicar mi borrador a la versión actual ({String(extra.version)})</Button>}
    </fieldset>
  </form>;
}


