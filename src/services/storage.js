// localStorage wrapper that never throws (private mode / blocked storage must not break the game).
export const store = {
  get(key, fallback) { try { const v = localStorage.getItem('lostsignal.' + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem('lostsignal.' + key, JSON.stringify(value)); } catch (e) { /* ignore */ } },
};
