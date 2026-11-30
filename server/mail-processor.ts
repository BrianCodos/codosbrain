import { InputError, type openStore } from './store.ts';
import type { Gmail } from './gmail.ts';
import { Gemini } from './gemini.ts';
import { GEMINI_MODEL } from './connectors-store.ts';

export class MailProcessor {
  private running?: Promise<void>;
  private generation = 0;
  private error = '';
  private lastRun = '';
  private store: ReturnType<typeof openStore>;
  private gmail: Pick<Gmail, 'status' | 'profile' | 'changes'>;
  private ai: Pick<Gemini, 'analyze'>;
  constructor(store: ReturnType<typeof openStore>, gmail: Pick<Gmail, 'status' | 'profile' | 'changes'>, ai: Pick<Gemini, 'analyze'> = new Gemini()) { this.store = store; this.gmail = gmail; this.ai = ai; }
  private day() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  invalidate() { this.generation++; }
  async stop() { this.invalidate(); await this.running; }
  status() {
    const config = this.store.connectors.config(), rows = this.store.information.list();
    return { gmail: this.gmail.status(), configured: !!config.apiKey, enabled: config.enabled, dailyLimit: config.dailyLimit, model: GEMINI_MODEL, running: !!this.running, lastRun: this.lastRun, error: this.error, usage: this.store.connectors.usage(this.day()), queued: rows.filter(r => r.status === 'queued').length, saved: rows.filter(r => r.status === 'saved').length, review: rows.filter(r => r.status === 'review').length };
  }
  run(): Promise<void> {
    if (this.running) return this.running;
    const work = this.process().catch(() => { this.error = 'No se pudo abrir la configuración local de conexiones.'; }); this.running = work;
    return work.finally(() => { if (this.running === work) this.running = undefined; });
  }
  private async process() {
    const config = this.store.connectors.config();
    if (!config.enabled || !this.gmail.status().connected) return;
    const generation = this.generation;
    const active = () => generation === this.generation && this.store.connectors.config().enabled && this.gmail.status().connected;
    try {
      const syncStarted = new Date().toISOString();
      const profile = await this.gmail.profile(); if (!active()) return;
      const previous = this.store.connectors.sync(profile.emailAddress);
      if (!previous) {
        // Explicitly start at activation time. No unbounded historical import.
        this.store.connectors.saveSync(profile.emailAddress, { cursor: profile.historyId, lastSync: syncStarted });
      } else {
        const batch = await this.gmail.changes(previous.cursor, previous.lastSync, active); if (!active()) return;
        if (batch.account !== profile.emailAddress) throw new InputError('La cuenta de Gmail cambió durante la consulta.');
        this.store.information.enqueue(batch.messages);
        this.store.connectors.saveSync(batch.account, { cursor: batch.cursor, lastSync: syncStarted });
      }
      this.error = ''; this.lastRun = new Date().toISOString();
      // Bounded work, persisted queue; closing the dashboard does not stop it.
      for (const row of this.store.information.pending(profile.emailAddress).slice(0, 10)) {
        if (!active()) return;
        const day = this.day();
        try {
          let result = row.staged;
          if (result === undefined) {
            if (!this.store.connectors.reserve(day)) return;
            const analysis = await this.ai.analyze(row.mail, config.apiKey);
            this.store.information.stage(row.key, analysis.result);
            this.store.connectors.recordTokens(day, analysis.inputTokens, analysis.outputTokens);
            result = analysis.result;
          }
          if (!active()) return;
          this.store.information.complete(row.mail.account, row.mail.id, result);
        } catch (error) {
          if (!active()) return;
          this.store.information.failure(row.key);
          this.error = error instanceof InputError ? error.message : 'No se pudo incorporar la información. Se conserva en cola.';
          break; // Back off until the next cycle; no retry storm.
        }
      }
    } catch (error) { if (active()) this.error = error instanceof InputError ? error.message : 'No se pudo actualizar Gmail. Los datos locales se conservan.'; }
  }
}
