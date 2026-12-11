/* The sizing sentence: loads and hours in, a UPS and a battery bank out. */
const STANDARD_AH = [7, 9, 12, 18, 26, 42, 65, 100, 150, 200];
const PHONE = '919815023846';

export function sizeUps({ pc = 0, server = 0, ac = 0, other = 0, hours = 1 }) {
  const watts = pc * 250 + server * 800 + ac * 1500 + other;
  if (watts <= 0) return null;
  const kva = Math.max(1, Math.ceil(((watts / 0.8) * 1.2) / 1000));
  const perString = kva <= 1 ? 2 : kva <= 3 ? 8 : kva <= 6 ? 16 : kva <= 10 ? 20 : kva <= 60 ? 32 : 40;
  const need = (watts * hours) / (perString * 12 * 0.85);
  let strings = 1;
  while (need / strings > 200) strings++;
  const ah = STANDARD_AH.find((s) => s >= need / strings) ?? 200;
  return { watts, kva, perString, strings, batteries: perString * strings, ah, hours };
}

const fmt = (n) => n.toLocaleString('en-IN');

export function initSizer(onResult) {
  const form = document.getElementById('size');
  if (!form) return;
  const out = {
    kva: document.getElementById('r-kva'),
    kind: document.getElementById('r-kind'),
    bat: document.getElementById('r-bat'),
    load: document.getElementById('r-load'),
    world: document.getElementById('r-world'),
    send: document.getElementById('size-send'),
    bank: document.getElementById('r-bank'),
  };
  const bank = drawBank(out.bank);
  const read = (name) => {
    const el = form.elements[name];
    const v = parseFloat(el.value);
    const min = parseFloat(el.min), max = parseFloat(el.max);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
  };

  function update() {
    const input = { pc: read('pc'), server: read('server'), ac: read('ac'), other: read('other'), hours: read('hours') };
    const r = sizeUps(input);
    if (!r) {
      out.kva.textContent = 'Add a load';
      out.kind.textContent = '';
      out.bat.textContent = 'Enter at least one computer, server, air conditioner or some watts';
      out.load.textContent = '';
      out.send.setAttribute('aria-disabled', 'true');
      bank(0);
      return;
    }
    out.send.removeAttribute('aria-disabled');
    out.kva.textContent = `${r.kva} kVA`;
    out.kind.textContent = r.kva <= 10 ? 'online UPS, tower model' : 'online UPS, three-phase cabinet';
    out.bat.textContent = r.strings > 1
      ? `${r.batteries} batteries, 12 V ${r.ah} Ah, in ${r.strings} parallel strings of ${r.perString}`
      : `${r.batteries} batteries, 12 V ${r.ah} Ah`;
    out.load.textContent = `Load about ${fmt(r.watts)} W for ${r.hours} ${r.hours === 1 ? 'hour' : 'hours'}.`;
    bank(r.batteries);
    out.world.textContent = r.batteries > 40
      ? 'The bank in the view lights 40 of them; the UPS screen shows the size.'
      : 'The UPS screen and the battery bank in the view now show this size.';
    const msg = [
      'Hi Krystal Technologies, I used the sizing tool on your website.',
      `Load: ${input.pc} computers, ${input.server} servers, ${input.ac} air conditioners, ${fmt(input.other)} W other.`,
      `Backup wanted: ${r.hours} hours.`,
      `Suggested: ${r.kva} kVA online UPS with ${r.batteries} x 12 V ${r.ah} Ah batteries.`,
      'Please send me a quote.',
    ].join('\n');
    out.send.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`;
    onResult(r);
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  out.send.addEventListener('click', (e) => {
    if (out.send.getAttribute('aria-disabled') === 'true') e.preventDefault();
  });
  update();
}

/** One cell per battery in the bank; cells that a change adds come in one after another. */
const MAX_CELLS = 120;
function drawBank(el) {
  if (!el) return () => {};
  let shown = 0;
  const more = document.createElement('b');
  return (n) => {
    const want = Math.min(n, MAX_CELLS);
    more.remove();
    if (want > shown) {
      const frag = document.createDocumentFragment();
      for (let i = shown; i < want; i++) {
        const c = document.createElement('i');
        c.className = 'is-new';
        c.style.setProperty('--d', String(Math.min(i - shown, 40)));
        frag.append(c);
      }
      el.append(frag);
    } else {
      while (el.childElementCount > want) el.lastElementChild.remove();
    }
    shown = want;
    if (n > MAX_CELLS) {
      more.textContent = `+${n - MAX_CELLS}`;
      el.append(more);
    }
  };
}
