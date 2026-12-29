// Lets the player drag, resize and fade every touch control; saved as screen fractions.
const KEY = 'bae-layout';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
export function setupLayout(touch) {
  const root = touch.el, items = [...root.querySelectorAll('.tb, #stick')];
  let data = load(), editing = false, sel = null, drag = null;
  const apply = () => items.forEach(el => { const c = data[el.id]; el.style.cssText = c ? `position:fixed;left:${c.x*100}%;top:${c.y*100}%;right:auto;bottom:auto;translate:-50% -50%;scale:${c.s};opacity:${c.o}` : ''; });
  const bar = document.createElement('div'); bar.hidden = true;
  bar.style.cssText = 'position:fixed;left:50%;top:8px;translate:-50%;z-index:9;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;width:min(440px,90%);background:#0d1630;padding:8px;font-size:12px';
  bar.innerHTML = '<label>O‘lcham <input type="range" data-k="s" min="0.6" max="1.8" step="0.05"></label><label>Shaffoflik <input type="range" data-k="o" min="0.2" max="1" step="0.05"></label><button data-a="save">SAVE</button><button data-a="reset">RESET</button><button data-a="default">DEFAULT</button>';
  root.appendChild(bar);
  const entry = el => data[el.id] ||= (() => { const r = el.getBoundingClientRect(); return { x: (r.x + r.width/2)/innerWidth, y: (r.y + r.height/2)/innerHeight, s: 1, o: 1 }; })();
  root.addEventListener('pointerdown', e => {
    if (!editing || bar.contains(e.target)) return;
    e.stopPropagation(); e.preventDefault();
    const el = e.target.closest('.tb, #stick'); if (!el) return;
    sel = el; drag = e.pointerId; const c = entry(el); apply();
    for (const i of bar.querySelectorAll('input')) i.value = c[i.dataset.k];
  }, true);
  addEventListener('pointermove', e => { if (!editing || e.pointerId !== drag) return; const c = entry(sel); c.x = Math.min(0.96, Math.max(0.04, e.clientX/innerWidth)); c.y = Math.min(0.94, Math.max(0.06, e.clientY/innerHeight)); apply(); });
  addEventListener('pointerup', () => { drag = null; });
  bar.addEventListener('input', e => { if (sel) { entry(sel)[e.target.dataset.k] = +e.target.value; apply(); } });
  let done;
  bar.addEventListener('click', e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'save') { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ } editing = false; bar.hidden = true; root.hidden = true; done(); return; }
    data = a === 'reset' ? load() : {}; apply();
  });
  apply();
  return cb => { done = cb; editing = true; bar.hidden = false; root.hidden = false; };
}
