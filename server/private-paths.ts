/** Defense before static/Vite middleware. Private workspace files are never web assets. */
export function isPrivatePath(raw: string): boolean {
  let path = raw.split('?')[0];
  try { for (let i=0; i<3; i++) { const decoded=decodeURIComponent(path); if(decoded===path)break; path=decoded; } }
  catch { return true; }
  path=path.replaceAll('\\','/').toLowerCase();
  if (path.includes('\0') || /(?:^|\/)\.\.(?:\/|$)/.test(path)) return true;
  return /(?:^|\/)(?:data|server|docs|planning|reports|scripts|tests|\.test-data|\.git|\.codex|\.agents|\.aws)(?:\/|$)/.test(path)
    || /(?:^|\/)(?:\.env(?:\.[^/]*)?|auth\.json|credentials\.json|agents\.md)(?:$|\/)/.test(path)
    || /\.(?:sqlite(?:-shm|-wal)?|db|connectors-key|pem|key|log)(?:$|\/)/.test(path);
}
