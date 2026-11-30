import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button, MetricCard } from './ui.tsx';

/** Local visual privacy only. Hidden amounts are not rendered or put in title/ARIA attributes. */
export function MoneyMetric({ preferenceKey, value, label, ...props }: ComponentProps<typeof MetricCard> & { preferenceKey: string }) {
  const storageKey = `codosbrain:money-hidden:${preferenceKey}`;
  const [hidden, setHidden] = useState(() => {
    try { return window.localStorage.getItem(storageKey) === 'true'; } catch { return false; }
  });
  const toggle = () => {
    setHidden(!hidden);
    try { window.localStorage.setItem(storageKey, String(!hidden)); } catch { /* Works for this session. */ }
  };
  const action = <Button variant="ghost" size="sm" iconOnly type="button" aria-label={`${hidden ? 'Mostrar' : 'Ocultar'} ${label}`} aria-pressed={hidden} onClick={toggle}>
    {hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
  </Button>;
  return <MetricCard {...props} label={label} value={hidden ? <span aria-label="Importe oculto">••••••</span> : value} action={action} />;
}
