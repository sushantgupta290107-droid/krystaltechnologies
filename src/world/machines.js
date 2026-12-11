/* The Krystal machines. Porcelain bodies, dark glass, one line of Krystal blue on each.
   Every model faces south (+z) with its origin at the centre of its footprint on the floor. */
import * as THREE from 'three';
import {
  bake, barMaterial, batteryLabel, bx, cabinetScreen, cells, cy, dangerPlate, hmiScreen, inverterScreen,
  lightBar, mat, meter, phaseScreen, put, rb, screen, softShadow, sticker, towerScreen, vents, wordmark,
} from './kit.js';

function finish(g, info, extra = {}) {
  bake(g);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  return { group: g, info, box, ...extra };
}

/* ---------- servo voltage stabilizer, three-phase ---------- */
export function stabilizer() {
  const g = new THREE.Group();
  const W = 0.92, H = 1.46, D = 0.76, P = 0.07, zf = D / 2;
  const bars = barMaterial();
  put(g, bx(W - 0.08, P, D - 0.08), mat('graphite'), [0, P / 2, 0]);
  put(g, rb(W, H - P, D, 0.035), mat('porcelain'), [0, P + (H - P) / 2, 0]);
  const fy = H - 0.25;
  put(g, rb(W - 0.1, 0.34, 0.024, 0.012), mat('glass'), [0, fy, zf + 0.004]);
  const scr = phaseScreen({ on: true });
  screen(g, 0.68, 0.283, scr.tex, [0, fy, zf + 0.0175]);
  lightBar(g, W - 0.1, 0.012, 0.012, [0, fy - 0.205, zf + 0.004], bars);
  // two doors
  put(g, bx(0.004, 0.86, 0.004), mat('seam'), [0, 0.55, zf + 0.001]);
  put(g, bx(W - 0.1, 0.004, 0.004), mat('seam'), [0, 0.985, zf + 0.001]);
  for (const sx of [-1, 1]) put(g, rb(0.022, 0.16, 0.026, 0.008), mat('alu'), [sx * 0.07, 0.62, zf + 0.012]);
  sticker(g, 0.34, 0.085, wordmark(), [-0.215, 0.875, zf + 0.002]);
  sticker(g, 0.12, 0.0825, dangerPlate(), [0.215, 0.87, zf + 0.002]);
  const v = vents({ rows: 12 });
  sticker(g, 0.34, 0.3, v, [-0.215, 0.36, zf + 0.002]);
  sticker(g, 0.34, 0.3, v, [0.215, 0.36, zf + 0.002]);
  const sv = vents({ rows: 14 });
  for (const sx of [-1, 1]) sticker(g, 0.46, 0.42, sv, [sx * (W / 2 + 0.002), 0.5, 0], [0, (sx * Math.PI) / 2, 0]);
  // top: gland plate, cable glands, lifting eyes
  put(g, bx(0.38, 0.03, 0.2), mat('graphite'), [0, H + 0.015, -0.14]);
  for (const sx of [-0.11, 0, 0.11]) put(g, cy(0.028, 0.032, 0.05, 14), mat('black'), [sx, H + 0.055, -0.14]);
  for (const sx of [-1, 1]) put(g, rb(0.06, 0.05, 0.02, 0.008), mat('alu'), [sx * 0.34, H + 0.02, 0.2]);
  softShadow(g, W, D, { soft: 0.32, opacity: 0.34 });
  return finish(g, { key: 'stabilizer', label: 'Servo stabilizer, 5 to 2000 kVA' }, { bars, screens: { phase: scr } });
}

