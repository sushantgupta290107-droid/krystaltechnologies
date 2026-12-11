/* Map the page scroll to a story position. Each section owns one camera shot.
   The camera holds still while a section fills the screen and moves only in the
   gaps between sections, so text is never read over a moving picture.
   On stacked (phone) layouts it also measures the gap above each section's sheet, where
   that section's subject is framed, and what part of the world is showing right now. */
import { isStacked } from './mode.js';

export function initScroll(onChange) {
  const sections = [...document.querySelectorAll('main [data-shot]')];
  const names = sections.map((s) => s.dataset.shot);
  const bar = document.getElementById('bar');
  let holds = [];
  let gaps = [];
  let fits = [];
  let head = 0;
  let canvasH = window.innerHeight;
  let t = 0;
  // the large viewport height: it stays put while a phone's address bar comes and goes
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100vh;height:100lvh;visibility:hidden;pointer-events:none;';
  document.body.appendChild(probe);
  // the small viewport height: the screen left over when the address bar is showing
  const small = probe.cloneNode();
  small.style.height = '100svh';
  document.body.appendChild(small);

  function measure() {
    const vh = probe.offsetHeight || window.innerHeight;
    canvasH = vh;
    const y0 = window.scrollY;
    const stacked = isStacked();
    head = bar ? bar.getBoundingClientRect().bottom : 0;
    // wide: blend while the seam between two sections crosses the middle of the screen.
    // stacked: blend while the next gap rises into view, so the move ends as its subject settles.
    const [A, B] = stacked ? [0.1, 0.85] : [0.25, 0.75];
    holds = [];
    gaps = [];
    fits = [];
    const svh = Math.min(small.offsetHeight || window.innerHeight, vh);
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      const top = r.top + y0;
      const a = top - vh * A;
      const b = top + r.height - vh * B;
      if (b > a) holds.push([a, b]);
      else {
        const c = top + r.height / 2 - vh / 2;
        holds.push([c, c]);
      }
      if (!stacked) continue;
      // where the world shows through: above the sheet's top edge, or all round a floating card
      if (s.classList.contains('sheet-scene')) {
        gaps.push([top, top + r.height]);
        fits.push(null);
        continue;
      }
      const cut = parseFloat(getComputedStyle(s, '::before').top);
      const edge = Number.isFinite(cut) ? cut : parseFloat(getComputedStyle(s).paddingTop) || 0;
      gaps.push([top, top + edge]);
      // the gap as it stands when the section starts being read; the camera frames its subject there
      const at = fits.length ? vh * A : 0;
      const g0 = Math.max(head, at), g1 = Math.min(svh, at + edge);
      fits.push(g1 > g0 ? { cy: 1 - (g0 + g1) / vh, frac: (g1 - g0) / vh } : null);
    }
    update();
  }

  function position(y) {
    const n = holds.length;
    if (!n) return 0;
    if (y <= holds[0][1]) return 0;
    for (let i = 0; i < n; i++) {
      const [a, b] = holds[i];
      if (y >= a && y <= b) return i;
      const next = holds[i + 1];
      if (next && y > b && y < next[0]) {
        const f = (y - b) / (next[0] - b);
        return i + f * f * (3 - 2 * f);
      }
    }
    return n - 1;
  }

  function update() {
    const nt = position(window.scrollY);
    if (nt !== t) {
      t = nt;
      onChange(t);
    }
  }

  /** The visible stretch of world between the sheets, read fresh each frame:
      cy is its middle in canvas coordinates (-1 bottom, 1 top), frac its height over the canvas height. */
  const out = { cy: 0, frac: 1, y0: 0, y1: 0 };
  function view() {
    if (!gaps.length) {
      out.cy = 0;
      out.frac = 1;
      return out;
    }
    const y = window.scrollY;
    const vis = Math.min(window.innerHeight, canvasH);
    let sw = 0, sc = 0, best = 0, y0 = 0, y1 = 0;
    for (const g of gaps) {
      const a = Math.max(head, g[0] - y), b = Math.min(vis, g[1] - y);
      const h = b - a;
      if (h <= 0) continue;
      // two gaps can show at once around a short sheet: lean towards the bigger one
      const w = h * h;
      sw += w;
      sc += (w * (a + b)) / 2;
      if (h > best) {
        best = h;
        y0 = a;
        y1 = b;
      }
    }
    if (!sw) {
      out.frac = 0;
      return out;
    }
    out.cy = 1 - (2 * (sc / sw)) / canvasH;
    out.frac = best / canvasH;
    out.y0 = y0;
    out.y1 = y1;
    return out;
  }

  /** where section i's subject should stand on a stacked page (null: the default framing) */
  const fit = (i) => fits[i] || null;

  /** is this point on screen inside a gap, where the world can be touched? */
  function inGap(clientY) {
    if (!gaps.length) return true;
    const y = window.scrollY;
    for (const g of gaps) if (clientY >= Math.max(head, g[0] - y) && clientY <= g[1] - y) return true;
    return false;
  }

  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }, { passive: true });
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.querySelector('main'));
  measure();
  onChange(t);

  return {
    names,
    sections,
    get t() {
      return t;
    },
    measure,
    view,
    fit,
    inGap,
  };
}
