import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { openStore } from '../server/store.ts';
import { GoogleCalendar, GOOGLE_SCOPES } from '../server/google-calendar.ts';

test('Google: OAuth con state, cookie, PKCE, permisos de lectura; paginación y renovación sin exponer tokens', async () => {
  const store = openStore(':memory:');
  const calls: { url: string; init?: RequestInit }[] = [];
  const transport: typeof fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/token')) return Response.json({ access_token: 'private-access', refresh_token: 'private-refresh', expires_in: 0, scope: GOOGLE_SCOPES });
    if (String(url).includes('calendarList')) return Response.json({ items: [{ id: 'primary-id', summary: 'Principal', primary: true }] });
    const next = new URL(String(url)).searchParams.get('pageToken');
    return Response.json(next ? { items: [{ id: 'timed', summary: 'Con hora', start: { dateTime: '2026-11-26T09:00:00-05:00' }, end: { dateTime: '2026-11-26T10:00:00-05:00' } }] } : { nextPageToken: 'next', items: [{ id: 'all-day', summary: 'Todo el día', start: { date: '2026-11-26' }, end: { date: '2026-11-27' } }, { id: 'gone', status: 'cancelled' }] });
  };
  const google = new GoogleCalendar(store.calendarAuth, 'http://127.0.0.1:3030', transport);
  try {
    assert.deepEqual(google.status(), { configured: false, connected: false });
    assert.throws(() => google.begin(), /configura/i);
    google.configure({ clientId: 'test.apps.googleusercontent.com', clientSecret: 'synthetic-secret' });
    const flow = google.begin(); const url = new URL(flow.url), state = url.searchParams.get('state')!;
    assert.equal(url.searchParams.get('scope'), GOOGLE_SCOPES);
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    await assert.rejects(google.finish('wrong-state', 'code', flow.browserKey), /autorización/);
    await assert.rejects(google.finish(state, 'code', 'wrong-cookie'), /autorización/);
    assert.equal(calls.length, 0);
    await google.finish(state, 'code', flow.browserKey);
    const body = new URLSearchParams(String(calls[0].init?.body));
    assert.equal(createHash('sha256').update(body.get('code_verifier')!).digest('base64url'), url.searchParams.get('code_challenge'));
    await assert.rejects(google.finish(state, 'code', flow.browserKey), /autorización/);
    assert.equal(google.status().connected, true);
    assert.ok(!JSON.stringify(google.status()).includes('private'));
    const calendars = await google.calendars(); assert.equal(calendars[0].name, 'Principal');
    const events = await google.events('2026-11', 'primary');
    assert.equal(events.length, 2); assert.equal(events[0].allDay, true); assert.equal(events[1].source, 'google');
    const requests = calls.filter(call => call.url.includes('/events?'));
    assert.equal(requests.length, 2);
    assert.equal(new URL(requests[0].url).searchParams.get('singleEvents'), 'true');
    assert.equal(new URL(requests[0].url).searchParams.get('timeMin'), '2026-11-01T00:00:00-05:00');
    assert.ok(calls.some(call => String(call.init?.body).includes('grant_type=refresh_token')));
    await assert.rejects(google.events('2026-99', 'primary'), /Mes/);
    google.disconnect(); assert.equal(google.status().connected, false);
    assert.deepEqual(await google.events('2026-11', 'primary'), []);
  } finally { store.close(); }
});

test('Google: denegación, fallo de red y desconexión durante OAuth no guardan una conexión falsa', async () => {
  const store = openStore(':memory:');
  let resolveToken!: (response: Response) => void;
  const google = new GoogleCalendar(store.calendarAuth, 'http://127.0.0.1:3030', async () => new Promise(resolve => { resolveToken = resolve; }));
  try {
    google.configure({ clientId: 'test.apps.googleusercontent.com', clientSecret: 'test' });
    const flow = google.begin();
    const pending = google.finish(new URL(flow.url).searchParams.get('state')!, 'code', flow.browserKey);
    google.disconnect();
    resolveToken(Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600, scope: GOOGLE_SCOPES }));
    await assert.rejects(pending, /cambió/);
    assert.equal(google.status().connected, false);
    const failing = new GoogleCalendar(store.calendarAuth, 'http://127.0.0.1:3030', async () => { throw new Error('sensitive upstream text'); });
    const retry = failing.begin();
    await assert.rejects(failing.finish(new URL(retry.url).searchParams.get('state')!, 'code', retry.browserKey), /No se pudo contactar/);
    assert.equal(failing.status().connected, false);
  } finally { store.close(); }
});
