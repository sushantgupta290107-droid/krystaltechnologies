/* The live floor: every line that carries power, drawn as ribbons on the ground.
   One shader animates them all: dirty current from the grid, clean current after
   the stabilizer, battery current when the mains fail, and the lines that wake
   under the visitor's pointer or ripple out from a tap. */
import * as THREE from 'three';
import { MACHINES as M, SITES, HEADER_Z, GRID_Z, CENTRE, PLANT_BOX } from './layout.js';

export const KIND = { deco: 0, grid: 1, clean: 2, battery: 3, load: 4, solar: 5, pad: 6, feedPad: 7 };
const SURGES = 4;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cut each corner of a polyline with a 45-degree chamfer. */
export function chamfer(pts, r) {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const out = [[pts[0][0], pts[0][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
    const l0 = Math.hypot(bx - ax, bz - az), l1 = Math.hypot(cx - bx, cz - bz);
    const rr = Math.min(r, l0 * 0.45, l1 * 0.45);
    out.push([bx - ((bx - ax) / l0) * rr, bz - ((bz - az) / l0) * rr]);
    out.push([bx + ((cx - bx) / l1) * rr, bz + ((cz - bz) / l1) * rr]);
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

function normals(pts, i) {
  const n = pts.length, p = pts[i];
  let n0 = null, n1 = null;
  if (i > 0) {
    const dx = p[0] - pts[i - 1][0], dz = p[1] - pts[i - 1][1], l = Math.hypot(dx, dz) || 1;
    n0 = [-dz / l, dx / l];
  }
  if (i < n - 1) {
    const dx = pts[i + 1][0] - p[0], dz = pts[i + 1][1] - p[1], l = Math.hypot(dx, dz) || 1;
    n1 = [-dz / l, dx / l];
  }
  const a = n0 || n1, b = n1 || n0;
  let m = [a[0] + b[0], a[1] + b[1]];
  const ml = Math.hypot(m[0], m[1]) || 1;
  m = [m[0] / ml, m[1] / ml];
  const k = 1 / Math.max(0.35, m[0] * a[0] + m[1] * a[1]);
  return { m, k };
}

/** A parallel copy of a polyline, `d` metres to its left. */
export function offset(pts, d) {
  return pts.map((p, i) => {
    const { m, k } = normals(pts, i);
    return [p[0] + m[0] * d * k, p[1] + m[1] * d * k];
  });
}

class Ribbons {
  constructor() {
    this.pos = [];
    this.line = [];
    this.meta = [];
    this.meta2 = [];
    this.idx = [];
    this.count = 0;
    /** every polyline drawn so far, with its half-width: the background keeps clear of them */
    this.paths = [];
  }

  /** pts: [[x, z], ...] from source to sink */
  add(pts, { half = 0.04, halo = 0.3, kind = KIND.deco, seed = 0, site = -1, s0 = 0, y = 0.004 } = {}) {
    if (pts.length < 2) return;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    if (len < 1e-3) return;
    const W = half + halo;
    this.paths.push({ pts, w: half });
    // extend both ends so the glow can wrap around them
    const d0 = [(pts[1][0] - pts[0][0]) / (cum[1] || 1), (pts[1][1] - pts[0][1]) / (cum[1] || 1)];
    const n = pts.length;
    const lastL = cum[n - 1] - cum[n - 2] || 1;
    const d1 = [(pts[n - 1][0] - pts[n - 2][0]) / lastL, (pts[n - 1][1] - pts[n - 2][1]) / lastL];
    const P = [[pts[0][0] - d0[0] * W, pts[0][1] - d0[1] * W], ...pts, [pts[n - 1][0] + d1[0] * W, pts[n - 1][1] + d1[1] * W]];
    const S = [-W, ...cum, len + W];
    const base = this.count;
    for (let i = 0; i < P.length; i++) {
      const { m, k } = normals(P, i);
      for (const side of [-1, 1]) {
        this.pos.push(P[i][0] + m[0] * W * k * side, y, P[i][1] + m[1] * W * k * side);
        this.line.push(s0 + S[i], W * side);
        this.meta.push(kind, seed, s0, len);
        this.meta2.push(half, halo, site);
      }
      if (i > 0) {
        const a = base + (i - 1) * 2, b = a + 1, c = a + 2, d = a + 3;
        this.idx.push(a, b, c, b, d, c);
      }
    }
    this.count += P.length * 2;
  }

  /** a small square pad */
  pad(x, z, size, opts = {}) {
    this.add([[x - size / 2, z], [x + size / 2, z]], { ...opts, half: size / 2, halo: opts.halo ?? 0.2, kind: opts.kind ?? KIND.pad });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aLine', new THREE.Float32BufferAttribute(this.line, 2));
    g.setAttribute('aMeta', new THREE.Float32BufferAttribute(this.meta, 4));
    g.setAttribute('aMeta2', new THREE.Float32BufferAttribute(this.meta2, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const VERT = /* glsl */ `
  attribute vec2 aLine;
  attribute vec4 aMeta;
  attribute vec3 aMeta2;
  varying vec2 vLine;
  varying vec4 vMeta;
  varying vec3 vMeta2;
  varying vec2 vXZ;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vLine = aLine;
    vMeta = aMeta;
    vMeta2 = aMeta2;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec4 uProbe;          // x, z, amount, radius
  uniform vec4 uSurge[${SURGES}];  // x, z, start time, scale
  uniform float uMains;         // 1 = grid present
  uniform float uBackup;        // 1 = batteries carrying the load
  uniform float uFocus;         // site id in focus
  uniform float uFocusAmt;
  uniform float uReveal;        // radius of the drawn-in network
  uniform vec2 uCentre;
  uniform vec3 uIdle;
  uniform vec3 uIdleFeed;
  uniform vec3 uBlue;
  uniform vec3 uHot;
  varying vec2 vLine;
  varying vec4 vMeta;
  varying vec3 vMeta2;
  varying vec2 vXZ;
  #include <common>
  #include <fog_pars_fragment>

  float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }

  // a streak of light running along the line: bright head, fading tail
  float comet(float s, float speed, float spacing, float tail, float phase) {
    float g = fract((s - uTime * speed) / spacing + phase);
    float c = smoothstep(1.0 - tail, 1.0, g);
    return c * c;
  }

  void main() {
    float kind = vMeta.x, seed = vMeta.y, s0 = vMeta.z, len = vMeta.w;
    float halfW = vMeta2.x, halo = vMeta2.y, site = vMeta2.z;
    float s = vLine.x;
    float lat = abs(vLine.y);
    float sl = s - s0;
    float over = max(-sl, sl - len);

    // core, anti-aliased, never thinner than about a pixel
    float fw = max(fwidth(vLine.y), 1e-4);
    float hw = max(halfW, fw * 0.7);
    float thin = halfW / hw;
    float core = (1.0 - smoothstep(hw - fw, hw + fw, lat)) * (1.0 - smoothstep(hw - fw, hw + fw, over)) * thin;
    if (kind > 5.5) core = (1.0 - smoothstep(hw - fw, hw + fw, lat)) * (1.0 - smoothstep(-fw, fw, over));

    vec2 q = max(vec2(lat - halfW, over), 0.0);
    float hal = 1.0 - smoothstep(0.0, halo, length(q));
    hal *= hal;

    float feed = max(step(0.5, kind) * step(kind, 5.5), step(6.5, kind));
    float e = 0.0;
    if (kind < 0.5) {
      e = 0.0;
    } else if (kind < 1.5) {
      // the grid: uneven, with dips, surges and gaps
      float u = (s - uTime * 7.0) / 3.0 + seed;
      float amp = h11(floor(u) * 1.31 + seed * 7.7);
      amp = amp < 0.22 ? 0.0 : (amp > 0.84 ? 1.8 : 0.3 + amp * 0.55);
      float flick = 0.7 + 0.3 * sin(uTime * 23.0 + seed * 5.0) * sin(uTime * 7.1 + s * 0.3);
      e = uMains * (0.18 * flick + comet(s, 7.0, 3.0, 0.55, seed) * amp);
    } else if (kind < 2.5) {
      // after the stabilizer: steady
      e = uMains * (0.3 + 0.85 * comet(s, 5.0, 2.4, 0.45, seed));
    } else if (kind < 3.5) {
      // batteries: a slow trickle in while charging, a strong flow out on backup
      float charge = 0.14 + 0.45 * comet(s0 + len - s, 1.1, 1.8, 0.4, seed);
      float dis = 0.45 + 1.0 * comet(s, 6.0, 1.8, 0.5, seed);
      e = mix(charge * uMains, dis, uBackup);
    } else if (kind < 4.5) {
      // the UPS output: the same whatever the grid does
      e = 0.32 + 0.85 * comet(s, 5.0, 2.4, 0.45, seed);
      float hit = (1.0 - step(0.5, abs(site - uFocus))) + step(site, -1.5) * 0.45;
      e += uFocusAmt * hit * (0.5 + 1.0 * comet(s, 10.0, 2.2, 0.5, seed + 0.3));
    } else if (kind < 5.5) {
      e = 0.26 + 0.7 * comet(s, 2.6, 2.2, 0.45, seed);
    } else if (kind > 6.5) {
      e = 0.4;
    }

    // the visitor's pointer wakes the lines near it
    float dp = distance(vXZ, uProbe.xy);
    float pr = uProbe.z * (1.0 - smoothstep(uProbe.w * 0.15, uProbe.w, dp));
    e += pr * (0.35 + 0.75 * comet(s, 2.4 + uProbe.w * 0.25, 1.0 + uProbe.w * 0.18, 0.5, seed));

    // taps send a ripple of current through the network
    for (int i = 0; i < ${SURGES}; i++) {
      vec4 sg = uSurge[i];
      float age = uTime - sg.z;
      if (age < 0.0 || age > 4.5) continue;
      float r = age * sg.w * 1.9;
      float d = distance(vXZ, sg.xy);
      float w = 0.1 * sg.w + 0.4;
      float front = exp(-pow((d - r) / w, 2.0));
      float wake = step(d, r) * exp(-(r - d) / (sg.w * 0.6)) * 0.45;
      e += (front * 1.6 + wake) * (1.0 - smoothstep(2.4, 4.5, age));
    }

    float E = clamp(e, 0.0, 1.0);
    vec3 idle = mix(uIdle, uIdleFeed, feed);
    vec3 live = uBlue;
    vec3 col = mix(idle, live, E);
    col = mix(col, uHot, clamp(e - 1.0, 0.0, 1.0) * 0.65);
    float idleA = mix(0.62, 0.9, feed);
    if (kind > 5.5 && kind < 6.5) idleA = 0.7;
    float a = core * mix(idleA, 1.0, E);
    float ha = (1.0 - core) * hal * min(e, 1.8) * 0.2;
    float A = a + ha * (1.0 - a);
    vec3 C = (col * a + live * ha * (1.0 - a)) / max(A, 1e-4);

    // drawn in from the plant at the start; distant lines fade out
    float rd = distance(vXZ, uCentre);
    A *= 1.0 - smoothstep(uReveal - 6.0, uReveal, rd);
    A *= 1.0 - smoothstep(95.0, 140.0, rd) * (1.0 - feed);
    #ifdef USE_FOG
      A *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    if (A < 0.004) discard;
    gl_FragColor = vec4(C, A);
    #include <colorspace_fragment>
  }
`;

/* ---------- the network ---------- */
function plantFeeders(R) {
  const T = M.transformer, S = M.stabilizer, U = M.ups, B = M.battery, L = M.panels, I = M.inverter, A = M.solar;
  const lanes3 = [-0.3, 0, 0.3];

  // the grid: three phases from the far west into the transformer, then on to the stabilizer
  const gridIn = chamfer([[-170, GRID_Z + 6], [-52, GRID_Z + 6], [-46, GRID_Z], [T.x - 0.85, GRID_Z]], 2);
  lanes3.forEach((o, i) => R.add(offset(gridIn, o), { half: 0.07, halo: 0.55, kind: KIND.grid, seed: i * 0.37 }));
  const gridLen = 150;
  const tToS = chamfer([[T.x + 0.85, T.z], [T.x + 3.2, T.z], [T.x + 3.2, S.z], [S.x - 0.46, S.z]], 0.5);
  lanes3.forEach((o, i) => R.add(offset(tToS, o * 0.7), { half: 0.06, halo: 0.45, kind: KIND.grid, seed: i * 0.37, s0: gridLen }));

  // stabilizer to UPS: clean
  const sToU = [[S.x + 0.46, S.z], [U.x - 0.3, U.z]];
  lanes3.forEach((o, i) => R.add(offset(sToU, o * 0.6), { half: 0.06, halo: 0.45, kind: KIND.clean, seed: i * 0.29 }));

  // batteries to UPS
  const bToU = chamfer([[B.x - 1.12, B.z], [U.x + 0.1, B.z], [U.x + 0.1, U.z - 0.43]], 0.25);
  [-0.12, 0.12].forEach((o, i) => R.add(offset(bToU, o), { half: 0.05, halo: 0.42, kind: KIND.battery, seed: i * 0.5 }));

  // UPS output runs forward, along the front of the plant, and into the panels
  const out = chamfer([[U.x, U.z + 0.43], [U.x, 1.9], [L.x, 1.9], [L.x, L.z + 0.3]], 0.7);
  lanes3.forEach((o, i) => R.add(offset(out, o * 0.75), { half: 0.065, halo: 0.5, kind: KIND.load, seed: i * 0.31, site: -2 }));
  const outLen = 1.9 - (U.z + 0.43) + (L.x - U.x) + (1.9 - L.z - 0.3);

  // solar: array to inverter to panels
  const aToI = chamfer([[A.x, A.z + 2.0], [A.x, I.z], [I.x + 0.3, I.z]], 0.5);
  [-0.12, 0.12].forEach((o, i) => R.add(offset(aToI, o), { half: 0.05, halo: 0.4, kind: KIND.solar, seed: i * 0.4 }));
  const iToL = chamfer([[I.x - 0.3, I.z], [L.x + 1.6, I.z], [L.x + 1.6, L.z], [L.x + 1.2, L.z]], 0.3);
  [-0.12, 0.12].forEach((o, i) => R.add(offset(iToL, o), { half: 0.05, halo: 0.4, kind: KIND.solar, seed: i * 0.4, s0: 8 }));

  // distribution: a trunk behind the panels, a header east and west, a drop to each site
  const trunk = [[L.x, L.z - 0.3], [L.x, HEADER_Z]];
  const trunkLen = Math.abs(HEADER_Z - (L.z - 0.3));
  R.add(trunk, { half: 0.1, halo: 0.7, kind: KIND.load, seed: 0.1, site: -2, s0: outLen });
  const west = SITES.filter((s) => s.drop < L.x).map((s) => s.drop);
  const east = SITES.filter((s) => s.drop >= L.x).map((s) => s.drop);
  const hs0 = outLen + trunkLen;
  R.add([[L.x, HEADER_Z], [Math.min(...west), HEADER_Z]], { half: 0.1, halo: 0.7, kind: KIND.load, seed: 0.2, site: -2, s0: hs0 });
  R.add([[L.x, HEADER_Z], [Math.max(...east), HEADER_Z]], { half: 0.1, halo: 0.7, kind: KIND.load, seed: 0.3, site: -2, s0: hs0 });
  R.pad(L.x, HEADER_Z, 0.5, { kind: KIND.feedPad });
  for (const s of SITES) {
    const face = s.z + (s.z < HEADER_Z ? s.d / 2 : -s.d / 2);
    const start = hs0 + Math.abs(s.drop - L.x);
    R.add([[s.drop, HEADER_Z], [s.drop, face]], { half: 0.1, halo: 0.7, kind: KIND.load, seed: 0.15 * s.id, site: s.id, s0: start });
    R.pad(s.drop, HEADER_Z, 0.42, { kind: KIND.feedPad });
    R.pad(s.drop, face, 0.5, { kind: KIND.feedPad });
  }
}

/** Quiet background traces, circuit-board fashion: bundles that run outward from the plant,
    jog at 45 degrees, end in staggered pads, and never cross each other, a feeder or a building. */
function backgroundBuses(R, count, rand) {
  const C = 1;
  const X0 = -130, X1 = 120, Z0 = -112, Z1 = 80;
  const NX = Math.ceil((X1 - X0) / C), NZ = Math.ceil((Z1 - Z0) / C);
  const taken = new Uint8Array(NX * NZ);
  const each = (x, z, r, fn) => {
    const i0 = Math.floor((x - r - X0) / C), i1 = Math.floor((x + r - X0) / C);
    const k0 = Math.floor((z - r - Z0) / C), k1 = Math.floor((z + r - Z0) / C);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) if (fn(i, k) === false) return false;
    return true;
  };
  const isFree = (x, z, r) => each(x, z, r, (i, k) => i >= 0 && k >= 0 && i < NX && k < NZ && !taken[k * NX + i]);
  const mark = (x, z, r) => each(x, z, r, (i, k) => {
    if (i >= 0 && k >= 0 && i < NX && k < NZ) taken[k * NX + i] = 1;
  });
  const along = (pts, fn) => {
    for (let j = 1; j < pts.length; j++) {
      const [ax, az] = pts[j - 1], [bx, bz] = pts[j];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (C * 0.5)));
      for (let k = j === 1 ? 0 : 1; k <= n; k++) if (fn(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) === false) return false;
    }
    return true;
  };
  const rect = (x0, z0, x1, z1) => {
    for (let z = z0; z <= z1; z += C * 0.5) for (let x = x0; x <= x1; x += C * 0.5) mark(x, z, 0);
  };

  // what is already on the floor: the feeders, the plant and the buildings
  for (const p of R.paths) along(p.pts, (x, z) => mark(x, z, p.w + 1.2));
  rect(PLANT_BOX.x0, PLANT_BOX.z0, PLANT_BOX.x1, PLANT_BOX.z1);
  for (const s of SITES) rect(s.x - s.w / 2 - 3, s.z - s.d / 2 - 3, s.x + s.w / 2 + 3, s.z + s.d / 2 + 3);

  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, z]) => {
    const l = Math.hypot(x, z);
    return [x / l, z / l];
  });
  const dist8 = (a, b) => Math.min((a - b + 8) % 8, (b - a + 8) % 8);
  const gap = 0.34, half = 0.035;
  let placed = 0;
  for (let attempt = 0; attempt < count * 40 && placed < count; attempt++) {
    // anywhere on the board, a little more often near the plant
    const ang = rand() * Math.PI * 2, rad = 6 + Math.pow(rand(), 0.85) * 112;
    const x = CENTRE.x + Math.cos(ang) * rad * 1.08, z = CENTRE.z + Math.sin(ang) * rad * 0.82;
    const lanes = [1, 2, 2, 3, 3, 4, 4, 5, 6][Math.floor(rand() * 9)];
    const rb = ((lanes - 1) / 2) * gap + half + 0.4;
    if (!isFree(x, z, rb + 0.6)) continue;

    // run outward, along an axis, with 45-degree jogs and the odd quarter turn
    const ox = x - CENTRE.x, oz = z - CENTRE.z;
    const dir0 = Math.abs(ox) * (0.6 + rand() * 0.8) > Math.abs(oz) ? (ox > 0 ? 0 : 4) : (oz > 0 ? 2 : 6);
    let main = dir0, d = dir0, sgn = rand() < 0.5 ? 1 : -1, turning = false;
    const pts = [[x, z]];
    let total = 0;
    const want = 9 + rand() * 40;
    while (total < want) {
      const run = d === main ? 3 + rand() * 13 : 1.1 + rand() * 3.4;
      const v = DIRS[d], p = pts[pts.length - 1];
      const q = [p[0] + v[0] * run, p[1] + v[1] * run];
      if (!along([p, q], (xx, zz) => isFree(xx, zz, rb))) break;
      pts.push(q);
      total += run;
      if (d === main) {
        const r = rand();
        if (r < 0.5) d = (main + 8 + sgn) % 8;
        else if (r < 0.66 && dist8((main + 8 + 2 * sgn) % 8, dir0) <= 2) {
          d = (main + 8 + sgn) % 8;
          turning = true;
        }
      } else {
        if (turning) main = (main + 8 + 2 * sgn) % 8;
        turning = false;
        d = main;
        if (rand() < 0.5) sgn = -sgn;
      }
    }
    // a bus that ends on a diagonal, or is too short, is not worth drawing
    while (pts.length > 2 && (() => {
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      return Math.abs(a[0] - b[0]) > 1e-3 && Math.abs(a[1] - b[1]) > 1e-3;
    })()) {
      const b = pts.pop();
      total -= Math.hypot(b[0] - pts[pts.length - 1][0], b[1] - pts[pts.length - 1][1]);
    }
    if (total < 7 || pts.length < 2) continue;

    // the pads at the far end are staggered, so check that room too
    const n = pts.length, e0 = pts[n - 2], e1 = pts[n - 1];
    const el = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1;
    const ed = [(e1[0] - e0[0]) / el, (e1[1] - e0[1]) / el];
    const reach = lanes * 0.26 + 0.4;
    if (!along([e1, [e1[0] + ed[0] * reach, e1[1] + ed[1] * reach]], (xx, zz) => isFree(xx, zz, rb))) continue;

    along(pts, (xx, zz) => mark(xx, zz, rb + 0.3));
    along([e1, [e1[0] + ed[0] * reach, e1[1] + ed[1] * reach]], (xx, zz) => mark(xx, zz, rb + 0.3));
    placed++;
    const seed = rand();
    const stagger = rand() < 0.5 ? 1 : -1;
    for (let l = 0; l < lanes; l++) {
      const lane = offset(pts, (l - (lanes - 1) / 2) * gap);
      const step = (stagger > 0 ? l : lanes - 1 - l) * 0.26;
      const end = lane[lane.length - 1];
      lane[lane.length - 1] = [end[0] + ed[0] * step, end[1] + ed[1] * step];
      R.add(lane, { half, halo: 0.45, kind: KIND.deco, seed: seed + l * 0.13 });
      const a = lane[0], b = lane[lane.length - 1];
      R.pad(a[0], a[1], 0.15, { kind: KIND.pad, halo: 0.25 });
      R.pad(b[0], b[1], 0.22, { kind: KIND.pad, halo: 0.3 });
    }
  }
}

export function createFloor({ density = 1, paper = '#f2f4f9' } = {}) {
  const group = new THREE.Group();

  // the paper itself: unlit, so it matches the page exactly
  const floorMat = new THREE.MeshBasicMaterial({ color: paper, toneMapped: false, fog: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  group.add(floor);

  // shadows from the machines land on this
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShadowMaterial({ color: '#1b2140', opacity: 0.16, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(-3, 0.001, -1);
  shade.receiveShadow = true;
  shade.renderOrder = 2;
  group.add(shade);

  const R = new Ribbons();
  plantFeeders(R);
  backgroundBuses(R, Math.round(150 * density), rng(20061));

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 },
    uProbe: { value: new THREE.Vector4(0, 0, 0, 6) },
    uSurge: { value: Array.from({ length: SURGES }, () => new THREE.Vector4(0, 0, -100, 10)) },
    uMains: { value: 1 },
    uBackup: { value: 0 },
    uFocus: { value: -5 },
    uFocusAmt: { value: 0 },
    uReveal: { value: 0 },
    uCentre: { value: new THREE.Vector2(CENTRE.x, CENTRE.z) },
    uIdle: { value: new THREE.Color('#cbd1df') },
    uIdleFeed: { value: new THREE.Color('#99a2bd') },
    uBlue: { value: new THREE.Color('#2b35f0') },
    uHot: { value: new THREE.Color('#9aa5ff') },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lines = new THREE.Mesh(R.geometry(), mat);
  lines.renderOrder = 1;
  lines.frustumCulled = false;
  group.add(lines);

  let surgeIdx = 0;
  return {
    group,
    uniforms: mat.uniforms,
    shade,
    surge(x, z, scale, time) {
      mat.uniforms.uSurge.value[surgeIdx].set(x, z, time, scale);
      surgeIdx = (surgeIdx + 1) % SURGES;
    },
  };
}
