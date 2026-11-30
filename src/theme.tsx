import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from './ui.tsx';

type Theme = 'light' | 'dark';
const storageKey = 'codosbrain:theme';
function savedTheme(): Theme {
  try { return window.localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}
/** Applied before mounting the app so every view starts with the same palette. */
export function initializeTheme() {
  const theme = savedTheme();
  document.documentElement.dataset.theme = theme;
  return theme;
}
export function ThemeToggle() {
  const [theme, setTheme] = useState(savedTheme);
  const label = theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro';
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem(storageKey, next); } catch { /* Theme still works without storage. */ }
    setTheme(next);
  }
  return <Button variant="ghost" iconOnly type="button" aria-label={label} title={label} onClick={toggle}>
    {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
  </Button>;
}
