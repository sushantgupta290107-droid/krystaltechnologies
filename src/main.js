import './styles/main.css';
import { detectQuality } from './quality.js';
import { initScroll } from './scroll.js';
import { initNav } from './ui/nav.js';
import { initSizer } from './ui/sizer.js';
import { initReader } from './ui/reader.js';
import { initContact } from './ui/contact.js';
import { initLang } from './ui/lang.js';
import { initMains, initSites } from './ui/scene.js';
import { initStage } from './ui/stage.js';
import { isStacked } from './mode.js';
import { buzz } from './ui/buzz.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SECTION_FOR = { grid: 'grid', stabilizer: 'stabilizer', ups: 'ups', batteries: 'batteries', panels: 'panels', solar: 'solar', sites: 'sites' };

let world = null;
const wanted = { sizing: null, mains: true, focus: -1 };

// the headline comes in once the type has loaded
const loaded = () => root.classList.add('is-loaded');
if (navigator.webdriver || !document.fonts) loaded();
else Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(loaded);

initNav();
initReveal();
initReader();
initContact();
initLang();
const story = initScroll((t) => world?.setStory(t));
initSizer((r) => {
  wanted.sizing = r;
  world?.setSizing(r);
});
initMains((on) => {
  wanted.mains = on;
  world?.setMains(on);
});
const sites = initSites((id) => {
  wanted.focus = id;
  world?.focusSite(id);
});
const coach = initCoach();
const stage = initStage(() => world, {
  onPick(hit) {
    if (hit.kind === 'site') sites.select(hit.site);
    if (hit.stay) return;
    const el = document.getElementById(SECTION_FOR[hit.key] || '');
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  },
  inGap: (y) => story.inGap(y),
  onSurge: () => coach.done(),
});

if (matchMedia('(pointer: coarse)').matches) {
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = 'The floor behind this page is wired. Tap it to send a surge, tap a machine to read about it, or drag sideways to turn the view.';
}

/** On a phone, a small pointer in the opening gap says the floor can be touched. It goes
    for good once the visitor has sent a surge, from it or from the floor. */
function initCoach() {
  const el = document.getElementById('coach');
  const KEY = 'kt-coach-done';
  let gone = false;
  try {
    gone = sessionStorage.getItem(KEY) === '1';
  } catch {
    /* private mode */
  }
  const done = () => {
    if (!el || gone) return;
    gone = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* private mode */
    }
    el.classList.add('is-gone');
    setTimeout(() => (el.hidden = true), 450);
  };
  el?.addEventListener('click', () => {
    world?.pulse();
    buzz(10);
    done();
  });
  return {
    done,
    show() {
      if (el && !gone && isStacked()) el.hidden = false;
    },
  };
}

/** each section's words come in as they reach the screen */
function initReveal() {
  if (reduced || !('IntersectionObserver' in window)) return;
  const items = [...document.querySelectorAll('main .copy, main .scene > .sheet')];
  for (const el of items) if (el.matches('.copy')) [...el.children].forEach((c, i) => c.style.setProperty('--i', i));
  root.classList.add('reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  items.forEach((el) => io.observe(el));
}

const quality = detectQuality();
if (!quality) root.classList.add('no-world');
else boot();

async function boot() {
  const canvas = document.getElementById('world');
  try {
    const { World } = await import('./world/World.js');
    const w = new World(canvas, { quality, reduced });
    await w.init();
    w.setShots(story.names);
    w.setView(story.view, story.fit);
    w.setStory(story.t);
    w.snap();
    if (wanted.sizing) w.setSizing(wanted.sizing);
    if (!wanted.mains) w.setMains(false);
    if (wanted.focus >= 0) w.focusSite(wanted.focus);
    stage.attach(w);
    world = w;
    if (new URLSearchParams(location.search).has('debug')) window.__krystal = w;
    w.start();
    requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.add('is-ready')));
    root.classList.add('has-world');
    root.dataset.quality = quality;
    setTimeout(() => coach.show(), 1600);

    let queued = false;
    window.addEventListener('resize', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        w.resize();
      });
    });
    // rest while the tab is hidden or a brochure is open
    const reader = document.getElementById('reader');
    const rest = () => (document.hidden || reader?.open ? w.stop() : w.start());
    document.addEventListener('visibilitychange', rest);
    if (reader) new MutationObserver(rest).observe(reader, { attributes: true, attributeFilter: ['open'] });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      w.stop();
      root.classList.add('world-lost');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      root.classList.remove('world-lost');
      w.start();
    });
  } catch (err) {
    console.warn('The 3D view could not start; the page works without it.', err);
    root.classList.add('no-world');
    world = null;
  }
}
