import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

// Architecture checks: prevent reintroducing independent tables and month grids.
// This checks component ownership, not runtime correctness or accessibility.
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(path.join(directory, entry.name)) : path.join(directory, entry.name)))).flat();
}
const errors = [];
let views = 0, calendars = 0;
const tokens = await readFile('src/tokens.css', 'utf8');
const definedTokens = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(match=>match[1]));
for (const file of (await files('src')).filter(file => /\.(tsx?|css)$/.test(file))) {
  const name = file.replaceAll('\\', '/');
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/var\((--(?:color|palette|space|text|font|leading|control|radius|motion|layout)-[\w-]+)/g)) {
    if (!definedTokens.has(match[1])) errors.push(`${name}: unknown design token ${match[1]}. Define it in tokens.css or reuse an existing role.`);
  }
  if (name.endsWith('.tsx')) {
    views++;
    if (/<(?:button|input|select|textarea)\b/.test(source) && name !== 'src/form-controls.tsx') errors.push(`${name}: native controls belong to form-controls.tsx; compose Button/NavItem/Field or the control atoms.`);
    if (/#[\da-f]{3,8}\b/i.test(source)) errors.push(`${name}: theme colors belong in tokens.css; serializable category colors in design-system.ts.`);
    if (/text-\[\d+(?:px|rem)\]/.test(source)) errors.push(`${name}: use semantic typography tokens, not arbitrary font sizes.`);
    if (/<table\b/.test(source) && name !== 'src/data-table.tsx') errors.push(`${name}: use Table or TableFrame instead of a separate HTML table.`);
    if (/<MonthCalendar\b/.test(source)) calendars++;
    if (/getMonthGrid\(/.test(source) && name !== 'src/month-calendar.tsx') errors.push(`${name}: render month grids through MonthCalendar.`);
  }
  if (name.endsWith('.css') && name !== 'src/tokens.css') {
    if (/#[\da-f]{3,8}\b/i.test(source)) errors.push(`${name}: colors belong in tokens.css.`);
    if (/font-(?:size|weight):\s*\d/.test(source)) errors.push(`${name}: typography belongs in tokens.css.`);
  }
  if (/getMonthGrid\s*=/.test(source) && name !== 'src/calendar-grid.ts') errors.push(`${name}: duplicate calendar date calculation.`);
  if (name.endsWith('.css') && /\.ui-calendar-days\s*[{,]/.test(source) && name !== 'src/month-calendar.css') errors.push(`${name}: calendar styling belongs in month-calendar.css.`);
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`PASS: ${views} TSX files checked; ${calendars} calendar consumers; one table renderer and one month grid implementation.`);
