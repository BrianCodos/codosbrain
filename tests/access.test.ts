import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { accessStore, hashPassword, verifyPassword } from '../server/access.ts';

test('password hashing, revocable sessions, expiry and persistent login throttling', async () => {
  const password = 'a synthetic long passphrase';
  const hash = await hashPassword(password);
  assert.notEqual(hash, await hashPassword(password));
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('incorrect', hash), false);
  await assert.rejects(hashPassword('short'), /14/);
  const db = new DatabaseSync(':memory:');
  try {
    let now = 1000;
    const access = accessStore(db, () => now);
    const session = access.create(hash);
    assert.ok(access.read(session.id, hash));
    assert.equal(access.read(session.id, hash + 'changed'), undefined);
    assert.equal(access.read('forged', hash), undefined);
    assert.ok(!JSON.stringify(db.prepare('SELECT * FROM access_sessions').all()).includes(session.id));
    access.revoke(session.id);
    assert.equal(access.read(session.id, hash), undefined);
    const expired = access.create(hash);
    now += 8 * 60 * 60 * 1000 + 1;
    assert.equal(access.read(expired.id, hash), undefined);
    for (let i = 0; i < 10; i++) assert.equal(access.reserveLogin(), true);
    assert.equal(accessStore(db, () => now).reserveLogin(), false);
    now += 15 * 60 * 1000;
    assert.equal(access.reserveLogin(), true);
  } finally { db.close(); }
});
