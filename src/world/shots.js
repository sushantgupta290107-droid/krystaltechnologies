/* Camera shots, one per section. Each shot names a subject and how to look at it:
   the angle (yaw around it, elevation above it), the lens, and where on screen the
   subject sits, separately for wide and tall screens. The camera distance follows
   from the subject's size, so every shot frames the same on any screen. */
import * as THREE from 'three';

const D = Math.PI / 180;
const NONE = {};
// on a stacked page the subject fills this much of the visible gap's height, and never less than MIN of the screen
const FIT = 0.94;
const MIN = 0.15;

// target: subject centre; r: subject radius (m), mr: the same on tall screens;
// desk/mob: [screen x, screen y, fill]; stage: how much of a tall screen's height the subject may take.
// m: what changes on a phone: the same view a little closer, so badges and screens are bigger.
export const SHOTS = {
  // low and long at the UPS station, the clean line running in from the stabilizer behind
  hero: {
    target: [-9.6, 0.95, 0.25], r: 1.55, yaw: 40, elev: 6, fov: 24, desk: [0.44, 0.06, 0.8], mob: [0, 0.44, 0.9], stage: 0.4, fog: [3, 16], drift: 3,
    m: { target: [-9.5, 0.98, 0.3], r: 1.14 },
  },
  // straight down on the incoming supply: the plan view
  grid: {
    target: [-22.4, 0, -0.6], r: 7.2, mr: 4.6, yaw: 0, elev: 89.2, fov: 32, desk: [0.3, 0, 1], mob: [0, 0.42, 1], stage: 0.4, fog: [40, 160], drift: 0,
    m: { r: 4.3 },
  },
  // a flat elevation of the stabilizer from far away on a long lens
  stabilizer: {
    target: [-18, 0.8, -0.2], r: 0.96, yaw: -10, elev: 2, fov: 10, desk: [0.4, 0, 0.84], mob: [0, 0.42, 0.82], fog: [3, 20], drift: 1.2,
    m: { target: [-18, 0.82, -0.2], r: 0.8 },
  },
  // close, three-quarter, at eye height: the UPS screen
  ups: {
    target: [-9.6, 1.05, 0.25], r: 1.3, yaw: -32, elev: 11, fov: 28, desk: [0.4, 0, 0.88], mob: [0, 0.42, 0.84], fog: [3, 18], drift: 2,
    // higher, so the lines on the floor show what the mains switch does: in from the left, batteries behind
    m: { target: [-9.7, 0.62, 0.1], r: 1.42, yaw: -20, elev: 32 },
  },
  // high, looking down the battery tiers
  batteries: {
    target: [-2, 0.75, -0.95], r: 1.7, yaw: 34, elev: 38, fov: 30, desk: [0.42, 0.06, 0.9], mob: [0, 0.42, 0.92], fog: [3, 16], drift: 2,
    m: { r: 1.42 },
  },
  // low, under the solar array
  solar: {
    target: [16.4, 1.15, -1.5], r: 3.7, yaw: 20, elev: 4, fov: 36, desk: [0.38, 0.06, 0.94], mob: [0, 0.42, 0.92], fog: [5, 26], drift: 2,
    // the inverter in front, the array behind it, both whole
    m: { target: [15.2, 1.2, -0.9], r: 2.3, yaw: -36, elev: 7 },
  },
  // a dead-flat front elevation of the panel line-up, like a drawing
  panels: {
    target: [6, 1.05, -0.65], r: 1.45, yaw: 0, elev: 0.4, fov: 7.5, desk: [0.4, 0, 0.9], mob: [0, 0.42, 0.9], fog: [3, 18], drift: 0.5,
    m: { r: 1.24 },
  },
  // the aerial: every site the network feeds
  sites: {
    target: [-6, 3, -22], r: 44, yaw: -26, elev: 37, fov: 30, desk: [0.38, 0.02, 0.8], mob: [0, 0.4, 1], stage: 0.4, fog: [70, 340], drift: 3,
    m: { r: 40 },
  },
  // a walk down the plant: low, looking west along the line of machines from the battery end
  service: {
    target: [-4, 0.9, 0.4], dist: 15, mdist: 30, yaw: 66, elev: 9, fov: 26, desk: [0.32, 0.05], mob: [0, 0.4], fog: [8, 40], drift: 1.5,
    m: { target: [-6, 0.9, 0.2], r: 4.1, yaw: 62, elev: 10 },
  },
  // the whole plant from above and to one side
  about: {
    target: [-4, 0.8, -1], r: 21, yaw: -18, elev: 48, fov: 24, desk: [0.36, 0.08, 0.92], mob: [0, 0.4, 1], stage: 0.4, fog: [30, 170], drift: 3,
    m: { r: 18 },
  },
  // the whole board, straight down
  board: { target: [-8, 0, -15], r: 64, yaw: 8, elev: 89.2, fov: 34, desk: [0, 0, 1.02], mob: [0, 0, 1.02], fog: [80, 380], drift: 0, fixed: true },
  // closing: the UPS station again, from the other side
  contact: {
    target: [-9.5, 0.95, 0.1], r: 2.1, yaw: -26, elev: 14, fov: 22, desk: [0.44, 0.04, 0.88], mob: [0, 0.42, 0.84], fog: [3, 20], drift: 4,
    m: { r: 1.65 },
  },
};