/* ---------- online UPS, three-phase cabinet ---------- */
export function upsCabinet() {
  const g = new THREE.Group();
  const W = 0.6, H = 1.95, D = 0.86, P = 0.08, zf = D / 2;
  const bars = barMaterial();
  put(g, bx(W - 0.06, P, D - 0.06), mat('graphite'), [0, P / 2, 0]);
  put(g, rb(W, H - P, D, 0.025), mat('porcelain'), [0, P + (H - P) / 2, 0]);
  const dh = H - P - 0.16;
  put(g, rb(W - 0.07, dh, 0.026, 0.012), mat('glass'), [0, P + 0.06 + dh / 2, zf + 0.004]);
  const zg = zf + 0.0175;
  const scr = cabinetScreen({ mode: 'online', kva: '60 kVA', load: 48, batt: 100 });
  screen(g, 0.42, 0.2625, scr.tex, [0.02, 1.53, zg]);
  lightBar(g, 0.01, 1.48, 0.008, [-0.235, 0.98, zg], bars);
  sticker(g, 0.34, 0.085, wordmark('#eef1ff'), [0.03, 1.25, zg + 0.001]);
  sticker(g, 0.4, 0.46, vents({ rows: 18, color: 'rgba(255,255,255,.075)' }), [0.02, 0.5, zg + 0.001]);
  put(g, rb(0.018, 0.24, 0.024, 0.007), mat('alu'), [0.225, 1.02, zg + 0.012]);
  sticker(g, 0.42, 0.62, vents({ rows: 16 }), [0, H + 0.001, -0.05], [-Math.PI / 2, 0, 0]);
  softShadow(g, W, D, { soft: 0.3, opacity: 0.34 });
  return finish(g, { key: 'ups', label: 'Online UPS, 1 to 500 kVA' }, { bars, screens: { cabinet: scr } });
}

/* ---------- online UPS, tower (1 to 10 kVA) on a display block ---------- */
export function towerUps() {
  const g = new THREE.Group();
  const bars = barMaterial();
  const PH = 0.62;
  put(g, rb(0.46, PH, 0.6, 0.02), mat('shell'), [0, PH / 2, 0]);
  const W = 0.2, H = 0.5, D = 0.48, y0 = PH, zf = D / 2;
  put(g, rb(W, H, D, 0.02), mat('porcelain'), [0, y0 + H / 2, 0]);
  put(g, rb(W - 0.024, 0.19, 0.016, 0.008), mat('glass'), [0, y0 + H - 0.125, zf + 0.002]);
  const scr = towerScreen({ mode: 'online', kva: '6 kVA', load: 48, batt: 100 });
  screen(g, 0.16, 0.1, scr.tex, [0, y0 + H - 0.105, zf + 0.0105]);
  for (const sx of [-0.045, 0, 0.045]) put(g, rb(0.026, 0.012, 0.008, 0.003), mat('graphite'), [sx, y0 + H - 0.192, zf + 0.012]);
  lightBar(g, W - 0.04, 0.006, 0.006, [0, y0 + H - 0.236, zf + 0.002], bars);
  sticker(g, 0.16, 0.04, wordmark(), [0, y0 + 0.21, zf + 0.002]);
  sticker(g, 0.15, 0.13, vents({ rows: 9 }), [0, y0 + 0.1, zf + 0.002]);
  softShadow(g, 0.46, 0.6, { soft: 0.25, opacity: 0.3 });
  return finish(g, { key: 'ups', label: 'Online UPS, 1 to 10 kVA' }, { bars, screens: { tower: scr } });
}

