import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const light = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1];
const dark = css.match(/:root\[data-theme=dark\]\s*\{([\s\S]*?)\}/)?.[1];
if (!light || !dark) throw new Error('Both theme token sets are required');
const declarations = block => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([,name,value]) => [name,value.trim()]));
const themes = { light: declarations(light), dark: { ...declarations(light), ...declarations(dark) } };
function luminance(rgb) { return rgb.map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((sum,n,i) => sum + n * [.2126,.7152,.0722][i], 0); }
function contrast(a,b) { const values = [luminance(a), luminance(b)].sort((a,b) => b-a); return (values[0]+.05)/(values[1]+.05); }
const pairs = [
  ['text','canvas',4.5], ['text','surface',4.5], ['muted','surface',4.5], ['muted','raised',4.5],
  ['brand-text','brand-soft',4.5], ['success','surface',4.5], ['warning','surface',4.5], ['danger','surface',4.5], ['info','surface',4.5],
  ['control','surface',3], ['control','canvas',3], ['brand','surface',3],
];
const checks = [];
for (const [theme, tokens] of Object.entries(themes)) {
const palette = Object.fromEntries(Object.entries(tokens).filter(([name]) => name.startsWith('--palette-')).map(([name,value]) => [name.slice(10), value.split(/\s+/).map(Number)]));
checks.push(...pairs.map(([fg,bg,min]) => ({ pair: `${theme} ${fg}/${bg}`, ratio: contrast(palette[fg],palette[bg]), min })));
checks.push({pair:`${theme} primary button`,ratio:contrast(palette['on-primary'],palette.brand),min:4.5});
if(tokens['--color-danger-hover']!=='color-mix(in srgb, var(--color-danger) 90%, black)') throw new Error('Update hover contrast calculation when changing its token.');
checks.push({pair:`${theme} danger button hover`,ratio:contrast(palette['on-primary'],palette.danger.map(n=>n*.9)),min:4.5});
// Fixed event types: verify colored text against the actual 12% tinted surface.
const types = readFileSync(new URL('../shared/event-types.ts', import.meta.url), 'utf8');
for (const [,name] of types.matchAll(/color:\s*['"]var\(--color-([\w-]+)\)['"]/g)) {
  const hex = tokens[`--color-${name}`]?.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (!hex) throw new Error(`Missing event color token ${name}`);
  const rgb=hex.match(/../g).map(n=>parseInt(n,16));
  checks.push({pair:`${theme} event #${hex}/tint`,ratio:contrast(rgb,rgb.map((n,i)=>n*.12+palette.surface[i]*.88)),min:4.5});
}
}
for (const check of checks) console.log(`${check.ratio >= check.min ? 'PASS' : 'FAIL'} ${check.pair}: ${check.ratio.toFixed(2)}:1 (minimum ${check.min})`);
if (checks.some(check => check.ratio < check.min)) process.exitCode = 1;
