import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
function visit(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = resolve(dir, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (/\.tsx?$/.test(file)) update(file);
  }
}
function update(file) {
  const text = readFileSync(file, 'utf8').replace(/(from\s+['"]|import\(['"])(\.[^'"]+)(['"])/g, (all, prefix, path, suffix) => {
    if (/\.tsx?$/.test(path)) return all;
    const extension = ['.ts', '.tsx'].find(ext => existsSync(resolve(dirname(file), path + ext)));
    return extension ? prefix + path + extension + suffix : all;
  });
  writeFileSync(file, text);
}
visit('src/monymi');
update(resolve('src/monymi-workspace.tsx'));
update(resolve('src/monymi-adapter.ts'));