/* ---------- battery bank: 40 SMF batteries on a steel rack ---------- */
export function batteryRack() {
  const g = new THREE.Group();
  const cols = 10, rows = 4, n = cols * rows;
  const bw = 0.197, bh = 0.17, bd = 0.165, px = 0.214;
  const W = cols * px + 0.08, D = 0.34, H = 1.5;
  const tiers = [0.1, 0.44, 0.78, 1.12];
  const galv = mat('galv');
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) put(g, bx(0.04, H, 0.04), galv, [sx * (W / 2 - 0.02), H / 2, sz * (D / 2 - 0.02)]);
  for (const ty of tiers) put(g, bx(W, 0.024, D), galv, [0, ty - 0.012, 0]);
  put(g, bx(W, 0.024, D), galv, [0, H - 0.012, 0]);
  bake(g);

  const at = (i) => {
    const c = i % cols, r = Math.floor(i / cols);
    return [(c - (cols - 1) / 2) * px, tiers[r] + bh / 2, 0];
  };
  const m4 = new THREE.Matrix4();
  const inst = (geo, material, count, place) => {
    const im = new THREE.InstancedMesh(geo, material, count);
    for (let i = 0; i < count; i++) {
      m4.makeTranslation(...place(i));
      im.setMatrixAt(i, m4);
    }
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);
    return im;
  };
  inst(rb(bw, bh, bd, 0.008), mat('battery'), n, at);
  inst(bx(bw - 0.008, 0.014, bd - 0.008), mat('lid'), n, (i) => { const p = at(i); return [p[0], p[1] + bh / 2 + 0.007, 0]; });
  inst(bx(0.02, 0.022, 0.02), mat('red'), n, (i) => { const p = at(i); return [p[0] - 0.06, p[1] + bh / 2 + 0.025, 0.035]; });
  inst(bx(0.02, 0.022, 0.02), mat('black'), n, (i) => { const p = at(i); return [p[0] + 0.06, p[1] + bh / 2 + 0.025, 0.035]; });
  // copper links between neighbours in each tier
  inst(bx(px - 0.1, 0.006, 0.016), mat('copper'), rows * (cols - 1), (j) => {
    const p = at(Math.floor(j / (cols - 1)) * cols + (j % (cols - 1)));
    return [p[0] + px / 2, p[1] + bh / 2 + 0.037, 0.035];
  });
  const label = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.094), new THREE.MeshStandardMaterial({ map: batteryLabel(), roughness: 0.5 }), n);
  for (let i = 0; i < n; i++) {
    const p = at(i);
    label.setMatrixAt(i, m4.makeTranslation(p[0], p[1] + 0.012, bd / 2 + 0.0015));
  }
  g.add(label);
  // a status light under each label: lit when that battery is part of the sized bank
  const status = new THREE.InstancedMesh(bx(0.15, 0.014, 0.004), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
  const off = new THREE.Color('#3a3f52');
  for (let i = 0; i < n; i++) {
    const p = at(i);
    status.setMatrixAt(i, m4.makeTranslation(p[0], p[1] - 0.06, bd / 2 + 0.002));
    status.setColorAt(i, off);
  }
  g.add(status);
  softShadow(g, W, D, { soft: 0.3, opacity: 0.3 });
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  return { group: g, info: { key: 'batteries', label: 'Battery bank, 7 to 200 Ah' }, box, status, count: n };
}

