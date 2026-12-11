/* The Krystal world: a white floor wired with live current, the machines that clean
   and carry it, and the sites it powers. The page scroll moves the camera between
   shots; the visitor's pointer, taps and drags act on the floor and the machines. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadBrand, setLevel, BLUE } from './kit.js';
import { createFloor } from './floor.js';
import { createCampus } from './campus.js';
import { MACHINES as M, CENTRE as C } from './layout.js';
import * as MK from './machines.js';
import { resolve, blend, place, SHOTS } from './shots.js';
import { isStacked } from '../mode.js';

const TIERS = {
  high: { dpr: 2, shadow: 2048, aa: true, density: 1 },
  medium: { dpr: 1.6, shadow: 1024, aa: true, density: 0.75 },
  low: { dpr: 1.3, shadow: 0, aa: true, density: 0.5 },
};
export const PAPER = '#f2f4f9';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const OFF = new THREE.Color('#3a3f52');
const HOT = new THREE.Color('#8f9aff');

export class World {
  constructor(canvas, { quality = 'medium', reduced = false } = {}) {
    this.canvas = canvas;
    this.tier = TIERS[quality] ? quality : 'medium';
    this.cfg = TIERS[this.tier];
    this.reduced = reduced;
    // ?debug: fixed resolution for screenshots, and the shot table exposed for tuning
    this.fixedRes = new URLSearchParams(location.search).has('debug');
    if (this.fixedRes) this.SHOTS = SHOTS;
    this.shots = ['hero', 'hero'];
    this.storyTarget = 0;
    this.story = 0;
    this.time = 0;
    this.last = 0;
    this.pointer = { x: 0, y: 0, active: false, moved: false, at: -10, fine: matchMedia('(pointer: fine)').matches };
    this.look = new THREE.Vector2();
    this.drag = { yaw: 0, elev: 0, on: false, at: -10 };
    this.mains = true;
    this.focus = { id: -5, amt: 0, target: 0 };
    this.probeAmt = 0;
    this.hover = null;
    this.hoverFns = [];
    this.frameTimes = [];
    this.batteriesLit = 16;
    this.sizedOnTower = true;
    this._a = {};
    this._b = {};
    this._p = {};
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hit = new THREE.Vector3();
    this._v2 = new THREE.Vector2();
    /** on stacked pages: () => { frac }, how much world shows between the sheets this frame */
    this.viewFn = null;
    /** on stacked pages: (i) => { cy, frac }, the gap that section i's subject is framed in */
    this.fitFn = null;
    this.hidden = false;
  }

  async init() {
    await loadBrand();
    const cfg = this.cfg;
    const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: cfg.aa, powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    this.dpr = Math.min(window.devicePixelRatio || 1, cfg.dpr);
    renderer.setPixelRatio(this.dpr);
    if (cfg.shadow) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(PAPER);
    scene.fog = new THREE.Fog(PAPER, 30, 200);
    this.scene = scene;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2400);

    scene.add(new THREE.HemisphereLight('#ffffff', '#c3c9d8', 1.15));
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(-14, 30, 16);
    key.target.position.set(-3, 0, -1);
    scene.add(key, key.target);
    if (cfg.shadow) {
      key.castShadow = true;
      key.shadow.mapSize.set(cfg.shadow, cfg.shadow);
      const c = key.shadow.camera;
      c.left = -29;
      c.right = 29;
      c.top = 12;
      c.bottom = -12;
      c.near = 10;
      c.far = 70;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.03;
      key.shadow.radius = 5;
    }

    this.floor = createFloor({ density: cfg.density, paper: PAPER });
    this.floor.shade.visible = !!cfg.shadow;
    scene.add(this.floor.group);
    this.uni = this.floor.uniforms;
    if (this.reduced) this.uni.uReveal.value = 1e4;

    const at = (obj, p) => {
      obj.group.position.set(p.x, 0, p.z);
      scene.add(obj.group);
      obj.group.updateMatrixWorld(true);
      obj.box = new THREE.Box3().setFromObject(obj.group);
      obj.centre = obj.box.getCenter(new THREE.Vector3());
      return obj;
    };
    this.m = {
      transformer: at(MK.transformer(), M.transformer),
      stabilizer: at(MK.stabilizer(), M.stabilizer),
      ups: at(MK.upsCabinet(), M.ups),
      tower: at(MK.towerUps(), M.tower),
      battery: at(MK.batteryRack(), M.battery),
      panels: at(MK.panelLineup(), M.panels),
      inverter: at(MK.inverter(), M.inverter),
      solar: at(MK.solarArray(), M.solar),
    };
    this.campus = createCampus();
    scene.add(this.campus.group);

    // what the pointer can point at
    this.targets = [
      ...Object.values(this.m).map((o) => ({ box: o.box.clone().expandByScalar(0.06), info: o.info, ref: o, site: null })),
      ...this.campus.sites.map((s) => ({ box: s.box, info: { key: 'sites', label: LABELS[s.key], site: s.id }, ref: s, site: s })),
    ];

    this.setBatteries(this.batteriesLit);
    this.resize();
    this._tick = this._tick.bind(this);
    // compile everything now so the first scroll does not stall
    place(this.camera, resolve('hero', this.width / this.height, this._a, this.stacked), this.width / this.height);
    renderer.compile(scene, this.camera);
    return this;
  }

  /* ---------- driven by the page ---------- */
  setShots(names) {
    this.shots = names.length > 1 ? names : [names[0] || 'hero', names[0] || 'hero'];
  }

  setStory(t) {
    this.storyTarget = t;
  }

  snap() {
    this.story = this.reduced ? Math.round(this.storyTarget) : this.storyTarget;
  }

  /** where the world can be seen between the page's sheets (stacked layouts) */
  setView(view, fit) {
    this.viewFn = view;
    this.fitFn = fit;
  }

  /** send a surge out from the middle of the current shot */
  pulse() {
    if (this.reduced || !this._p.target) return;
    const t = this._p.target;
    this.floor.surge(t.x, t.z, clamp(this._p.dist * 0.12, 1.2, 14), this.time);
  }

  onHover(fn) {
    this.hoverFns.push(fn);
  }

  /** pointer in normalised device coordinates */
  setPointer(x, y, hover = true) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.hover = hover;
    this.pointer.active = true;
    this.pointer.moved = true;
    this.pointer.at = this.time;
  }

  leavePointer() {
    this.pointer.active = false;
    this._setHover(null);
  }

  dragBy(dx, dy) {
    this.drag.on = true;
    this.drag.yaw = clamp(this.drag.yaw - dx * 0.2, -55, 55);
    this.drag.elev = clamp(this.drag.elev + dy * 0.14, -20, 32);
  }

  endDrag() {
    this.drag.on = false;
    this.drag.at = this.time;
  }

  /** a tap or click on the background: returns what was hit */
  tap(x, y) {
    const hit = this._pick(x, y);
    if (hit) return { kind: hit.site ? 'site' : 'machine', key: hit.info.key, label: hit.info.label, site: hit.site ? hit.site.id : null };
    if (!this.reduced && this._floorAt(x, y)) {
      const d = this.camera.position.distanceTo(this._hit);
      this.floor.surge(this._hit.x, this._hit.z, clamp(d * 0.1, 0.9, 14), this.time);
      return { kind: 'floor' };
    }
    return null;
  }

  /** cut or restore the mains; the UPS carries the load either way */
  setMains(on) {
    if (this.mains === on) return;
    this.mains = on;
    this.uni.uMains.value = on ? 1 : 0;
    this.uni.uBackup.value = on ? 0 : 1;
    this.m.stabilizer.screens.phase.set({ on });
    this.m.ups.screens.cabinet.set({ mode: on ? 'online' : 'battery', batt: on ? 100 : 97 });
    this.m.tower.screens.tower.set({ mode: on ? 'online' : 'battery', batt: on ? 100 : 97 });
    this.setBatteries(this.batteriesLit);
  }

  /** show a sizing result on the UPS screens and the battery bank */
  setSizing({ kva, batteries, ah }) {
    const tower = kva <= 10;
    this.sizedOnTower = tower;
    if (tower) {
      this.m.tower.screens.tower.set({ kva: `${kva} kVA`, note: { value: String(kva), unit: 'kVA', label: `${batteries} x 12 V ${ah} Ah` } });
      this.m.ups.screens.cabinet.set({ kva: '60 kVA', note: null });
    } else {
      this.m.tower.screens.tower.set({ kva: '6 kVA', note: null });
      this.m.ups.screens.cabinet.set({ kva: `${kva} kVA`, note: `Sized for you: ${batteries} x 12 V ${ah} Ah` });
    }
    this.setBatteries(batteries);
  }

  setBatteries(n) {
    this.batteriesLit = clamp(Math.round(n), 0, this.m.battery.count);
    this._paintBatteries(1);
  }

  _paintBatteries(level) {
    const { status, count } = this.m.battery;
    const c = this._bc || (this._bc = new THREE.Color());
    for (let i = 0; i < count; i++) {
      if (i < this.batteriesLit) {
        if (level <= 1) c.copy(OFF).lerp(BLUE, level);
        else c.copy(BLUE).lerp(HOT, Math.min(1, level - 1));
      } else c.copy(OFF);
      status.setColorAt(i, c);
    }
    status.instanceColor.needsUpdate = true;
  }

  /** light up one site and the feeder to it; -1 for none */
  focusSite(id) {
    if (id === null || id < 0) {
      this.focus.target = 0;
      return;
    }
    this.focus.id = id;
    this.focus.target = 1;
  }

  /* ---------- picking ---------- */
  _floorAt(x, y) {
    this._v2.set(x, y);
    this.ray.setFromCamera(this._v2, this.camera);
    return this.ray.ray.intersectPlane(this.plane, this._hit);
  }

  _pick(x, y) {
    this._v2.set(x, y);
    this.ray.setFromCamera(this._v2, this.camera);
    const p = this._pp || (this._pp = new THREE.Vector3());
    let best = null, bestD = Infinity;
    for (const t of this.targets) {
      if (this.ray.ray.intersectBox(t.box, p)) {
        const d = p.distanceTo(this.ray.ray.origin);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
    }
    return best;
  }

  _setHover(t) {
    if (t === this.hover) return;
    this.hover = t;
    for (const fn of this.hoverFns) fn(t ? t.info : null);
  }

  /* ---------- size and loop ---------- */
  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.stacked = isStacked();
    // resizing a canvas clears it, so only do it when the size really changed
    if (w === this.width && h === this.height && this.renderer.getPixelRatio() === this.dpr) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.renderer.setAnimationLoop(this._tick);
  }

  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  _adapt(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const median = sorted[45];
    this.frameTimes.length = 0;
    if (median > 0.03 && this.dpr > 0.75) {
      this.dpr = Math.max(0.75, this.dpr - 0.25);
      this.resize();
    }
  }

  _tick(ts) {
    const now = ts / 1000;
    const dt = this.last ? Math.min(0.1, Math.max(0, now - this.last)) : 1 / 60;
    this.last = now;
    this.time += dt;
    const t = this.time;
    if (!this.reduced && !this.fixedRes && t > 3) this._adapt(dt);
    const aspect = this.width / this.height;

    // ---- camera: blend the two shots either side of the scroll position ----
    const target = this.reduced ? Math.round(this.storyTarget) : this.storyTarget;
    this.story += (target - this.story) * (1 - Math.exp(-dt * (this.reduced ? 12 : 3.4)));
    const n = this.shots.length - 1;
    const st = clamp(this.story, 0, n);
    const i = Math.min(n - 1, Math.floor(st));
    const tall = this.stacked;
    // on a stacked page each subject is framed in the gap above its section's sheet and holds
    // still there while it is read; on the move between sections the camera frames the stretch
    // of world that is actually showing, so the next subject is seen arriving
    const view = tall && this.viewFn ? this.viewFn() : null;
    const fit = tall && this.fitFn ? this.fitFn : null;
    let fa = fit && fit(i), fb = fit && fit(i + 1);
    const kb = st - i;
    if (fa && fb && view && view.frac > 0 && kb > 0 && kb < 1) {
      const ks = kb * kb * (3 - 2 * kb);
      const m = smooth(0, 0.3, kb) * (1 - smooth(0.8, 1, kb));
      const v = this._v || (this._v = { cy: 0, frac: 0 });
      v.cy = fa.cy + (fb.cy - fa.cy) * ks;
      v.frac = fa.frac + (fb.frac - fa.frac) * ks;
      v.cy += (view.cy - v.cy) * m;
      v.frac += (view.frac - v.frac) * m;
      fa = fb = v;
    }
    const P = blend(resolve(this.shots[i], aspect, this._a, tall, fa), resolve(this.shots[i + 1], aspect, this._b, tall, fb), kb, this._p, tall ? aspect : 0);

    const fine = this.pointer.fine && !this.reduced && this.pointer.active;
    const k = 1 - Math.exp(-dt * 2.2);
    this.look.x += ((fine ? this.pointer.x : 0) - this.look.x) * k;
    this.look.y += ((fine ? this.pointer.y : 0) - this.look.y) * k;
    if (!this.drag.on && t - this.drag.at > 1.6) {
      const r = Math.exp(-dt * 1.4);
      this.drag.yaw *= r;
      this.drag.elev *= r;
    }
    const intro = this.reduced ? 1 : smooth(0, 3.2, t);
    P.yaw += this.look.x * 4 + this.drag.yaw + (this.reduced ? 0 : P.drift * Math.sin(t * 0.12)) - (1 - intro) * 16;
    P.elev += -this.look.y * 2.4 + this.drag.elev + (1 - intro) * 10;
    P.dist *= 1 + (1 - intro) * 0.5;
    place(this.camera, P, aspect);
    // the near plane follows the shot, so labels on far machines keep their depth precision
    const near = clamp(P.dist * 0.02, 0.05, 3);
    if (Math.abs(this.camera.near - near) > near * 0.02) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
    this.scene.fog.near = P.dist + P.fogA;
    this.scene.fog.far = P.dist + P.fogB;

    // ---- the pointer on the floor ----
    const u = this.uni;
    const live = this.pointer.active && t - this.pointer.at < 2.8;
    this.probeAmt += ((live ? 1 : 0) - this.probeAmt) * (1 - Math.exp(-dt * (live ? 6 : 1.5)));
    if (this.pointer.active && this._floorAt(this.pointer.x, this.pointer.y)) {
      const d = this.camera.position.distanceTo(this._hit);
      u.uProbe.value.set(this._hit.x, this._hit.z, this.probeAmt, clamp(d * 0.16, 1.4, 22));
    } else u.uProbe.value.z = this.probeAmt;
    if (this.pointer.moved) {
      this.pointer.moved = false;
      this._setHover(this.pointer.fine && this.pointer.hover ? this._pick(this.pointer.x, this.pointer.y) : null);
    }

    // ---- the network ----
    u.uTime.value = this.reduced ? 0 : t;
    if (!this.reduced && u.uReveal.value < 1e3) {
      u.uReveal.value = t * 55;
      if (u.uReveal.value > 180) u.uReveal.value = 1e4;
    }
    const f = this.focus;
    f.amt += (f.target - f.amt) * (1 - Math.exp(-dt * 4));
    u.uFocus.value = f.id;
    u.uFocusAmt.value = f.amt;

    // ---- light lines on the machines and sites ----
    const reveal = u.uReveal.value;
    const lit = (o) => clamp((reveal - o.centre.distanceTo(CENTRE)) / 4, 0, 1);
    const hov = (o) => (this.hover && this.hover.ref === o ? 0.7 : 0);
    const pulse = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5.5);
    const m = this.m;
    setLevel(m.stabilizer.bars, (this.mains ? 1 : 0) * lit(m.stabilizer) + hov(m.stabilizer));
    setLevel(m.ups.bars, lit(m.ups) * (1 + (this.mains ? 0 : 0.6 * pulse) + (!this.sizedOnTower ? 0.25 * pulse : 0)) + hov(m.ups));
    setLevel(m.tower.bars, lit(m.tower) * (1 + (this.mains ? 0 : 0.6 * pulse) + (this.sizedOnTower ? 0.25 * pulse : 0)) + hov(m.tower));
    setLevel(m.panels.bars, lit(m.panels) + hov(m.panels));
    setLevel(m.inverter.bars, lit(m.inverter) + hov(m.inverter));
    for (const s of this.campus.sites) {
      const on = clamp((reveal - Math.hypot(s.x - CENTRE.x, s.z - CENTRE.z)) / 6, 0, 1);
      const focus = s.id === f.id ? f.amt * (0.6 + 0.4 * pulse) : 0;
      setLevel(s.bars, on * (1 + focus) + (this.hover && this.hover.ref === s ? 0.6 : 0));
    }
    if (!this.mains) this._paintBatteries(1 + 0.8 * pulse);
    else if (this._wasBackup) this._paintBatteries(1);
    this._wasBackup = !this.mains;

    // nothing to draw while a sheet covers the whole screen
    this.hidden = !!view && view.frac <= 0;
    if (this.hidden) return;
    this.renderer.render(this.scene, this.camera);
  }
}

const CENTRE = new THREE.Vector3(C.x, 0, C.z);
const LABELS = {
  factory: 'Factories and production lines',
  hospital: 'Hospitals and labs',
  office: 'Offices',
  cold: 'Cold stores',
  data: 'Server rooms',
};
