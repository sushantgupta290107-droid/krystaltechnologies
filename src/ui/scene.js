/* Controls inside the story that act on the world: the mains switch and the list of sites. */
import { buzz } from './buzz.js';

export function initMains(onChange) {
  const sw = document.getElementById('mains');
  if (!sw) return;
  const state = document.getElementById('mains-state');
  const note = document.getElementById('mains-note');
  const NOTES = {
    on: 'Mains back. The batteries return to charging, and the machines did not notice either change.',
    off: 'Mains off. The UPS is running the load from its batteries with no break: on the floor the grid lines have gone dark and the battery lines are carrying the current, while the line to the machines has not changed.',
  };
  const set = (on, say = true) => {
    sw.setAttribute('aria-checked', String(on));
    state.textContent = on ? 'on' : 'off';
    if (say) note.textContent = on ? NOTES.on : NOTES.off;
    onChange(on);
  };
  sw.addEventListener('click', () => {
    set(sw.getAttribute('aria-checked') !== 'true');
    buzz(12);
  });
  // the supply comes back once you move on
  const section = document.getElementById('ups');
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && sw.getAttribute('aria-checked') === 'false') set(true);
  }).observe(section);
}

export function initSites(onFocus) {
  const list = document.querySelector('.sites');
  if (!list) return { select() {} };
  const buttons = [...list.querySelectorAll('[data-site]')];
  // on phones the list is a row of cards you swipe through (main.css)
  const row = matchMedia('(max-width: 699.98px)');
  let sticky = -1;
  let lit = -1;
  let shown = false;

  const press = (id) => {
    sticky = id;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.site) === id)));
    onFocus(id);
  };

  /** the card in view lights its site; it stays lit while the row is on screen */
  const light = (id) => {
    if (id === lit) return;
    lit = id;
    buttons.forEach((b) => b.classList.toggle('is-lit', Number(b.dataset.site) === id));
    onFocus(id);
  };
  const inView = () => {
    // the card whose left edge is nearest the row's snap line
    const x = list.getBoundingClientRect().left + (parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0);
    let best = 0, bestD = Infinity;
    buttons.forEach((b, i) => {
      const d = Math.abs(b.parentElement.getBoundingClientRect().left - x);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return Number(buttons[best].dataset.site);
  };
  const settle = () => {
    if (!row.matches || !shown) return;
    const id = inView();
    if (id !== lit) buzz(6);
    light(id);
  };

  buttons.forEach((b) => {
    const id = Number(b.dataset.site);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('pointerenter', (e) => {
      if (!row.matches && e.pointerType === 'mouse') onFocus(id);
    });
    b.addEventListener('focus', () => {
      if (!row.matches) onFocus(id);
    });
    b.addEventListener('click', () => {
      if (!row.matches) return press(sticky === id ? -1 : id);
      // on a phone, a tap brings the card into place and lights it
      b.parentElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
      buzz(6);
      light(id);
    });
  });
  list.addEventListener('pointerleave', (e) => {
    if (!row.matches && e.pointerType === 'mouse') onFocus(sticky);
  });
  list.addEventListener('focusout', (e) => {
    if (!row.matches && !list.contains(e.relatedTarget)) onFocus(sticky);
  });

  // swiping: light the card that settles in place
  let timer = 0;
  if ('onscrollend' in window) list.addEventListener('scrollend', settle);
  list.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(settle, 140);
  }, { passive: true });

  // arriving at the row lights its first card; leaving puts the network back
  new IntersectionObserver(([e]) => {
    if (!row.matches) return;
    shown = e.isIntersecting;
    if (shown) light(inView());
    else {
      lit = -1;
      buttons.forEach((b) => b.classList.remove('is-lit'));
      onFocus(-1);
    }
  }, { threshold: 0.6 }).observe(list);

  return { select: (id) => (row.matches ? light(id) : press(id)) };
}
