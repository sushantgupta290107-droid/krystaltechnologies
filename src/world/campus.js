/* The places Krystal powers, as white architectural massing models.
   Each has a line of Krystal blue at its roofline that lights when its feeder is live. */
import * as THREE from 'three';
import { SITES, HEADER_Z } from './layout.js';
import { bake, barMaterial, bx, lightBar, mat, put, softShadow, vents, sticker } from './kit.js';

function roofline(g, w, d, y, bars, t = 0.22) {
  lightBar(g, w + t, t, t, [0, y, d / 2], bars);
  lightBar(g, w + t, t, t, [0, y, -d / 2], bars);
  lightBar(g, t, t, d, [w / 2, y, 0], bars);
  lightBar(g, t, t, d, [-w / 2, y, 0], bars);
}

function bands(g, w, d, from, to, step, h) {
  for (let y = from; y < to; y += step) put(g, bx(w + 0.12, h, d + 0.12), mat('window'), [0, y, 0]);
}

const BUILD = {
  factory(g, s, bars) {
    const base = s.h * 0.62;
    put(g, bx(s.w, base, s.d), mat('shell'), [0, base / 2, 0]);
    bands(g, s.w, s.d, 2.2, 2.3, 1, 1.1);
    // a north-light roof: five teeth, glazing on the steep faces
    const teeth = 5, td = s.d / teeth, th = s.h - base;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(td, 0);
    shape.lineTo(td, th);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: s.w, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2);
    geo.translate(s.w / 2, 0, 0);
    for (let k = 0; k < teeth; k++) {
      put(g, geo, mat('shell'), [0, base, -s.d / 2 + k * td]);
      put(g, bx(s.w - 0.4, th * 0.78, 0.08), mat('window'), [0, base + th * 0.45, -s.d / 2 + (k + 1) * td + 0.04]);
    }
    // loading bays on the south face
    for (const x of [-8, -3.5, 1]) put(g, bx(3.2, 3.6, 0.3), mat('shutter'), [x, 1.8, s.d / 2]);
    roofline(g, s.w, s.d, base, bars);
  },
  hospital(g, s, bars) {
    put(g, bx(s.w + 4, 4.2, s.d + 4), mat('shell'), [0, 2.1, 0]);
    bands(g, s.w + 4, s.d + 4, 2.3, 2.4, 1, 1.0);
    put(g, bx(s.w, s.h, s.d), mat('shell'), [0, s.h / 2, 0]);
    bands(g, s.w, s.d, 5.6, s.h - 1, 2.6, 1.05);
    put(g, bx(9, 0.45, 4.5), mat('shell'), [-6, 4.4, s.d / 2 + 2 + 2.2]);
    for (const x of [-10, -2]) put(g, bx(0.35, 4.4, 0.35), mat('shell'), [x, 2.2, s.d / 2 + 2 + 4.2]);
    put(g, bx(7, 2.4, 5), mat('shell'), [7, s.h + 1.2, -1]);
    roofline(g, s.w, s.d, s.h, bars);
  },
  office(g, s, bars) {
    put(g, bx(s.w, s.h, s.d), mat('shell'), [0, s.h / 2, 0]);
    bands(g, s.w, s.d, 2.2, s.h - 1, 3.1, 1.45);
    for (let k = 0; k < 7; k++) {
      const x = -s.w / 2 + 0.9 + k * ((s.w - 1.8) / 6);
      put(g, bx(0.28, s.h, 0.9), mat('shell'), [x, s.h / 2, s.d / 2 + 0.45]);
      put(g, bx(0.9, s.h, 0.28), mat('shell'), [s.w / 2 + 0.45, s.h / 2, x]);
    }
    put(g, bx(s.w - 3, 2.2, s.d - 3), mat('shell'), [0, s.h + 1.1, 0]);
    roofline(g, s.w, s.d, s.h, bars);
  },
  cold(g, s, bars) {
    put(g, bx(s.w, s.h, s.d), mat('shell'), [0, s.h / 2, 0]);
    for (let x = -s.w / 2 + 1.2; x < s.w / 2; x += 1.2) put(g, bx(0.06, s.h - 0.2, 0.06), mat('seam'), [x, s.h / 2, s.d / 2 + 0.02]);
    for (const x of [-4.5, 0, 4.5]) put(g, bx(3, 3.4, 0.3), mat('shutter'), [x, 1.7, s.d / 2]);
    for (const x of [-4.5, 0, 4.5]) {
      put(g, bx(2.4, 1.3, 1.6), mat('utility'), [x, s.h + 0.65, -2]);
      sticker(g, 2.0, 1.2, vents({ rows: 6, cols: 2 }), [x, s.h + 1.302, -2], [-Math.PI / 2, 0, 0]);
    }
    roofline(g, s.w, s.d, s.h, bars);
  },
  data(g, s, bars) {
    put(g, bx(s.w, s.h, s.d), mat('shell'), [0, s.h / 2, 0]);
    bands(g, s.w, s.d, 2.6, 2.7, 1, 0.5);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const x = -4.8 + c * 3.2, z = -2 + r * 3.4;
        put(g, bx(2.4, 1.1, 2.6), mat('alu'), [x, s.h + 0.55, z]);
        sticker(g, 2.0, 2.2, vents({ rows: 8, cols: 2 }), [x, s.h + 1.102, z], [-Math.PI / 2, 0, 0]);
      }
    }
    roofline(g, s.w, s.d, s.h, bars);
  },
};

export function createCampus() {
  const group = new THREE.Group();
  const sites = [];
  for (const s of SITES) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    const bars = barMaterial();
    BUILD[s.key](g, s, bars);
    softShadow(g, s.w + 1, s.d + 1, { soft: 2.6, opacity: 0.2 });
    bake(g);
    group.add(g);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const face = s.z + (s.z < HEADER_Z ? s.d / 2 : -s.d / 2);
    sites.push({ ...s, group: g, bars, box, door: new THREE.Vector3(s.drop, 0, face) });
  }
  return { group, sites };
}
