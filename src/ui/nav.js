/* Top bar: the menu on small screens, a hairline once the page scrolls, the current
   section, and on phones a line along the bar's edge that shows how far down you are. */
export function initNav() {
  const root = document.documentElement;
  const bar = document.getElementById('bar');
  const btn = document.getElementById('menu-btn');
  const menu = document.getElementById('menu');
  const label = document.createElement('span');
  label.textContent = 'Menu';
  btn.replaceChildren(label);

  // the menu's contents come in one after another
  [...menu.children].forEach((el, i) => el.style.setProperty('--i', String(i)));

  const set = (open) => {
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
    // the page stays put under the open menu
    root.style.overflow = open ? 'hidden' : '';
    if (open) menu.scrollTop = 0;
  };
  btn.addEventListener('click', () => set(!bar.classList.contains('is-open')));
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) set(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bar.classList.contains('is-open')) {
      set(false);
      btn.focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (bar.classList.contains('is-open') && !bar.contains(e.target)) set(false);
  });
  // a wide screen has no menu to keep open
  matchMedia('(max-width: 1080px)').addEventListener?.('change', (e) => {
    if (!e.matches && bar.classList.contains('is-open')) set(false);
  });

  let queued = false;
  const onScroll = () => {
    queued = false;
    const y = window.scrollY;
    bar.classList.toggle('is-scrolled', y > 8);
    const max = root.scrollHeight - window.innerHeight;
    bar.style.setProperty('--progress', max > 0 ? Math.min(1, y / max).toFixed(4) : '0');
  };
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(onScroll);
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  const links = [...menu.querySelectorAll('a[href^="#"]')];
  const byId = new Map();
  for (const a of links) {
    const id = a.getAttribute('href').slice(1);
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(a);
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.remove('is-here'));
      byId.get(e.target.id)?.forEach((a) => a.classList.add('is-here'));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((s) => io.observe(s));

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
}
