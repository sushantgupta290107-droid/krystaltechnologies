/* The background is interactive: the pointer wakes the floor, a click sends a surge or
   opens what was clicked, a drag turns the view. Anything in the page's own text and
   controls keeps working as normal on top.
   On touch screens the world only answers where it can be seen (the gap above each
   section's sheet), never to the touch that stops a scroll. A tap on a machine names it;
   a second tap on the same machine goes to its section. */
import { isStacked } from '../mode.js';
import { buzz } from './buzz.js';

const UI = '.copy, .sheet, a, button, input, select, textarea, label, summary, details, dialog, .bar, .foot, [data-ui], .tip';

export function initStage(getWorld, { onPick, inGap = () => true, onSurge = () => {} }) {
  const root = document.documentElement;
  const canvas = document.getElementById('world');
  const tip = document.getElementById('tip');
  const tipLabel = tip.querySelector('.tip-label');
  const tipHint = tip.querySelector('.tip-hint');
  const isUi = (el) => !!(el && el.closest && el.closest(UI));
  let box = null;
  const ndc = (e) => {
    box = box || canvas.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1];
  };
  window.addEventListener('resize', () => (box = null), { passive: true });

  // a touch while the page is still moving only stops the scroll
  let scrolledAt = -1e9;
  window.addEventListener('scroll', () => (scrolledAt = performance.now()), { passive: true });

  /** on a stacked page, is this point over a sheet rather than the world? */
  const overPaper = (e) => isStacked() && !inGap(e.clientY);
  // the machine named by the last tap, so a second tap can open it
  let named = null;

  let down = null;
  let tipOn = false;
  let tipTimer = 0;
  let px = 0, py = 0;

  function placeTip() {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.max(10, Math.min(px + 16, window.innerWidth - w - 10));
    const y = py + 20 + h > window.innerHeight - 10 ? py - h - 14 : py + 20;
    tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }
  function showTip(info, hint) {
    tipLabel.textContent = info.label;
    tipHint.textContent = hint;
    tipOn = true;
    tip.classList.add('is-on');
    placeTip();
  }
  function hideTip() {
    tipOn = false;
    clearTimeout(tipTimer);
    tip.classList.remove('is-on');
    root.classList.remove('is-pointing');
  }

  window.addEventListener('pointermove', (e) => {
    const w = getWorld();
    if (!w) return;
    px = e.clientX;
    py = e.clientY;
    if (down && e.pointerId === down.id) {
      if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
        // on touch, only sideways drags turn the view; up and down still scroll the page
        if (down.type !== 'mouse' && Math.abs(e.clientY - down.y) > Math.abs(e.clientX - down.x) * 0.8) {
          down = null;
        } else {
          down.drag = true;
          root.classList.add('is-dragging');
          hideTip();
        }
      }
      if (down?.drag) w.dragBy(e.clientX - down.lx, down.type === 'mouse' ? e.clientY - down.ly : 0);
      if (down) {
        down.lx = e.clientX;
        down.ly = e.clientY;
      }
    }
    if (e.pointerType !== 'mouse' && !down) return;
    const [x, y] = ndc(e);
    w.setPointer(x, y, e.pointerType === 'mouse' && !isUi(e.target) && !down?.drag);
    if (tipOn && e.pointerType === 'mouse') placeTip();
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    const w = getWorld();
    if (!w || e.button !== 0 || isUi(e.target)) return;
    if (e.pointerType !== 'mouse' && (overPaper(e) || performance.now() - scrolledAt < 350)) return;
    down = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, drag: false, at: performance.now() };
    const [x, y] = ndc(e);
    w.setPointer(x, y, false);
  });

  window.addEventListener('pointerup', (e) => {
    const w = getWorld();
    if (!w || !down || e.pointerId !== down.id) return;
    const was = down;
    down = null;
    root.classList.remove('is-dragging');
    if (was.drag) w.endDrag();
    else if (!isUi(e.target)) {
      const [x, y] = ndc(e);
      const hit = w.tap(x, y);
      if (hit && hit.kind === 'floor') {
        named = null;
        onSurge();
        if (was.type !== 'mouse') buzz(6);
      } else if (hit) {
        if (was.type === 'mouse') onPick(hit);
        else if (hit.kind === 'machine' && named && named.key === hit.key && performance.now() - named.at < 3000) {
          // the second tap on the same machine: go and read about it
          named = null;
          hideTip();
          onPick(hit);
        } else {
          // on touch, name what was tapped; the page stays where it is
          px = e.clientX;
          py = e.clientY;
          named = hit.kind === 'machine' ? { key: hit.key, at: performance.now() } : null;
          showTip({ label: hit.label }, hit.kind === 'site' ? 'Its feeder is lit' : 'Tap it again to read about it');
          if (hit.kind === 'site') onPick({ ...hit, stay: true });
          buzz(6);
          clearTimeout(tipTimer);
          tipTimer = setTimeout(hideTip, 2600);
        }
      }
    }
    if (e.pointerType !== 'mouse') w.leavePointer();
  });

  window.addEventListener('pointercancel', () => {
    const w = getWorld();
    if (down?.drag) w?.endDrag();
    down = null;
    root.classList.remove('is-dragging');
    w?.leavePointer();
  });

  document.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) {
      getWorld()?.leavePointer();
      hideTip();
    }
  });
  window.addEventListener('scroll', () => {
    if (tipOn && !root.classList.contains('is-pointing')) hideTip();
  }, { passive: true });

  return {
    attach(w) {
      w.onHover((info) => {
        if (!info) return hideTip();
        showTip(info, info.key === 'sites' ? 'Click to follow its feeder' : 'Click to read about it');
        root.classList.add('is-pointing');
      });
    },
  };
}
