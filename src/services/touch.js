// Bridges the HTML on-screen buttons to the game. Pointer capture keeps multi-touch (run + jump) reliable.
export const touch = { left: false, right: false, jump: false, attack: false };
export function bindTouchControls() {
  document.querySelectorAll('[data-control]').forEach((button) => {
    const key = button.dataset.control;
    const release = (e) => { if (e) e.preventDefault(); touch[key] = false; button.classList.remove('is-down'); };
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[key] = true; button.classList.add('is-down'); try { button.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
    button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  const releaseAll = () => { for (const k of Object.keys(touch)) touch[k] = false; document.querySelectorAll('[data-control].is-down').forEach((b) => b.classList.remove('is-down')); };
  window.addEventListener('blur', releaseAll); window.addEventListener('pagehide', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
}
export function setInGame(on) { document.body.classList.toggle('in-game', !!on); for (const k of Object.keys(touch)) touch[k] = false; }   // always clear: no stuck input across scenes/restarts
