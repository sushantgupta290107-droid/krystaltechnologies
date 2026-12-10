/* Shared pieces for the Krystal world: materials, geometry helpers, and the
   KT-branded artwork painted onto screens, labels and plates. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FONT = '"Mona Sans", "Segoe UI", system-ui, sans-serif';
export const BLUE = new THREE.Color('#2b35f0');
export const SCREEN = { bg: '#070a16', ink: '#eef1ff', dim: 'rgba(238,241,255,.55)', faint: 'rgba(238,241,255,.13)', blue: '#7a86ff', alert: '#f2f4ff' };

/* ---------- brand assets ---------- */
// the full Krystal mark: the APPLYING TECHNOLOGIES roundel with its five green bars
let mark = null;
const MARK_ASPECT = 1024 / 659;
export async function loadBrand() {
  const fonts = document.fonts
    ? Promise.all(['500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 64px "Mona Sans"`))).catch(() => null)
    : null;
  const img = new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = '/assets/brand/logo-mark.png';
  });
  const [, im] = await Promise.all([fonts, img]);
  mark = im;
}

/* ---------- geometry ---------- */
export function rb(w, h, d, r = 0.01, seg = 2) {
  const rr = Math.max(1e-4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return new RoundedBoxGeometry(w, h, d, seg, rr);
}
export const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cy = (rt, rbt, h, seg = 20) => new THREE.CylinderGeometry(rt, rbt, h, seg);

export function put(parent, geo, material, p = [0, 0, 0], r = null) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(p[0], p[1], p[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  parent.add(m);
  return m;
}

/** printed artwork on a surface, lit by the scene */
export function sticker(parent, w, h, tex, p, r = null, { rough = 0.55, metal = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: rough, metalness: metal, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = put(parent, new THREE.PlaneGeometry(w, h), m, p, r);
  mesh.renderOrder = 2;
  return mesh;
}

/** a self-lit screen */
export function screen(parent, w, h, tex, p, r = null) {
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = put(parent, new THREE.PlaneGeometry(w, h), m, p, r);
  mesh.userData.keep = true;
  return mesh;
}

/** the material for one object's light lines; all its bars share it, so they bake into one mesh */
export function barMaterial() {
  return new THREE.MeshBasicMaterial({ color: BLUE.clone(), toneMapped: false });
}
/** a strip of Krystal-blue light */
export function lightBar(parent, w, h, d, p, material) {
  return put(parent, bx(w, h, d), material, p);
}
const OFF = new THREE.Color('#3a3f52');
const HOT = new THREE.Color('#8f9aff');
/** 0 = off (dark grey), 1 = Krystal blue, up to 2 = brighter */
export function setLevel(material, level) {
  const c = material.color;
  if (level <= 1) c.copy(OFF).lerp(BLUE, Math.max(0, level));
  else c.copy(BLUE).lerp(HOT, Math.min(1, level - 1));
}

/* ---------- materials (one of each, shared) ---------- */
const MATS = new Map();
export function mat(name) {
  if (MATS.has(name)) return MATS.get(name);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const defs = {
    porcelain: () => P({ color: '#eceff4', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.28 }),
    shell: () => S({ color: '#f1f3f7', roughness: 0.88 }),
    utility: () => S({ color: '#cdd2db', roughness: 0.62, metalness: 0.15 }),
    concrete: () => S({ color: '#dfe2e8', roughness: 0.95 }),
    glass: () => P({ color: '#0a0d18', roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    window: () => P({ color: '#a7b0c6', roughness: 0.16, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    graphite: () => S({ color: '#262a33', roughness: 0.55, metalness: 0.3 }),
    slot: () => S({ color: '#0d0f14', roughness: 0.9 }),
    shutter: () => S({ color: '#b3bbcc', roughness: 0.7, metalness: 0.15 }),
    seam: () => S({ color: '#b9bfcb', roughness: 0.8 }),
    alu: () => S({ color: '#c8cdd5', roughness: 0.28, metalness: 0.9 }),
    galv: () => S({ color: '#b3b9c3', roughness: 0.45, metalness: 0.6 }),
    battery: () => P({ color: '#2a2e38', roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    lid: () => S({ color: '#3a3f4b', roughness: 0.6 }),
    red: () => S({ color: '#c42330', roughness: 0.35, metalness: 0.2 }),
    black: () => S({ color: '#121318', roughness: 0.5 }),
    copper: () => S({ color: '#b87a4d', roughness: 0.3, metalness: 1 }),
    cell: () => P({ color: '#ffffff', roughness: 0.25, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    ceramic: () => P({ color: '#e7e2d8', roughness: 0.3, clearcoat: 0.8 }),
  };
  const m = defs[name]();
  MATS.set(name, m);
  return m;
}

/* ---------- merge static parts into one mesh per material ---------- */
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const drop = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep || o.material.transparent) return;
    const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g0.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g0.deleteAttribute(name);
    if (!g0.attributes.uv) g0.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g0.attributes.position.count * 2), 2));
    g0.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g0);
    drop.push(o);
  });
  drop.forEach((o) => o.parent.remove(o));
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/* ---------- canvas artwork ---------- */
export function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.ctx = ctx;
  return t;
}
/** a texture that can be repainted: returns { tex, set(state) } */
export function liveTexture(w, h, painter, state) {
  const tex = paint(w, h, (ctx) => painter(ctx, w, h, state));
  return {
    tex,
    state,
    set(next) {
      this.state = { ...this.state, ...next };
      const ctx = tex.userData.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      painter(ctx, w, h, this.state);
      tex.needsUpdate = true;
    },
  };
}
export function font(ctx, weight, px, stretch = 'normal') {
  ctx.font = `${weight} ${Math.round(px)}px ${FONT}`;
  if ('fontStretch' in ctx) ctx.fontStretch = stretch;
}
export function track(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}
export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}
function fit(ctx, text, maxW, weight, px, stretch) {
  let s = px;
  font(ctx, weight, s, stretch);
  while (ctx.measureText(text).width > maxW && s > 6) font(ctx, weight, --s, stretch);
}

/** the Krystal mark with the KRYSTAL TECHNOLOGIES name beside it */
const WORDMARKS = new Map();
export function wordmark(ink = '#0f1533') {
  if (WORDMARKS.has(ink)) return WORDMARKS.get(ink);
  const t = paint(1024, 256, (ctx, w, h) => {
    let x = 0;
    if (mark) {
      const mh = h * 0.94;
      ctx.drawImage(mark, 0, (h - mh) / 2, mh * MARK_ASPECT, mh);
      x = mh * MARK_ASPECT + h * 0.12;
    }
    ctx.fillStyle = ink;
    ctx.textBaseline = 'alphabetic';
    track(ctx, h * 0.03);
    fit(ctx, 'KRYSTAL', w - x - 6, 800, h * 0.5, 'expanded');
    ctx.fillText('KRYSTAL', x, h * 0.6);
    track(ctx, h * 0.06);
    fit(ctx, 'TECHNOLOGIES', w - x - 6, 600, h * 0.16, 'expanded');
    ctx.globalAlpha = 0.7;
    ctx.fillText('TECHNOLOGIES', x + h * 0.01, h * 0.88);
    ctx.globalAlpha = 1;
    track(ctx, 0);
  });
  WORDMARKS.set(ink, t);
  return t;
}

/** rows of slotted vents on transparent */
export function vents({ cols = 1, rows = 14, w = 512, h = 512, slot = 0.4, gap = 0.08, color = 'rgba(13,15,20,.9)' } = {}) {
  return paint(w, h, (ctx) => {
    ctx.fillStyle = color;
    const cw = w / cols, rh = h / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const x = c * cw + cw * gap, y = r * rh + (rh * (1 - slot)) / 2;
        rrect(ctx, x, y, cw * (1 - gap * 2), rh * slot, (rh * slot) / 2);
        ctx.fill();
      }
    }
  });
}