/** Work out the camera for one shot. `tall`: the page shows the picture above the words.
    `view` (tall only): the gap above the section's sheet while it is read, { cy, frac }; the subject is
    fitted into it. It is measured once per layout, so the picture holds still as the sheet slides over. */
export function resolve(name, aspect, out = {}, tall = aspect < 1, view = null) {
  const s = SHOTS[name] || SHOTS.hero;
  const m = tall && s.m ? s.m : NONE;
  const fov = m.fov ?? s.fov;
  const [sx, sy0, fill0 = 1] = tall ? s.mob : s.desk;
  const fill = m.fill ?? fill0;
  const tanH = Math.tan((fov * D) / 2);
  const fit = tall && view && view.frac > 0 && !s.fixed;
  let k;
  if (tall) {
    // the subject has to fit the gap above the words as well as the width
    const stage = fit ? Math.max(MIN, view.frac * FIT) : (s.stage ?? 0.36);
    k = Math.min(fill * tanH * Math.min(1, aspect), stage * tanH);
  } else k = fill * tanH * Math.min(1, aspect);
  const r = m.r ?? (tall && s.mr ? s.mr : s.r);
  const dist = (tall ? (!m.r && s.mdist) : s.dist) || r / k;
  out.target = (out.target || new THREE.Vector3()).set(...(m.target || s.target));
  out.yaw = m.yaw ?? s.yaw;
  out.elev = m.elev ?? s.elev;
  out.fov = fov;
  out.dist = dist;
  out.sx = sx;
  out.sy = fit ? view.cy : sy0;
  out.fogA = s.fog[0];
  out.fogB = s.fog[1];
  out.drift = s.drift;
  return out;
}

/** Blend two resolved shots; the camera swings and lifts between close subjects so it never cuts through them.
    `aspect` (stacked layouts only): pull back far enough mid-way to keep both subjects in view, so a move
    between two close-ups flies over the plant instead of across an empty stretch of floor. */
export function blend(a, b, f, out = {}, aspect = 0) {
  const k = f * f * (3 - 2 * f);
  const arc = Math.sin(Math.PI * k);
  out.target = (out.target || new THREE.Vector3()).copy(a.target).lerp(b.target, k);
  let dy = b.yaw - a.yaw;
  if (dy > 180) dy -= 360;
  if (dy < -180) dy += 360;
  out.yaw = a.yaw + dy * k;
  const close = Math.max(a.dist, b.dist) < 30;
  let lift = close ? 0.35 : 0.1;
  if (aspect && arc > 0) {
    const gap = Math.hypot(b.target.x - a.target.x, b.target.z - a.target.z);
    const dMid = Math.sqrt(a.dist * b.dist);
    const half = dMid * Math.tan(((a.fov + b.fov) / 4) * D) * Math.min(1, aspect);
    lift = Math.max(lift, Math.min(2.6, (gap * 0.62) / Math.max(half, 1e-3) - 1));
  }
  out.elev = a.elev + (b.elev - a.elev) * k + (close ? Math.min(24, 14 + lift * 3) * arc : 0);
  out.fov = a.fov + (b.fov - a.fov) * k;
  out.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * k) * (1 + lift * arc);
  out.sx = a.sx + (b.sx - a.sx) * k;
  out.sy = a.sy + (b.sy - a.sy) * k;
  out.fogA = a.fogA + (b.fogA - a.fogA) * k;
  out.fogB = a.fogB + (b.fogB - a.fogB) * k;
  out.drift = a.drift + (b.drift - a.drift) * k;
  return out;
}

const _dir = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _f = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** Place the camera from a resolved shot. Builds the orientation directly, so straight-down views are stable. */
export function place(camera, p, aspect) {
  const yaw = p.yaw * D;
  const el = Math.min(89.6, Math.max(-20, p.elev)) * D;
  _dir.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  _f.copy(_dir).negate();
  _r.set(Math.cos(yaw), 0, -Math.sin(yaw));
  _u.crossVectors(_r, _f);
  const halfH = p.dist * Math.tan((p.fov * D) / 2);
  const halfW = halfH * aspect;
  camera.position.copy(p.target).addScaledVector(_dir, p.dist).addScaledVector(_r, -p.sx * halfW).addScaledVector(_u, -p.sy * halfH);
  // keep the lens above the floor
  if (camera.position.y < 0.12) camera.position.y = 0.12;
  _m.makeBasis(_r, _u, _dir);
  camera.quaternion.setFromRotationMatrix(_m);
  if (Math.abs(camera.fov - p.fov) > 1e-3) {
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
  }
}
