/* Map the page scroll to a story position. Each section owns one camera shot.
   The camera holds still while a section fills the screen and moves only in the
   gaps between sections, so text is never read over a moving picture. */
import { isStacked } from './mode.js';

export function initScroll(onChange) {
  const sections = [...document.querySelectorAll('main [data-shot]')];
  const names = sections.map((s) => s.dataset.shot);
  let holds = [];
  let t = 0;
  // the large viewport height: it stays put while a phone's address bar comes and goes
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100vh;height:100lvh;visibility:hidden;pointer-events:none;';
  document.body.appendChild(probe);

  function measure() {
    const vh = probe.offsetHeight || window.innerHeight;
    const y0 = window.scrollY;
    // wide: blend while the seam between two sections crosses the middle of the screen.
    // stacked: blend while the next stage rises into view, so the move ends as its subject appears.
    const [A, B] = isStacked() ? [0.1, 0.85] : [0.25, 0.75];
    holds = sections.map((s) => {
      const r = s.getBoundingClientRect();
      const top = r.top + y0;
      const a = top - vh * A;
      const b = top + r.height - vh * B;
      if (b > a) return [a, b];
      const c = top + r.height / 2 - vh / 2;
      return [c, c];
    });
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
  };
}