/* ---------- electrical panels: MCC, APFC and PCC ---------- */
export function panelLineup() {
  const g = new THREE.Group();
  const bars = barMaterial();
  const CW = 0.8, H = 2.1, D = 0.6, zf = D / 2;
  put(g, bx(CW * 3 - 0.04, 0.1, D - 0.04), mat('graphite'), [0, 0.05, 0]);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * CW;
    put(g, rb(CW - 0.006, H - 0.1, D, 0.018), mat('porcelain'), [x, 0.1 + (H - 0.1) / 2, 0]);
    put(g, bx(CW - 0.06, 0.004, 0.004), mat('seam'), [x, 1.84, zf + 0.001]);
    sticker(g, 0.3, 0.075, wordmark(), [x, 1.97, zf + 0.002]);
    // door handle
    put(g, rb(0.022, 0.2, 0.026, 0.008), mat('alu'), [x + 0.33, 1.02, zf + 0.012]);
  }
  lightBar(g, CW * 3 - 0.06, 0.01, 0.01, [0, 1.885, zf + 0.004], bars);
  const zg = zf + 0.004;

  // MCC: an HMI and four starter compartments
  {
    const x = -CW;
    put(g, rb(0.4, 0.29, 0.02, 0.01), mat('glass'), [x, 1.56, zg]);
    screen(g, 0.36, 0.243, hmiScreen(), [x, 1.56, zg + 0.0105]);
    for (let k = 0; k < 4; k++) {
      const y = 1.25 - k * 0.29;
      put(g, bx(CW - 0.06, 0.004, 0.004), mat('seam'), [x, y + 0.14, zf + 0.001]);
      lightBar(g, 0.034, 0.034, 0.008, [x - 0.29, y + 0.04, zg], bars);
      put(g, rb(0.13, 0.024, 0.024, 0.008), mat('alu'), [x - 0.02, y, zf + 0.012]);
    }
  }
  // APFC: six meters and the capacitor step lamps
  {
    const x = 0;
    const ms = [['0.99', 'PF'], ['415', 'V'], ['248', 'A'], ['50.0', 'Hz'], ['162', 'kVAr'], ['8/8', 'STEPS']];
    ms.forEach(([v, u], k) => {
      const mx = x + (k % 2 ? 0.11 : -0.11), my = 1.62 - Math.floor(k / 2) * 0.135;
      put(g, rb(0.18, 0.105, 0.016, 0.006), mat('graphite'), [mx, my, zg]);
      screen(g, 0.155, 0.085, meter(v, u), [mx, my, zg + 0.0085]);
    });
    for (let k = 0; k < 8; k++) lightBar(g, 0.044, 0.044, 0.008, [x - 0.2625 + k * 0.075, 1.18, zg], bars);
    sticker(g, 0.6, 0.6, vents({ rows: 16 }), [x, 0.6, zf + 0.002]);
  }
  // PCC: an air circuit breaker and three meters
  {
    const x = CW;
    ['415|V', '1250|A', '50.0|Hz'].forEach((t, k) => {
      const [v, u] = t.split('|');
      const mx = x - 0.22 + k * 0.22;
      put(g, rb(0.18, 0.105, 0.016, 0.006), mat('graphite'), [mx, 1.66, zg]);
      screen(g, 0.155, 0.085, meter(v, u), [mx, 1.66, zg + 0.0085]);
    });
    put(g, rb(0.5, 0.36, 0.03, 0.01), mat('graphite'), [x, 1.28, zf + 0.01]);
    put(g, rb(0.3, 0.1, 0.012, 0.004), mat('slot'), [x, 1.34, zf + 0.026]);
    put(g, rb(0.16, 0.04, 0.03, 0.01), mat('alu'), [x, 1.19, zf + 0.04]);
    lightBar(g, 0.06, 0.02, 0.008, [x + 0.17, 1.2, zf + 0.026], bars);
    sticker(g, 0.17, 0.117, dangerPlate(), [x, 0.88, zf + 0.002]);
    sticker(g, 0.6, 0.42, vents({ rows: 12 }), [x, 0.45, zf + 0.002]);
  }
  softShadow(g, CW * 3, D, { soft: 0.35, opacity: 0.34 });
  return finish(g, { key: 'panels', label: 'Electrical panels, built to order' }, { bars });
}

/* ---------- hybrid solar inverter on a frame ---------- */
export function inverter() {
  const g = new THREE.Group();
  const bars = barMaterial();
  const galv = mat('galv');
  for (const sx of [-1, 1]) {
    put(g, bx(0.05, 1.72, 0.05), galv, [sx * 0.22, 0.86, -0.1]);
    put(g, bx(0.16, 0.012, 0.22), galv, [sx * 0.22, 0.006, -0.1]);
  }
  for (const y of [0.82, 1.48]) put(g, bx(0.52, 0.04, 0.03), galv, [0, y, -0.08]);
  put(g, rb(0.5, 0.66, 0.2, 0.03), mat('porcelain'), [0, 1.15, 0.03]);
  const zf = 0.13;
  put(g, rb(0.42, 0.26, 0.016, 0.008), mat('glass'), [0, 1.3, zf + 0.004]);
  screen(g, 0.36, 0.225, inverterScreen(), [0, 1.3, zf + 0.0125]);
  lightBar(g, 0.42, 0.008, 0.008, [0, 1.148, zf + 0.002], bars);
  sticker(g, 0.3, 0.075, wordmark(), [0, 0.985, zf + 0.002]);
  const sv = vents({ rows: 10 });
  for (const sx of [-1, 1]) sticker(g, 0.16, 0.4, sv, [sx * 0.2505, 1.15, 0.03], [0, (sx * Math.PI) / 2, 0]);
  put(g, bx(0.07, 0.83, 0.05), mat('graphite'), [0, 0.41, 0.03]);
  softShadow(g, 0.6, 0.32, { soft: 0.25, opacity: 0.25 });
  return finish(g, { key: 'solar', label: 'Hybrid solar inverter' }, { bars });
}

