/** Remove private retry drafts at the explicit session boundary; preserve UI preferences. */
export function clearPrivateSession() {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.sessionStorage;
    for (const key of Object.keys(storage)) {
      if (key.startsWith('codosbrain:pending:') || key.startsWith('codosbrain:pappy:pending:')) storage.removeItem(key);
    }
  } catch { /* Storage can be disabled by the browser. */ }
  window.dispatchEvent(new Event('codos:session-cleared'));
}
