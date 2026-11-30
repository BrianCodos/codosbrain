import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('Marfil: light scheme, semantic density and typography have one owner', () => {
  const tokens = readFileSync('src/tokens.css', 'utf8');
  assert.match(tokens, /color-scheme:\s*light/);
  for (const role of ['font-weight-body', 'font-weight-heading', 'layout-rail', 'layout-context', 'layout-header', 'layout-gap', 'page-gutter', 'control-height', 'color-on-primary']) {
    assert.ok(tokens.includes(`--${role}:`), `Missing semantic token ${role}`);
  }
  for (const file of readdirSync('src').filter(file => file.endsWith('.css') && file !== 'tokens.css')) {
    const css = readFileSync(`src/${file}`, 'utf8');
    assert.doesNotMatch(css, /#[\da-f]{3,8}\b/i, `${file}: colors belong in tokens`);
    assert.doesNotMatch(css, /font-(?:size|weight):\s*\d/, `${file}: typography belongs in tokens`);
    assert.doesNotMatch(css, /color-scheme:\s*dark/, `${file}: stale theme`);
  }
});
