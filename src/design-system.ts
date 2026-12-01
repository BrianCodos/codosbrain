import type { CSSProperties } from 'react';

/** Serializable swatches for user-owned categories, not the application theme.
 * Native color inputs and stored records require literal hex values.
 * Existing custom colors are never rewritten when the theme changes. */
export const categorySwatches = ['#5b6f41', '#426680', '#655389', '#9b4934', '#356b60', '#805e25', '#795361', '#5c6570'] as const;
export const defaultCategoryColor = categorySwatches[0];

/** Recharts accepts CSS custom properties; no second chart palette. */
export const chartTheme = {
  height: { portfolio: 220, secondary: 150 },
  series: ['var(--color-primary)', 'var(--color-info)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-danger)', 'var(--color-event)'],
  tick: { fill:'var(--color-muted)', fontSize:'var(--text-caption)' },
  tooltip: { background:'var(--color-surface)', border:'1px solid var(--color-divider)', borderRadius:'var(--radius-control)', color:'var(--color-text)', padding:'var(--space-3)', boxShadow:'var(--shadow-popover)' } satisfies CSSProperties,
};