/* ---------- screens ---------- */
function screenBase(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0c1126');
  g.addColorStop(1, SCREEN.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function tagWidth(ctx, text) {
  font(ctx, 700, 22, 'expanded');
  track(ctx, 2);
  const tw = ctx.measureText(text).width + 40;
  track(ctx, 0);
  return tw;
}
function tag(ctx, x, y, text, color = SCREEN.blue) {
  const tw = tagWidth(ctx, text);
  font(ctx, 700, 22, 'expanded');
  track(ctx, 2);
  ctx.fillStyle = color;
  rrect(ctx, x, y, tw, 38, 6);
  ctx.fill();
  ctx.fillStyle = SCREEN.bg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 20, y + 20);
  track(ctx, 0);
  return tw;
}
function big(ctx, value, unit, x, y, px, unitPx) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = SCREEN.ink;
  font(ctx, 700, px);
  ctx.fillText(value, x, y);
  const vw = ctx.measureText(value).width;
  font(ctx, 600, unitPx);
  ctx.fillStyle = SCREEN.blue;
  ctx.fillText(unit, x + vw + unitPx * 0.3, y - px * 0.03);
}
function bars(ctx, x, y, n, on, w, h, gap) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i < on ? SCREEN.blue : SCREEN.faint;
    ctx.fillRect(x + i * (w + gap), y, w, h);
  }
}

