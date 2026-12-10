/* Top bar: the menu on small screens, a hairline once the page scrolls, and the current section. */
export function initNav() {
  const bar = document.getElementById('bar');
  const btn = document.getElementById('menu-btn');
  const menu = document.getElementById('menu');
  const set = (open) => {
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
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

  const onScroll = () => bar.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = [...menu.querySelectorAll('a')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.remove('is-here'));
      byId.get(e.target.id)?.classList.add('is-here');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((s) => io.observe(s));

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
}
