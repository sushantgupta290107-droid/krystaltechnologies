/* Controls inside the story that act on the world: the mains switch and the list of sites. */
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
  sw.addEventListener('click', () => set(sw.getAttribute('aria-checked') !== 'true'));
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
  let sticky = -1;
  const press = (id) => {
    sticky = id;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.site) === id)));
    onFocus(id);
  };
  buttons.forEach((b) => {
    const id = Number(b.dataset.site);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('pointerenter', () => onFocus(id));
    b.addEventListener('focus', () => onFocus(id));
    b.addEventListener('click', () => press(sticky === id ? -1 : id));
  });
  list.addEventListener('pointerleave', () => onFocus(sticky));
  list.addEventListener('focusout', (e) => {
    if (!list.contains(e.relatedTarget)) onFocus(sticky);
  });
  return { select: press };
}
