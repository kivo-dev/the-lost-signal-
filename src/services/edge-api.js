// Client for the Edge Worker's score API. The game is fully playable if the API is unreachable.
let token = null;
async function post(path, body) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 4000);
  try { return await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal }); }
  finally { clearTimeout(timer); }
}
export async function startSession() {
  token = null;
  try { const r = await post('/api/start'); if (!r.ok) return false; const j = await r.json(); token = j.token || null; return !!token; } catch (e) { return false; }
}
export async function submitScore(stats, score) {
  if (!token) return { status: 'offline' };
  try {
    const r = await post('/api/score', { token, stats, score });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.verified) return { status: 'verified' };
    return { status: 'rejected', error: j.error || String(r.status) };
  } catch (e) { return { status: 'offline' }; }
}
