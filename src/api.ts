import type { Expense, Memory, ChatEntry } from '../server/store.ts';
export interface State { expenses: Expense[]; memories: Memory[]; chat: ChatEntry[]; totalCop: string; chatMemoryCount?: number }
let token = '';
export class ApiError extends Error { status: number; constructor(message: string, status: number) { super(message); this.status=status; } }
export async function request<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  if (body !== undefined && !token) token = (await request<{ token?: string }>('/session')).token ?? '';
  const response = await fetch('/api' + path, body === undefined ? {} : { method, headers: { 'Content-Type': 'application/json', 'X-CodosBrain-Token': token }, body: JSON.stringify(body) });
  if (response.status === 403 || response.status === 401) token = '';
  if (response.status === 401 && path !== '/access/login' && typeof window !== 'undefined') window.dispatchEvent(new Event('codos:unauthorized'));
  let result;
  try {
    result = await response.json();
  } catch {
    const message = response.status === 401 ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
      : response.status === 403 ? 'El servidor bloqueó la solicitud (HTTP 403). Recarga la página y comprueba el estado antes de reintentar.'
      : `El servidor devolvió una respuesta no válida (HTTP ${response.status}). Recarga la página y comprueba el estado antes de reintentar.`;
    throw new ApiError(message, response.status);
  }
  if (!response.ok) {
    throw new ApiError(result.error || 'No se pudo completar la solicitud.', response.status);
  }
  if (path === '/session' || path === '/access/login') token = result.token ?? '';
  if (path === '/access/logout') token = '';
  if(body!==undefined&&typeof window!=='undefined')window.dispatchEvent(new Event('codos:data-changed'));
  return result as T;
}
// Conserva la clave ante una respuesta perdida, incluso al recargar la pestaña.
export function pendingKey(operation: string, body: unknown) {
  const slot = 'codosbrain:pending:' + operation;
  const payload = JSON.stringify(body);
  type Pending = { payload: string; key: string };
  function read(): Pending[] {
    const saved = JSON.parse(sessionStorage.getItem(slot) || '[]');
    // Migrate the previous single-operation format without losing its key.
    const entries: Pending[] = Array.isArray(saved) ? saved : [saved];
    if (!entries.every(entry => entry && typeof entry.payload === 'string' && typeof entry.key === 'string')) {
      throw new Error('Registro de operaciones pendientes inválido; no se enviaron datos.');
    }
    return entries;
  }
  const entries = read();
  const key = entries.find(entry => entry.payload === payload)?.key ?? crypto.randomUUID();
  if (!entries.some(entry => entry.key === key)) entries.push({ payload, key });
  sessionStorage.setItem(slot, JSON.stringify(entries));
  return { key, complete: () => {
    const remaining = read().filter(entry => entry.key !== key);
    sessionStorage.setItem(slot, JSON.stringify(remaining));
  } };
}
