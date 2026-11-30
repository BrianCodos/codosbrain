export class FinanceDrafts {
  private drafts = new Map<string, { fields: Record<string, string>; extra: Record<string, unknown> }>();
  read(slot: string) { return this.drafts.get(slot); }
  put(slot: string, fields: Record<string, string>, extra: Record<string, unknown>) {
    this.drafts.set(slot, { fields, extra: this.read(slot)?.extra ?? { ...extra } });
  }
  complete(slot: string) { this.drafts.delete(slot); }
}