/* ---------- solar array: ten panels on a tilted frame ---------- */
export function solarArray() {
  const g = new THREE.Group();
  const tilt = (22 * Math.PI) / 180;
  const half = 1.98;
  const lift = 0.5 + half * Math.sin(tilt);
  const deck = new THREE.Group();
  deck.position.set(0, lift, 0);
  deck.rotation.x = tilt;
  g.add(deck);
  const cellMat = new THREE.MeshPhysicalMaterial({ map: cells(), roughness: 0.24, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 5; c++) {
      const x = (c - 2) * 1.04, z = (r - 0.5) * 1.98;
      put(deck, bx(1.0, 0.035, 1.95), mat('alu'), [x, 0, z]);
      put(deck, new THREE.PlaneGeometry(0.97, 1.92), cellMat, [x, 0.0181, z], [-Math.PI / 2, 0, 0]);
    }
  }
  for (const z of [-1.5, -0.5, 0.5, 1.5]) put(deck, bx(5.4, 0.04, 0.05), mat('galv'), [0, -0.04, z]);
  const zFront = half * Math.cos(tilt), zBack = -zFront;
  for (const x of [-2.2, 0, 2.2]) {
    const hf = 0.5 - 0.06, hb = lift + half * Math.sin(tilt) - 0.06;
    put(g, bx(0.05, hf, 0.05), mat('galv'), [x, hf / 2, zFront - 0.25]);
    put(g, bx(0.05, hb, 0.05), mat('galv'), [x, hb / 2, zBack + 0.25]);
    put(g, bx(0.24, 0.12, 0.24), mat('concrete'), [x, 0.06, zFront - 0.25]);
    put(g, bx(0.24, 0.12, 0.24), mat('concrete'), [x, 0.06, zBack + 0.25]);
  }
  softShadow(g, 5.4, 3.7, { soft: 0.6, opacity: 0.18 });
  return finish(g, { key: 'solar', label: 'Solar array, grid-tie or hybrid' });
}

/* ---------- the grid's distribution transformer (not a Krystal product, so no badge) ---------- */
export function transformer() {
  const g = new THREE.Group();
  const U = mat('utility');
  put(g, bx(2.1, 0.16, 1.8), mat('concrete'), [0, 0.08, 0]);
  put(g, rb(1.3, 1.25, 0.9, 0.03), U, [0, 0.785, 0]);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 9; k++) put(g, bx(0.26, 0.95, 0.018), U, [sx * 0.78, 0.74, -0.36 + k * 0.09]);
  }
  put(g, bx(1.36, 0.05, 0.96), U, [0, 1.435, 0]);
  for (const x of [-0.36, 0, 0.36]) {
    put(g, cy(0.045, 0.07, 0.34, 14), mat('ceramic'), [x, 1.63, -0.2]);
    put(g, cy(0.03, 0.03, 0.05, 10), mat('alu'), [x, 1.82, -0.2]);
  }
  for (const x of [-0.39, -0.13, 0.13, 0.39]) put(g, cy(0.032, 0.045, 0.18, 12), mat('ceramic'), [x, 1.55, 0.26]);
  const tank = put(g, cy(0.15, 0.15, 0.9, 20), U, [0, 1.86, -0.36], [0, 0, Math.PI / 2]);
  tank.castShadow = true;
  for (const x of [-0.3, 0.3]) put(g, bx(0.04, 0.3, 0.04), U, [x, 1.62, -0.36]);
  sticker(g, 0.24, 0.165, dangerPlate(), [0.34, 0.9, 0.4525]);
  softShadow(g, 2.1, 1.8, { soft: 0.4, opacity: 0.25 });
  return finish(g, { key: 'grid', label: 'The grid comes in here' });
}
