import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { Gmail, GMAIL_SCOPE } from '../server/gmail.ts';

test('Gmail: OAuth aislado, solo lectura, historial paginado y extracción sin HTML activo', async () => {
  const store = openStore(':memory:'); const calls: string[] = [];
  const transport: typeof fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/token')) return Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600, scope: GMAIL_SCOPE });
    if (String(url).includes('/profile')) return Response.json({ emailAddress: 'synthetic@example.test', historyId: '20' });
    if (String(url).includes('/history')) return Response.json(String(url).includes('pageToken') ? { historyId: '22', history: [{ messagesAdded: [{ message: { id: 'abc2' } }] }] } : { historyId: '21', nextPageToken: 'next', history: [{ messagesAdded: [{ message: { id: 'abc1' } }] }] });
    return Response.json({ id: String(url).includes('abc2') ? 'abc2' : 'abc1', threadId: 'def1', internalDate: '1796032800000', labelIds: ['INBOX'], snippet: 'Hola', payload: { mimeType: 'text/plain', headers: [{ name: 'Subject', value: 'Prueba' }], body: { data: Buffer.from('Texto del correo').toString('base64url') } } });
  };
  const gmail = new Gmail(store.connectors.auth, 'http://127.0.0.1:3030', transport);
  try {
    gmail.configure({ clientId: 'test.apps.googleusercontent.com', clientSecret: 'secret' });
    const flow = gmail.begin(), url = new URL(flow.url);
    assert.equal(url.searchParams.get('scope'), GMAIL_SCOPE);
    assert.equal(url.searchParams.get('redirect_uri'), 'http://127.0.0.1:3030/api/gmail/callback');
    await assert.rejects(gmail.finish(url.searchParams.get('state')!, 'code', 'wrong'), /autorización/);
    await gmail.finish(url.searchParams.get('state')!, 'code', flow.browserKey);
    const batch = await gmail.changes('20', '2026-11-30T00:00:00Z');
    assert.equal(batch.cursor, '22'); assert.equal(batch.messages.length, 2);
    assert.equal(batch.messages[0].text, 'Texto del correo');
    assert.ok(!JSON.stringify(gmail.status()).includes('secret'));
    assert.equal(store.calendarAuth.load(), null);
    gmail.disconnect(); assert.equal(gmail.status().connected, false);
  } finally { store.close(); }
});
