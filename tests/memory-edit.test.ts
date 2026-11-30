import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryEdit } from '../src/memory-edit.ts';
import { openStore } from '../server/store.ts';

test('confirmed PATCH followed by failed refresh preserves draft and can safely recover', async () => {
  const store = openStore(':memory:');
  try {
    const edit = new MemoryEdit(store.addMemory({ text: 'Original', source: 'Synthetic', idempotencyKey: 'edit-1' }));
    edit.draft = { text: 'My correction', source: 'My source' };
    const write = async (id: string, body: typeof edit.draft & { version: number }) => store.editMemory(id, body);
    await assert.rejects(edit.save(write, async () => { throw new Error('read failed'); }), /read failed/);
    assert.equal(edit.base.version, 2);
    assert.deepEqual(edit.draft, { text: 'My correction', source: 'My source' });
    edit.observe(store.listMemories()[0]);
    await edit.save(write, async () => {});
    assert.equal(store.listMemories()[0].text, 'My correction');
  } finally { store.close(); }
});

test('concurrent edit and lost PATCH response require explicit reconciliation without losing draft', async () => {
  for (const lostResponse of [false, true]) {
    const store = openStore(':memory:');
    try {
      const original = store.addMemory({ text: 'Original', source: 'Synthetic', idempotencyKey: 'edit-2' });
      const edit = new MemoryEdit(original);
      edit.draft = { text: 'Preserve my draft', source: 'Draft source' };
      const draft = { ...edit.draft };
      if (!lostResponse) store.editMemory(original.id, { text: 'Other tab', source: 'Other source', version: 1 });
      await assert.rejects(edit.save(async (id, body) => {
        const saved = store.editMemory(id, body);
        if (lostResponse) throw new Error('response lost');
        return saved;
      }, async () => {}));
      assert.equal(edit.needsReview, true);
      assert.deepEqual(edit.draft, draft);
      edit.observe(store.listMemories()[0]); // Actualizar datos must not silently adopt v2
      assert.equal(edit.base.version, 1);
      assert.equal(edit.latest?.version, 2);
      let writes = 0;
      await assert.rejects(edit.save(async (id, body) => { writes++; return store.editMemory(id, body); }, async () => {}), /revis/i);
      assert.equal(writes, 0);
      edit.reconcile(); // explicit user decision after reviewing server text
      assert.deepEqual(edit.draft, draft);
      assert.equal(edit.base.version, 2);
      // A further concurrent change still must be rejected by SQLite.
      store.editMemory(original.id, { text: 'Another change', source: 'Other tab', version: 2 });
      await assert.rejects(edit.save(async (id, body) => store.editMemory(id, body), async () => {}));
      edit.observe(store.listMemories()[0]);
      edit.reconcile();
      await edit.save(async (id, body) => store.editMemory(id, body), async () => {});
      assert.equal(store.listMemories()[0].text, draft.text);
    } finally { store.close(); }
  }
});
