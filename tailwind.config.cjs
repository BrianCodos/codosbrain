const token = name => `rgb(var(--palette-${name}) / <alpha-value>)`;
const scale = (text, fill, soft) => ({ 50: token(soft), 100: token(soft), 200: token(text), 300: token(text), 400: token(text), 500: token(fill), 600: token(text), 700: token(text), 800: token(soft), 900: token(soft) });
module.exports = {
  content: ['./src/monymi/**/*.{ts,tsx}', './src/monymi-workspace.tsx', './src/pappy/**/*.{ts,tsx}'],
  important: ':is(.monymi-app, .pappy-app)', darkMode: 'class', corePlugins: { preflight: false },
  theme: { extend: {
    colors: {
      white: token('surface'),
      gray: { 50: token('canvas'), 100: token('divider'), 200: token('control'), 300: token('muted'), 400: token('muted'), 500: token('muted'), 600: token('secondary'), 700: token('text'), 800: token('text'), 900: token('text') },
      green: scale('success', 'success', 'surface'), red: scale('danger', 'danger', 'surface'),
      purple: scale('brand-text', 'brand', 'brand-soft'), pink: scale('brand-text', 'brand', 'brand-soft'), teal: scale('info', 'info', 'surface'),
      // Compatibility names for imported components; semantic states use success/warning/danger.
      emerald: scale('brand-text', 'brand', 'brand-soft'),
      success: scale('success', 'success', 'surface'),
      rose: scale('danger', 'danger', 'surface'),
      amber: scale('warning', 'warning', 'surface'),
      orange: scale('warning', 'warning', 'surface'),
      blue: scale('info', 'info', 'surface'),
      violet: scale('brand-text', 'brand', 'brand-soft'),
      indigo: scale('brand-text', 'brand', 'brand-soft'),
      slate: { 50: token('text'), 100: token('text'), 200: token('secondary'), 300: token('secondary'), 400: token('muted'), 500: token('muted'), 600: token('control'), 700: token('divider'), 800: token('raised'), 850: token('surface'), 900: token('canvas'), 950: token('canvas') },
    },
    fontFamily: { sans: ['var(--font-body)'] },
    fontWeight: { normal: 'var(--font-weight-body)', medium: 'var(--font-weight-label)', semibold: 'var(--font-weight-heading)', bold: 'var(--font-weight-heading)', extrabold: 'var(--font-weight-emphasis)', black: 'var(--font-weight-emphasis)' },
    fontSize: { xs: 'var(--text-caption)', sm: 'var(--text-small)', base: 'var(--text-body)', lg: 'var(--text-title)', xl: 'var(--text-section)', '2xl': 'var(--text-page)', '3xl': 'var(--text-metric)' },
    spacing: { 1: 'var(--space-1)', 2: 'var(--space-2)', 3: 'var(--space-3)', 4: 'var(--space-4)', 5: 'var(--space-5)', 6: 'var(--space-6)', 8: 'var(--space-8)' },
    borderRadius: { lg: 'var(--radius-control)', xl: 'var(--radius)', '2xl': 'var(--radius)', '3xl': 'var(--radius)' },
    zIndex: { 60: '60' },
  } },
  plugins: [function({ addUtilities }) { addUtilities({ '.text-white': { color: 'var(--color-text)' }, '.bg-white': { backgroundColor: 'var(--color-surface)' } }); }],
};
