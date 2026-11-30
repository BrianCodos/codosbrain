import type { Memory } from '../server/store.ts';

export class MemoryEdit {
  draft: { text: string; source: string };
  latest: Memory | null = null;
  needsReview = false;
  constructor(public base: Memory) {
    this.draft = { text: base.text, source: base.source };
  }
  observe(memory: Memory) {
    if (memory.id !== this.base.id) return;
    this.latest = memory;
    if (memory.version !== this.base.version) this.needsReview = true;
  }
  reconcile() {
    if (!this.latest) throw new Error('Actualiza los datos y revisa la memoria guardada primero.');
    this.base = this.latest;
    this.needsReview = false;
  }
  async save(write: (id: string, body: { text: string; source: string; version: number }) => Promise<Memory>, refresh: () => Promise<void>) {
    if (this.needsReview) throw new Error('Revisa la versión guardada antes de reintentar. Tu borrador se conserva.');
    try {
      this.base = await write(this.base.id, { ...this.draft, version: this.base.version });
    } catch (error) {
      this.needsReview = true;
      this.latest = null;
      throw error;
    }
    await refresh();
    if (this.needsReview) throw new Error('La memoria cambió de nuevo. Revisa la versión guardada; tu borrador se conserva.');
  }
}
