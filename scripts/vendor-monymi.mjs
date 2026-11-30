// Explicit source allowlist. Never copies configuration, credentials, services or data.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
const source = resolve('C:/Users/brian/CodosBrain/projects/monymi');
const target = resolve('src/monymi');
const seen = new Set();
function copy(name) {
  const file = resolve(source, name);
  if (seen.has(file)) return;
  if (!file.startsWith(source + '/') && !file.startsWith(source + '\\')) throw Error('Outside source');
  if (!/^(components|contexts|utils)\//.test(name) && name !== 'types.ts') throw Error('Not allowlisted: ' + name);
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  const dest = resolve(target, name);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, text);
  for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    const path = resolve(dirname(file), match[1]);
    const dependency = ['', '.ts', '.tsx'].map(ext => path + ext).find(existsSync);
    if (!dependency) throw Error('Missing ' + path);
    copy(relative(source, dependency).replaceAll('\\', '/'));
  }
}
copy('components/BudgetView.tsx');
copy('components/ExpenseView.tsx');
console.log('Copied source files:', seen.size);
