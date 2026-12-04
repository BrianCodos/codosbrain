import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, request } from '../src/api.ts';

test('agent activation reports an HTML gateway failure without leaking markup or retrying the write', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (path: string) => {
    calls.push(path);
    if (path === '/api/session') return Response.json({ token: 'synthetic' });
    return new Response('<!DOCTYPE html><html>private gateway details</html>', { status: 502, headers: { 'Content-Type': 'text/html' } });
  });
  await assert.rejects(request('/agent/config', { enabled: true, version: 0 }), error => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 502);
    assert.match(error.message, /servidor.*502/i);
    assert.match(error.message, /estado/i);
    assert.doesNotMatch(error.message, /DOCTYPE|private gateway|Unexpected token/);
    return true;
  });
  assert.deepEqual(calls, ['/api/session', '/api/agent/config']);
});