/** tower UPS display. state: { mode: 'online'|'battery', kva, load, batt, note } */
export function towerScreen(state) {
  return liveTexture(640, 400, (ctx, w, h, s) => {
    screenBase(ctx, w, h);
    const batt = s.mode === 'battery';
    tag(ctx, 34, 30, batt ? 'ON BATTERY' : 'ONLINE', batt ? SCREEN.alert : SCREEN.blue);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    font(ctx, 600, 26, 'expanded');
    ctx.fillStyle = SCREEN.dim;
    ctx.fillText(s.kva, w - 34, 50);
    const n = s.note || { value: '230', unit: 'V', label: 'Output' };
    big(ctx, n.value, n.unit, 30, 236, 140, 44);
    font(ctx, 500, 26);
    ctx.fillStyle = SCREEN.dim;
    ctx.textAlign = 'left';
    ctx.fillText(n.label, 36, 290);
    if (!s.note) {
      ctx.textAlign = 'right';
      ctx.fillText('50.0 Hz', w - 34, 290);
    }
    ctx.textAlign = 'left';
    bars(ctx, 36, 322, 16, Math.round((s.batt / 100) * 16), 28, 14, 8);
    font(ctx, 500, 22);
    ctx.fillStyle = SCREEN.dim;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Load ${s.load}%`, 36, 378);
    ctx.textAlign = 'right';
    ctx.fillText(batt ? `Battery ${s.batt}%, discharging` : `Battery ${s.batt}%`, w - 34, 378);
    ctx.textAlign = 'left';
  }, state);
}

/** three-phase cabinet UPS touchscreen. state: { mode, kva, load, batt, note } */
export function cabinetScreen(state) {
  return liveTexture(768, 480, (ctx, w, h, s) => {
    screenBase(ctx, w, h);
    const batt = s.mode === 'battery';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    font(ctx, 600, 28, 'expanded');
    ctx.fillStyle = SCREEN.ink;
    ctx.fillText(`Online UPS  ${s.kva}`, 36, 50);
    const label = batt ? 'ON BATTERY' : 'ONLINE';
    tag(ctx, w - 36 - tagWidth(ctx, label), 31, label, batt ? SCREEN.alert : SCREEN.blue);
    ctx.fillStyle = SCREEN.faint;
    ctx.fillRect(36, 92, w - 72, 2);
    const cols = [['415', 'V', 'Output'], [String(s.load), '%', 'Load'], [String(s.batt), '%', 'Battery']];
    cols.forEach(([n, u, l], i) => {
      const x = 36 + i * ((w - 72) / 3);
      big(ctx, n, u, x, 246, 104, 36);
      font(ctx, 500, 26);
      ctx.fillStyle = SCREEN.dim;
      ctx.fillText(l, x + 4, 292);
    });
    ctx.fillStyle = batt ? 'rgba(242,244,255,.14)' : 'rgba(122,134,255,.16)';
    rrect(ctx, 36, 352, w - 72, 86, 10);
    ctx.fill();
    ctx.fillStyle = batt ? SCREEN.alert : SCREEN.blue;
    ctx.fillRect(36, 352, 8, 86);
    font(ctx, 600, 27);
    ctx.fillStyle = SCREEN.ink;
    ctx.textBaseline = 'middle';
    ctx.fillText(s.note || (batt ? 'Mains lost. Load carried, 0 ms transfer.' : 'Double conversion. Transfer time 0 ms.'), 68, 396);
  }, state);
}

/** servo stabilizer: one reading per phase. state: { on } */
export function phaseScreen(state) {
  return liveTexture(960, 400, (ctx, w, h, s) => {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    if (!s.on) {
      font(ctx, 500, 26);
      ctx.fillStyle = 'rgba(238,241,255,.18)';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('No input', 40, h / 2);
      return;
    }
    screenBase(ctx, w, h);
    const ph = [['R', '230.1'], ['Y', '229.8'], ['B', '230.4']];
    ph.forEach(([p, v], i) => {
      const x = 40 + i * ((w - 80) / 3);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      font(ctx, 700, 34, 'expanded');
      ctx.fillStyle = SCREEN.blue;
      ctx.fillText(p, x, 84);
      font(ctx, 700, 92);
      ctx.fillStyle = SCREEN.ink;
      ctx.fillText(v, x, 220);
      font(ctx, 500, 26);
      ctx.fillStyle = SCREEN.dim;
      ctx.fillText('volts out', x + 4, 276);
      if (i) {
        ctx.fillStyle = SCREEN.faint;
        ctx.fillRect(x - 24, 50, 2, 240);
      }
    });
    ctx.fillStyle = SCREEN.faint;
    ctx.fillRect(40, 318, w - 80, 2);
    font(ctx, 600, 28);
    ctx.fillStyle = SCREEN.ink;
    ctx.textBaseline = 'middle';
    ctx.fillText('Holding 230 V, ±1%', 40, 360);
    ctx.textAlign = 'right';
    ctx.fillStyle = SCREEN.dim;
    ctx.fillText('Servo, 3-phase', w - 40, 360);
    ctx.textAlign = 'left';
  }, state);
}

/** motor control centre HMI */
export function hmiScreen() {
  return paint(800, 540, (ctx, w) => {
    screenBase(ctx, w, 540);
    ctx.textBaseline = 'middle';
    font(ctx, 600, 28, 'expanded');
    ctx.fillStyle = SCREEN.ink;
    ctx.fillText('Motor control centre', 34, 46);
    ctx.textAlign = 'right';
    font(ctx, 500, 24);
    ctx.fillStyle = SCREEN.dim;
    ctx.fillText('PF 0.99', w - 34, 46);
    ctx.textAlign = 'left';
    const tiles = [['Pump 1', 'Running', '37 kW'], ['Pump 2', 'Running', '37 kW'], ['Fan 1', 'Running', '15 kW'],
      ['Fan 2', 'Standby', '15 kW'], ['Conveyor', 'Running', '11 kW'], ['Compressor', 'Running', '45 kW']];
    const tw = (w - 34 * 2 - 24 * 2) / 3, th = 190;
    tiles.forEach(([n, s, k], i) => {
      const x = 34 + (i % 3) * (tw + 24), y = 92 + Math.floor(i / 3) * (th + 24);
      ctx.fillStyle = '#10162e';
      rrect(ctx, x, y, tw, th, 10);
      ctx.fill();
      const on = s === 'Running';
      ctx.fillStyle = on ? SCREEN.blue : 'rgba(238,241,255,.2)';
      ctx.fillRect(x, y, 8, th);
      font(ctx, 600, 30);
      ctx.fillStyle = SCREEN.ink;
      ctx.fillText(n, x + 28, y + 44);
      font(ctx, 500, 24);
      ctx.fillStyle = on ? SCREEN.blue : SCREEN.dim;
      ctx.fillText(s, x + 28, y + 90);
      font(ctx, 700, 44);
      ctx.fillStyle = SCREEN.ink;
      ctx.fillText(k, x + 28, y + 148);
    });
  });
}

/** a small digital panel meter */
const METERS = new Map();
export function meter(value, unit) {
  const key = value + unit;
  if (METERS.has(key)) return METERS.get(key);
  const t = paint(320, 176, (ctx, w) => {
    ctx.fillStyle = SCREEN.bg;
    ctx.fillRect(0, 0, w, 176);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'right';
    font(ctx, 700, 92);
    ctx.fillStyle = SCREEN.ink;
    ctx.fillText(value, w - 24, 118);
    font(ctx, 600, 26, 'expanded');
    ctx.fillStyle = SCREEN.blue;
    ctx.fillText(unit, w - 26, 158);
  });
  METERS.set(key, t);
  return t;
}

/** hybrid inverter display */
export function inverterScreen() {
  return paint(640, 400, (ctx, w) => {
    screenBase(ctx, w, 400);
    ctx.textBaseline = 'middle';
    font(ctx, 600, 26, 'expanded');
    ctx.fillStyle = SCREEN.ink;
    ctx.fillText('Hybrid inverter', 34, 52);
    tag(ctx, w - 34 - tagWidth(ctx, 'SOLAR'), 33, 'SOLAR');
    big(ctx, '3.2', 'kW', 30, 236, 136, 46);
    font(ctx, 500, 26);
    ctx.fillStyle = SCREEN.dim;
    ctx.fillText('From the panels now', 36, 286);
    bars(ctx, 36, 318, 10, 9, 48, 16, 10);
    font(ctx, 500, 24);
    ctx.fillStyle = SCREEN.dim;
    ctx.fillText('Battery 86%', 36, 376);
    ctx.textAlign = 'right';
    ctx.fillText('Grid import 0 W', w - 34, 376);
    ctx.textAlign = 'left';
  });
}

/** SMF battery front label */
export function batteryLabel() {
  return paint(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f4f6fb';
    rrect(ctx, 0, 0, w, h, 14);
    ctx.fill();
    let x = 30;
    if (mark) {
      ctx.drawImage(mark, 26, 26, 96 * MARK_ASPECT, 96);
      x = 26 + 96 * MARK_ASPECT + 14;
    }
    ctx.fillStyle = '#0f1533';
    ctx.textBaseline = 'alphabetic';
    track(ctx, 2);
    fit(ctx, 'KRYSTAL', w - x - 22, 800, 56, 'expanded');
    ctx.fillText('KRYSTAL', x, 92);
    track(ctx, 0);
    font(ctx, 700, 56);
    ctx.fillText('12 V  42 Ah', 30, 212);
    font(ctx, 600, 24, 'expanded');
    ctx.fillStyle = '#2b35f0';
    ctx.fillText('SMF  VRLA', 32, 262);
    ctx.fillRect(0, h - 22, w, 22);
  });
}

/** Indian electrical danger plate */
let DANGER = null;
export function dangerPlate() {
  if (DANGER) return DANGER;
  DANGER = paint(320, 220, (ctx, w, h) => {
    ctx.fillStyle = '#f6f5ef';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c8231f';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#c8231f';
    ctx.beginPath();
    ctx.moveTo(74, 30); ctx.lineTo(40, 118); ctx.lineTo(70, 118); ctx.lineTo(52, 190);
    ctx.lineTo(110, 92); ctx.lineTo(78, 92); ctx.lineTo(102, 30);
    ctx.closePath();
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 40px "Nirmala UI", "Noto Sans Devanagari", Mangal, sans-serif';
    ctx.fillText('खतरा', 130, 76);
    font(ctx, 800, 36, 'expanded');
    ctx.fillText('DANGER', 128, 128);
    font(ctx, 800, 42);
    ctx.fillText('415 V', 128, 182);
  });
  return DANGER;
}

/** monocrystalline cells, 6 x 10 */
let CELLS = null;
export function cells() {
  if (CELLS) return CELLS;
  CELLS = paint(600, 1000, (ctx, w, h) => {
    ctx.fillStyle = '#dfe3ea';
    ctx.fillRect(0, 0, w, h);
    const cols = 6, rows = 10, cw = w / cols, ch = h / rows, g = 4;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = i * cw + g, y = j * ch + g, ww = cw - g * 2, hh = ch - g * 2;
        const gr = ctx.createLinearGradient(x, y, x + ww, y + hh);
        gr.addColorStop(0, '#1c2b60');
        gr.addColorStop(1, '#0d1638');
        ctx.fillStyle = gr;
        ctx.fillRect(x, y, ww, hh);
        ctx.strokeStyle = 'rgba(205,215,235,.5)';
        ctx.lineWidth = 1.5;
        for (let b = 1; b <= 3; b++) {
          const bx2 = x + (ww * b) / 4;
          ctx.beginPath();
          ctx.moveTo(bx2, y);
          ctx.lineTo(bx2, y + hh);
          ctx.stroke();
        }
      }
    }
  });
  return CELLS;
}

/* ---------- soft rectangular contact shadow (fades with the fog) ---------- */
const SHADOW_VERT = /* glsl */ `
  varying vec2 vUv;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const SHADOW_FRAG = /* glsl */ `
  uniform vec2 uSize;
  uniform vec2 uHalf;
  uniform float uSoft;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 q = abs(p) - uHalf;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float a = 1.0 - smoothstep(-uSoft * 0.4, uSoft, d);
    a = a * a * uOpacity;
    #ifdef USE_FOG
      a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;
export function softShadow(parent, w, d, { soft = 0.35, opacity = 0.32, x = 0, z = 0, y = 0.002 } = {}) {
  const W = w + soft * 2, D = d + soft * 2;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uSize: { value: new THREE.Vector2(W, D) },
      uHalf: { value: new THREE.Vector2(w / 2, d / 2) },
      uSoft: { value: soft },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color('#1b2140') },
    }]),
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
    toneMapped: false,
  });
  const mesh = put(parent, new THREE.PlaneGeometry(W, D), m, [x, y, z], [-Math.PI / 2, 0, 0]);
  mesh.renderOrder = 3;
  mesh.userData.keep = true;
  return mesh;
}
