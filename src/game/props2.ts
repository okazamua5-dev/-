import * as THREE from 'three';
import type { Builder } from './builder';
import { solid, labelMat, tmat, fabricMat } from './textures';

/**
 * 新日用品 40種の3Dモデル。
 * 規約: 長物は +Y 方向に伸び、戻り値は握り位置(Y)。単位はメートル。
 * 回転体は LatheGeometry、持ち手は TubeGeometry、平板はベベル付き押し出しで作り、
 * 基本図形の寄せ集めに見えないよう面取り・縁・ラベル・ネジ等のディテールを入れる。
 */
type Fn = (b: Builder, c: number) => number;
const PI = Math.PI;
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const m = (c: number, r = 0.5, mt = 0, ds = false) => solid(c, r, mt, ds ? { side: THREE.DoubleSide } : {});
const steel = () => m(0xc4c9cd, 0.28, 0.95);
const chrome = () => m(0xe2e6ea, 0.12, 1);
const rubber = () => m(0x1b1b1d, 0.95);
const dark = () => m(0x16161a, 0.8);
const white = () => m(0xf4f4f0, 0.35);
const glass = (c = 0xd8f0f8, o = 0.45) => solid(c, 0.05, 0.1, { transparent: true, opacity: o, side: THREE.DoubleSide });
const woodM = (t = 0xffffff) => tmat('wood', 0.7, 0, t);
const shade = (c: number, k: number) => {
  const col = new THREE.Color(c);
  col.multiplyScalar(k);
  return col.getHex();
};

const LG = (pts: number[][], seg = 24) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
function tube(b: Builder, mat: THREE.Material, pts: number[][], r: number, seg = 24, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] || 0)), closed);
  b.add(new THREE.TubeGeometry(curve, seg, r, 8, closed), mat);
}
function ext(b: Builder, mat: THREE.Material, s: THREE.Shape, depth: number, bev = 0.002, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -depth / 2);
  b.geo(g, mat, x, y, z, rx, ry, rz);
}
function rrect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
/** 角丸箱（ベベル付き） */
function rbox(b: Builder, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.01, ry = 0) {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  ext(b, mat, rrect(w - rr * 0.4, h - rr * 0.4, rr), Math.max(0.001, d - rr * 0.4), rr * 0.2, x, y, z, 0, ry, 0);
}
function ellipse(rx: number, ry: number) {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, ry, 0, PI * 2, false, 0);
  return s;
}
const lcache = new Map<string, THREE.MeshStandardMaterial>();
/** 文字入りラベル */
function lab(bg: string, fg: string, text: string, w = 256, h = 128, sub = '') {
  const k = bg + fg + text + sub + w + h;
  let l = lcache.get(k);
  if (!l) {
    l = labelMat(w, h, (g, W, H) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.fillStyle = fg;
      g.font = `900 ${H * (sub ? 0.34 : 0.42)}px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, sub ? H * 0.4 : H / 2);
      if (sub) {
        g.font = `700 ${H * 0.16}px sans-serif`;
        g.fillText(sub, W / 2, H * 0.78);
      }
    });
    lcache.set(k, l);
  }
  return l;
}
/** 帯ラベル（円筒） */
function band(b: Builder, mat: THREE.Material, r: number, y: number, h: number, arc = PI * 2) {
  b.geo(new THREE.CylinderGeometry(r, r, h, 28, 1, true, -arc / 2, arc), mat, 0, y + h / 2, 0);
}
/** 樹脂グリップ（くびれ付き回転体） */
function grip(b: Builder, mat: THREE.Material, y0: number, len: number, r: number) {
  b.geo(LG([[0, 0], [r * 0.8, 0], [r, len * 0.06], [r * 1.05, len * 0.3], [r * 0.88, len * 0.6], [r * 0.95, len * 0.9], [r * 0.7, len], [0, len]], 16), mat, 0, y0, 0);
}
/** 吊り下げ穴リング */
function hang(b: Builder, mat: THREE.Material, y: number, r = 0.008) {
  b.geo(new THREE.TorusGeometry(r, r * 0.35, 6, 14), mat, 0, y, 0);
}
/** ネジ頭 */
function screw(b: Builder, x: number, y: number, z: number, rx = 0) {
  b.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 10), chrome(), x, y, z, rx, 0, 0);
}

export const MODELS2: Record<string, Fn> = {
  whisk(b, c) {
    grip(b, m(c, 0.4), 0, 0.13, 0.014);
    b.cyl(chrome(), 0, 0.125, 0, 0.011, 0.014, 0.02, 14);
    hang(b, chrome(), -0.004);
    const w = chrome();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI;
      const loop: number[][] = [];
      for (let t = 0; t <= 24; t++) {
        const u = (t / 24) * PI * 2;
        const r = 0.048 * Math.sin(u) * (0.55 + 0.45 * (1 - Math.cos(u)) / 2);
        loop.push([Math.cos(a) * r, 0.135 + 0.11 * (1 - Math.cos(u)), Math.sin(a) * r]);
      }
      tube(b, w, loop, 0.0016, 40);
    }
    return 0.06;
  },
  tongs(b, c) {
    const mt = steel();
    const tip = m(c, 0.6);
    for (const s of [-1, 1]) {
      tube(b, mt, [[0, 0], [s * 0.012, 0.04], [s * 0.022, 0.14], [s * 0.026, 0.24], [s * 0.022, 0.27]], 0.0035, 18);
      ext(b, tip, rrect(0.026, 0.06, 0.008), 0.004, 0.0015, s * 0.022, 0.25, 0, 0, PI / 2 + s * 0.08, 0);
      for (let k = 0; k < 4; k++) b.box(m(shade(c, 0.7), 0.6), s * 0.024, 0.228 + k * 0.014, 0, 0.003, 0.004, 0.02);
      ext(b, m(c, 0.5), rrect(0.02, 0.09, 0.008), 0.006, 0.002, s * 0.012, 0.07, 0, 0, PI / 2 + s * 0.06, 0);
    }
    b.geo(new THREE.TorusGeometry(0.01, 0.0035, 6, 16, PI), mt, 0, 0, 0, 0, 0, PI);
    tube(b, chrome(), [[-0.014, 0.012], [0, 0.03], [0.014, 0.012]], 0.0025, 8);
    return 0.06;
  },
  grater(b, c) {
    const body = m(c, 0.4);
    const plate = m(0xc8ccd0, 0.3, 0.9);
    ext(b, body, rrect(0.05, 0.12, 0.018), 0.012, 0.003, 0, 0.06, 0);
    const s = rrect(0.1, 0.16, 0.02);
    ext(b, body, s, 0.008, 0.003, 0, 0.19, 0);
    ext(b, plate, rrect(0.084, 0.13, 0.012), 0.004, 0.001, 0, 0.19, 0.005);
    const teeth = steel();
    for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) b.geo(new THREE.ConeGeometry(0.0028, 0.005, 4), teeth, -0.032 + i * 0.013 + (j % 2) * 0.006, 0.135 + j * 0.013, 0.009, PI / 2, 0, 0);
    hang(b, body, 0.004, 0.009);
    b.box(m(shade(c, 0.6), 0.6), 0, 0.265, 0.004, 0.08, 0.006, 0.01);
    return 0.06;
  },
  colander(b, c) {
    const mt = m(c, 0.35, c === 0xc4c8cb || c === 0xb9bec2 ? 0.85 : 0, true);
    b.geo(LG([[0, 0.012], [0.06, 0.014], [0.11, 0.04], [0.135, 0.08], [0.145, 0.1], [0.152, 0.104], [0.14, 0.1]], 32), mt, 0, 0, 0);
    b.geo(LG([[0.05, 0], [0.056, 0], [0.062, 0.016], [0.056, 0.016]], 24), mt, 0, 0, 0);
    const holeM = m(0x111114, 0.9);
    for (let ring = 0; ring < 3; ring++) {
      const n = 10 + ring * 4;
      const r = 0.07 + ring * 0.024,
        y = 0.032 + ring * 0.022;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + ring;
        b.geo(new THREE.CircleGeometry(0.0045, 6), holeM, Math.cos(a) * (r + 0.001), y, Math.sin(a) * (r + 0.001), 0, -a + PI / 2, 0);
      }
    }
    b.geo(new THREE.TorusGeometry(0.148, 0.004, 6, 40), mt, 0, 0.104, 0, PI / 2, 0, 0);
    tube(b, m(shade(c, 0.85), 0.4), [[0.15, 0.1], [0.22, 0.11], [0.29, 0.115]], 0.009, 8);
    b.geo(new THREE.TorusGeometry(0.008, 0.003, 6, 12), mt, 0.28, 0.115, 0, PI / 2, 0, 0);
    return 0.1;
  },
  toaster(b, c) {
    const body = m(c, 0.25, c === 0xb9bec2 ? 0.85 : 0.1);
    rbox(b, body, 0, 0.1, 0, 0.28, 0.2, 0.16, 0.04);
    const top = dark();
    for (const z of [-0.035, 0.035]) {
      b.box(top, 0, 0.2, z, 0.2, 0.004, 0.028);
      b.box(m(0x3a2a20, 0.9), 0, 0.195, z, 0.18, 0.01, 0.02);
    }
    b.box(chrome(), 0, 0.012, 0, 0.27, 0.018, 0.15);
    b.box(top, 0.146, 0.15, 0, 0.012, 0.06, 0.014);
    b.box(m(0x111111, 0.6), 0.155, 0.17, 0, 0.022, 0.016, 0.03);
    b.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 20), chrome(), 0.146, 0.08, 0.05, 0, 0, PI / 2);
    b.geo(new THREE.CircleGeometry(0.004, 8), m(0xff4020, 0.3, 0, false), 0.1405, 0.12, -0.05, 0, PI / 2, 0);
    for (const x of [-0.11, 0.11]) for (const z of [-0.06, 0.06]) b.cyl(rubber(), x, -0.004, z, 0.008, 0.008, 0.008, 10);
    tube(b, dark(), [[-0.14, 0.03], [-0.2, 0.02], [-0.24, 0.0]], 0.004, 8);
    for (const x of [-0.11, 0.11]) screw(b, x, 0.035, 0.0805, PI / 2);
    return 0.12;
  },
  blender(b, c) {
    const base = m(c, 0.3);
    b.geo(LG([[0, 0], [0.085, 0], [0.09, 0.01], [0.08, 0.09], [0.07, 0.1], [0, 0.1]], 6), base, 0, 0, 0, 0, PI / 6, 0);
    b.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20), chrome(), 0, 0.05, 0.076, PI / 2, 0, 0);
    for (let i = 0; i < 3; i++) b.box(m(0x222222, 0.5), -0.04 + i * 0.02, 0.025, 0.074, 0.012, 0.008, 0.006);
    b.geo(LG([[0.05, 0.1], [0.058, 0.1], [0.075, 0.3], [0.08, 0.31], [0.074, 0.31], [0.068, 0.3], [0.052, 0.11], [0, 0.11]], 24), glass(0xe8f4f8, 0.35), 0, 0, 0);
    b.geo(LG([[0, 0.12], [0.06, 0.13], [0.072, 0.22], [0, 0.22]], 20), m(c === 0x58b85a ? 0x8ad85a : 0xe86a3a, 0.4), 0, 0, 0);
    b.geo(LG([[0, 0.305], [0.082, 0.305], [0.082, 0.325], [0.03, 0.33], [0.03, 0.345], [0, 0.345]], 24), rubber(), 0, 0, 0);
    tube(b, base, [[0.07, 0.29], [0.12, 0.27], [0.12, 0.15], [0.06, 0.13]], 0.01, 12);
    for (let i = 0; i < 4; i++) b.box(steel(), 0, 0.118, 0, 0.06, 0.002, 0.01, { ry: (i * PI) / 4 });
    return 0.2;
  },
  ekettle(b, c) {
    const body = c === 0xbfe0ea ? glass(0xbfe0ea, 0.5) : m(c, 0.25, c === 0xb9bec2 ? 0.85 : 0.05, true);
    b.geo(LG([[0, 0], [0.085, 0], [0.11, 0.012], [0.11, 0.03], [0, 0.03]], 28), m(0x1e1e22, 0.5), 0, 0, 0);
    b.geo(LG([[0.09, 0.03], [0.096, 0.08], [0.09, 0.16], [0.075, 0.2], [0.06, 0.21]], 28), body, 0, 0, 0);
    if (c === 0xbfe0ea) b.geo(LG([[0, 0.032], [0.088, 0.032], [0.09, 0.12], [0, 0.12]], 24), m(0x9ad0ff, 0.05, 0, false), 0, 0, 0);
    b.geo(LG([[0, 0.205], [0.064, 0.205], [0.066, 0.218], [0.02, 0.228], [0, 0.228]], 28), m(shade(c, 0.6), 0.4), 0, 0, 0);
    b.geo(LG([[0, 0], [0.025, 0], [0.012, 0.05], [0, 0.05]], 12), body, 0.1, 0.17, 0, 0, 0, -PI / 2.6);
    const hm = m(0x222226, 0.5);
    tube(b, hm, [[-0.085, 0.19], [-0.15, 0.17], [-0.15, 0.07], [-0.09, 0.05]], 0.013, 16);
    b.box(m(0x3a8aff, 0.3), -0.145, 0.06, 0, 0.012, 0.012, 0.012);
    band(b, m(0x111111, 0.4, 0, true), 0.097, 0.07, 0.004);
    return 0.13;
  },
  dripper(b, c) {
    const mt = c === 0xbfe0ea ? glass(0xbfe0ea, 0.5) : m(c, 0.35, c === 0xb87333 ? 0.85 : 0.05, true);
    b.geo(LG([[0.028, 0], [0.04, 0], [0.042, 0.012], [0.036, 0.016], [0.07, 0.11], [0.072, 0.118], [0.066, 0.118], [0.03, 0.02], [0.028, 0.012]], 28), mt, 0, 0, 0);
    for (let i = 0; i < 12; i++) b.box(mt, Math.cos((i / 12) * PI * 2) * 0.05, 0.06, Math.sin((i / 12) * PI * 2) * 0.05, 0.003, 0.08, 0.003, { ry: -(i / 12) * PI * 2 });
    b.geo(LG([[0, 0.016], [0.06, 0.016], [0.062, 0.022], [0, 0.022]], 28), mt, 0, 0, 0);
    tube(b, mt, [[0.06, 0.09], [0.095, 0.085], [0.095, 0.05], [0.065, 0.04]], 0.006, 12);
    b.geo(LG([[0, 0.03], [0.026, 0.03], [0.063, 0.115], [0, 0.115]], 20), m(0xf4eee0, 0.95, 0, true), 0, 0.004, 0);
    b.geo(new THREE.CircleGeometry(0.055, 20), m(0x3a2214, 0.95), 0, 0.105, 0, -PI / 2, 0, 0);
    return 0.06;
  },
  container(b, c) {
    const body = glass(c === 0x58b85a ? 0xe0f0f4 : 0xf4f8fa, 0.55);
    rbox(b, body, 0, 0.04, 0, 0.18, 0.08, 0.12, 0.015, 0);
    b.box(m(0xf0e8c0, 0.8), 0, 0.03, 0, 0.16, 0.05, 0.1);
    for (let i = 0; i < 6; i++) b.geo(new THREE.SphereGeometry(0.014, 10, 8), m([0xd8382c, 0xf0c020, 0x58a83a][i % 3], 0.6), -0.06 + i * 0.024, 0.062, (i % 2) * 0.03 - 0.015);
    const lid = m(c, 0.45);
    rbox(b, lid, 0, 0.088, 0, 0.19, 0.016, 0.13, 0.012);
    for (const s of [-1, 1]) {
      b.box(lid, 0, 0.075, s * 0.066, 0.06, 0.028, 0.006);
      b.box(m(shade(c, 0.7), 0.5), 0, 0.068, s * 0.069, 0.05, 0.006, 0.004);
    }
    b.cyl(m(shade(c, 0.75), 0.4), 0.06, 0.096, 0, 0.012, 0.014, 0.006, 14);
    return 0.05;
  },
  soy(b, c) {
    const isGlass = c !== 0xd8382c;
    const body = isGlass ? glass(0xe8f0f0, 0.4) : m(0xf4f4f0, 0.2, 0, true);
    b.geo(LG([[0, 0], [0.032, 0], [0.036, 0.008], [0.038, 0.05], [0.03, 0.075], [0.016, 0.085], [0.014, 0.095]], 24), body, 0, 0, 0);
    if (isGlass) b.geo(LG([[0, 0.004], [0.033, 0.004], [0.035, 0.045], [0, 0.045]], 20), m(c, 0.1, 0, false), 0, 0, 0);
    b.geo(LG([[0, 0.09], [0.019, 0.09], [0.02, 0.11], [0.014, 0.118], [0.004, 0.12], [0, 0.12]], 20), m(c === 0xd8382c ? 0xd8382c : 0x1a1a1a, 0.35), 0, 0, 0);
    tube(b, m(c === 0xd8382c ? 0xd8382c : 0x1a1a1a, 0.35), [[0.012, 0.108], [0.03, 0.112], [0.042, 0.118]], 0.003, 6);
    band(b, lab('#ffffff', '#202020', c === 0xd8382c ? 'しょうゆ' : '調味料', 256, 96), 0.0385, 0.018, 0.022, PI);
    return 0.05;
  },
  peeler(b, c) {
    grip(b, m(c, 0.45), 0, 0.11, 0.012);
    hang(b, m(c, 0.45), -0.004, 0.006);
    const st = steel();
    tube(b, st, [[-0.004, 0.105], [-0.03, 0.13], [-0.036, 0.17], [0, 0.19], [0.036, 0.17], [0.03, 0.13], [0.004, 0.105]], 0.0035, 24);
    ext(b, st, rrect(0.06, 0.012, 0.004), 0.0015, 0.0006, 0, 0.165, 0);
    b.box(m(0x555555, 0.3, 0.9), 0, 0.172, 0, 0.056, 0.002, 0.003);
    for (let i = 0; i < 5; i++) b.box(m(shade(c, 0.7), 0.6), 0, 0.02 + i * 0.016, 0.0125, 0.008, 0.003, 0.002);
    return 0.05;
  },
  shaker(b, c) {
    const isGlass = c === 0xbfe0ea;
    const body = isGlass ? glass() : m(c === 0xc8a060 ? 0xc8a060 : 0xf4f4f0, 0.3, 0, true);
    b.geo(LG([[0, 0], [0.026, 0], [0.03, 0.006], [0.03, 0.07], [0.026, 0.078]], 24), body, 0, 0, 0);
    b.geo(LG([[0, 0.004], [0.027, 0.004], [0.028, 0.05], [0, 0.05]], 18), m(c === 0x2a2a2e ? 0x2a2a2e : c === 0xd8382c ? 0xd8382c : 0xf8f8f8, 0.95, 0, false), 0, 0, 0);
    const cap = chrome();
    b.geo(LG([[0.027, 0.076], [0.029, 0.078], [0.029, 0.096], [0.024, 0.104], [0, 0.106]], 24), cap, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      b.geo(new THREE.CircleGeometry(0.0022, 6), dark(), i === 0 ? 0 : Math.cos(a) * 0.012, 0.1063, i === 0 ? 0 : Math.sin(a) * 0.012, -PI / 2, 0, 0);
    }
    for (let k = 0; k < 4; k++) band(b, m(0xb0b4b8, 0.3, 1, true), 0.0295, 0.08 + k * 0.004, 0.0012);
    return 0.04;
  },
  toothbrush(b, c) {
    // 電動歯ブラシ: 太い本体 + 細い軸 + 丸いブラシ
    if (c === 0xf0f0ee) {
      const body = m(0xf4f4f2, 0.3);
      b.geo(LG([[0, 0], [0.012, 0], [0.0145, 0.006], [0.0148, 0.05], [0.0135, 0.11], [0.0105, 0.14], [0.0055, 0.15], [0, 0.152]], 24), body, 0, 0, 0);
      b.geo(LG([[0, 0.002], [0.0125, 0.002], [0.0135, 0.045], [0.0125, 0.09], [0, 0.09]], 24), m(0x3a9ad8, 0.45), 0, 0.006, 0.0014);
      b.geo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0032, 14), m(0x2a2a30, 0.5), 0, 0.075, 0.0142, PI / 2, 0, 0);
      b.cyl(body, 0, 0.15, 0, 0.0028, 0.0035, 0.045, 12);
      b.geo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 20), body, 0, 0.198, 0.002, PI / 2, 0, 0);
      for (let i = 0; i < 19; i++) {
        const a = i === 0 ? 0 : ((i - 1) / 6) * PI * 2;
        const r = i === 0 ? 0 : i < 7 ? 0.0035 : 0.0065;
        b.geo(new THREE.CylinderGeometry(0.0011, 0.0014, 0.009, 6), m(i % 3 ? 0xf8f8ff : 0x58c8e8, 0.6), Math.cos(a + (i > 6 ? 0.26 : 0)) * r, 0.198 + Math.sin(a + (i > 6 ? 0.26 : 0)) * r, 0.0095, PI / 2, 0, 0);
      }
      return 0.06;
    }
    // ふつうの歯ブラシ: 平たい持ち手 → くびれた首 → ヘッドに植毛
    const bamboo = c === 0xc8a060;
    const handle = bamboo ? woodM(0xe0c08a) : m(c, 0.25, 0, false);
    const side: [number, number][] = [[0.0055, 0], [0.0075, 0.012], [0.0082, 0.04], [0.0072, 0.075], [0.0055, 0.105], [0.0034, 0.128], [0.0031, 0.142], [0.0052, 0.15], [0.0058, 0.168], [0.0055, 0.184], [0.003, 0.192]];
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.002);
    sh.splineThru(side.map(([x, y]) => new THREE.Vector2(x, y)));
    sh.quadraticCurveTo(0, 0.196, -side[side.length - 1][0], side[side.length - 1][1]);
    sh.splineThru(side.slice().reverse().map(([x, y]) => new THREE.Vector2(-x, y)));
    sh.lineTo(0, -0.002);
    ext(b, handle, sh, 0.0055, 0.0016, 0, 0, 0);
    if (!bamboo) {
      // 親指が当たるところのラバーグリップと滑り止めの溝
      const grip = m(0xf4f4f0, 0.9);
      ext(b, grip, ellipse(0.0046, 0.019), 0.0012, 0.0006, 0, 0.045, 0.0036);
      for (let i = 0; i < 5; i++) b.box(m(shade(c, 0.7), 0.9), 0, 0.034 + i * 0.0055, 0.0046, 0.006, 0.0012, 0.0008);
      ext(b, grip, ellipse(0.0035, 0.009), 0.0012, 0.0005, 0, 0.045, -0.0036);
    } else {
      b.box(m(0x5a3a1e, 0.8), 0, 0.05, 0.0041, 0.006, 0.02, 0.0004);
    }
    // 植毛: 4列×3本の毛束。先は少し細く、色違いの列を混ぜる
    const wh = bamboo ? m(0xe8dcc0, 0.8) : m(0xf8f8ff, 0.6);
    const ac = bamboo ? m(0x2a2a2a, 0.8) : m(0x58c8e8, 0.6);
    for (let r = 0; r < 5; r++)
      for (const x of [-0.0034, 0, 0.0034]) {
        const y = 0.153 + r * 0.0072;
        const h = 0.0105 + (r === 0 || r === 4 ? 0.0012 : 0) + (x === 0 ? 0.0008 : 0);
        b.geo(new THREE.CylinderGeometry(0.0013, 0.0016, h, 6), r % 2 === 1 && x === 0 ? ac : wh, x, y, 0.0043 + h / 2, PI / 2, 0, 0);
      }
    return 0.05;
  },
  toothpaste(b, c) {
    const tubeM = m(c === 0xf4f4f0 ? 0xf4f4f0 : shade(c, 1.15), 0.35, 0, true);
    const pts: number[][] = [];
    for (let i = 0; i <= 10; i++) pts.push([0.018 * Math.sin((i / 10) * PI * 0.5 + 0.4), (i / 10) * 0.16]);
    const g = LG([[0, 0], ...pts, [0.012, 0.165], [0, 0.165]], 20);
    g.scale(1, 1, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const flat = 1 - Math.max(0, (0.1 - y) / 0.1) * 0.9;
      pos.setZ(i, pos.getZ(i) * flat);
      pos.setX(i, pos.getX(i) * (1 + (1 - flat) * 0.6));
    }
    g.computeVertexNormals();
    b.geo(g, tubeM, 0, 0, 0, PI, 0, 0);
    b.box(tubeM, 0, -0.003, 0, 0.05, 0.008, 0.003);
    for (let i = 0; i < 6; i++) b.box(m(0xd8d8d8, 0.4), -0.02 + i * 0.008, -0.003, 0.0018, 0.003, 0.006, 0.001);
    b.geo(LG([[0, 0], [0.014, 0], [0.015, 0.004], [0.013, 0.026], [0, 0.026]], 16), m(c, 0.35), 0, -0.19, 0);
    for (let i = 0; i < 12; i++) b.box(m(shade(c, 0.8), 0.4), Math.cos((i / 12) * PI * 2) * 0.0142, -0.178, Math.sin((i / 12) * PI * 2) * 0.0142, 0.002, 0.02, 0.002, { ry: -(i / 12) * PI * 2 });
    b.box(lab('#' + c.toString(16).padStart(6, '0'), '#ffffff', 'ハミガキ', 256, 64), 0, -0.09, 0.0105, 0.03, 0.08, 0.002, { ry: 0 });
    return -0.08;
  },
  shampoo(b, c) {
    const body = m(c, 0.25, 0, true);
    b.geo(LG([[0, 0], [0.04, 0], [0.046, 0.008], [0.048, 0.14], [0.04, 0.16], [0.02, 0.172], [0.018, 0.18]], 28), body, 0, 0, 0, 0, 0, 0, 1);
    b.geo(LG([[0, 0.176], [0.02, 0.176], [0.021, 0.196], [0.012, 0.2], [0, 0.2]], 20), white(), 0, 0, 0);
    b.cyl(white(), 0, 0.2, 0, 0.006, 0.006, 0.03, 10);
    rbox(b, white(), 0.012, 0.236, 0, 0.05, 0.016, 0.022, 0.006);
    b.cyl(white(), 0.036, 0.232, 0, 0.003, 0.004, 0.008, 8);
    for (let i = 0; i < 4; i++) band(b, m(shade(c, 0.85), 0.3, 0, true), 0.0215, 0.18 + i * 0.004, 0.0015);
    band(b, lab('#ffffff', '#' + shade(c, 0.6).toString(16).padStart(6, '0'), 'SHAMPOO', 256, 128, 'botanical'), 0.0485, 0.04, 0.08, PI * 0.9);
    return 0.09;
  },
  hairbrush(b, c) {
    const isWood = c === 0xc8a060;
    const mt = isWood ? woodM(c) : m(c, 0.35);
    grip(b, mt, 0, 0.13, 0.013);
    hang(b, mt, 0.006, 0.006);
    ext(b, mt, ellipse(0.04, 0.06), 0.014, 0.005, 0, 0.19, 0);
    ext(b, m(0x1a1a1a, 0.95), ellipse(0.034, 0.054), 0.004, 0.002, 0, 0.19, 0.008);
    const pin = isWood ? woodM(0xe8d0a0) : m(0x1c1c1e, 0.5);
    const tip = m(0x2a2a2a, 0.5);
    for (let i = -3; i <= 3; i++)
      for (let j = -4; j <= 4; j++) {
        const x = i * 0.009 + (j % 2) * 0.004,
          y = 0.19 + j * 0.011;
        if ((x / 0.032) ** 2 + ((y - 0.19) / 0.05) ** 2 > 1) continue;
        b.geo(new THREE.CylinderGeometry(0.0012, 0.0012, 0.018, 5), pin, x, y, 0.018, PI / 2, 0, 0);
        b.geo(new THREE.SphereGeometry(0.0022, 6, 4), tip, x, y, 0.027);
      }
    return 0.06;
  },
  handmirror(b, c) {
    const mt = c === 0xc8a060 ? woodM(c) : m(c, 0.3, c === 0xd8a820 ? 0.9 : 0);
    const big = c !== 0x2a2a30;
    if (big) {
      grip(b, mt, 0, 0.11, 0.011);
      b.geo(new THREE.TorusGeometry(0.008, 0.003, 6, 12), mt, 0, 0.11, 0);
    }
    const cy = big ? 0.18 : 0.04;
    const R = big ? 0.065 : 0.04;
    ext(b, mt, ellipse(R, R * 1.05), 0.012, 0.004, 0, cy, 0);
    b.geo(new THREE.TorusGeometry(R, 0.005, 8, 40), mt, 0, cy, 0, 0, 0, 0);
    b.geo(new THREE.CircleGeometry(R - 0.008, 36), m(0xe8f4ff, 0.02, 1), 0, cy, 0.009);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      b.geo(new THREE.SphereGeometry(0.0035, 6, 4), m(c === 0x6a4a8a ? 0xd8a820 : shade(c, 1.2), 0.3, 0.5), Math.cos(a) * R, cy + Math.sin(a) * R * 1.05, 0.006);
    }
    return big ? 0.05 : 0.04;
  },
  washbowl(b, c) {
    const isWood = c === 0xc8a060;
    const mt = isWood ? woodM(c) : m(c, 0.35, c === 0xb9bec2 ? 0.85 : 0, true);
    b.geo(LG([[0, 0], [0.1, 0], [0.105, 0.006], [0.12, 0.11], [0.126, 0.114], [0.118, 0.114], [0.1, 0.012], [0, 0.012]], isWood ? 16 : 36), mt, 0, 0, 0);
    if (isWood) {
      for (const y of [0.025, 0.09]) b.geo(new THREE.TorusGeometry(0.104 + y * 0.15, 0.004, 6, 32), m(0x8a8a8a, 0.4, 0.8), 0, y, 0, PI / 2, 0, 0);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * PI * 2;
        b.box(m(0x8a6a3a, 0.8), Math.cos(a) * 0.113, 0.06, Math.sin(a) * 0.113, 0.001, 0.1, 0.002, { ry: -a });
      }
    } else b.geo(new THREE.TorusGeometry(0.123, 0.005, 6, 40), mt, 0, 0.114, 0, PI / 2, 0, 0);
    if (c === 0xf0d020) b.geo(new THREE.CylinderGeometry(0.1, 0.0895, 0.04, 36, 1, true, -0.7, 1.4), lab('#f0d020', '#d8201c', 'ケロリン', 256, 64), 0, 0.072, 0, 0, 0, 0);
    b.geo(new THREE.CircleGeometry(0.098, 32), m(0x9ad0ff, 0.05, 0, false), 0, 0.03, 0, -PI / 2, 0, 0);
    return 0.11;
  },
  rubberduck(b, c) {
    const mt = m(c, 0.25, c === 0xd8a820 ? 0.9 : 0);
    const body = new THREE.SphereGeometry(0.06, 24, 16);
    body.scale(1.25, 0.8, 1);
    b.geo(body, mt, 0, 0.05, 0);
    const tail = new THREE.ConeGeometry(0.03, 0.05, 12);
    b.geo(tail, mt, -0.072, 0.07, 0, 0, 0, PI / 2.6);
    b.geo(new THREE.SphereGeometry(0.038, 20, 14), mt, 0.04, 0.115, 0);
    const beak = new THREE.SphereGeometry(0.02, 14, 8);
    beak.scale(1.3, 0.45, 1);
    b.geo(beak, m(0xf07a1a, 0.3), 0.078, 0.108, 0);
    for (const s of [-1, 1]) {
      b.geo(new THREE.SphereGeometry(0.0075, 10, 8), m(0x0a0a0a, 0.1), 0.066, 0.128, s * 0.018);
      b.geo(new THREE.SphereGeometry(0.0025, 6, 4), m(0xffffff, 0.1), 0.071, 0.131, s * 0.019);
      const w = new THREE.SphereGeometry(0.03, 14, 10);
      w.scale(1.3, 0.55, 0.35);
      b.geo(w, m(shade(c, 0.9), 0.3), -0.01, 0.06, s * 0.058, 0, 0, -0.25);
    }
    return 0.06;
  },
  laundrybasket(b, c) {
    const isRattan = c === 0xc8a060;
    const mt = isRattan ? woodM(c) : m(c, 0.5, 0, true);
    const H = 0.26,
      W = 0.4,
      D = 0.3;
    b.box(mt, 0, 0.006, 0, W - 0.02, 0.012, D - 0.02);
    for (const [x, z, w, d] of [[0, D / 2, W, 0.008], [0, -D / 2, W, 0.008], [W / 2, 0, 0.008, D], [-W / 2, 0, 0.008, D]] as number[][]) {
      const n = isRattan ? 9 : 6;
      for (let i = 0; i < n; i++) b.box(mt, x, 0.03 + (i * (H - 0.04)) / n, z, w, isRattan ? 0.016 : 0.012, d);
      const posts = 7;
      for (let i = 0; i <= posts; i++) {
        const t = i / posts - 0.5;
        b.box(mt, x + (d > w ? 0 : t * W * 0.96), H / 2, z + (d > w ? t * D * 0.96 : 0), 0.01, H, 0.01);
      }
    }
    rbox(b, m(isRattan ? shade(c, 0.8) : shade(c, 0.85), 0.5), 0, H, 0, W + 0.02, 0.02, D + 0.02, 0.008);
    for (const s of [-1, 1]) {
      b.box(m(0x111111, 0.9), s * (W / 2 + 0.002), H - 0.04, 0, 0.004, 0.025, 0.09);
    }
    b.box(m(0xe8e8f0, 0.95), 0, 0.12, 0, W - 0.05, 0.18, D - 0.05);
    b.geo(new THREE.SphereGeometry(0.09, 12, 8), fabricMat(0x5a7ac8), 0.06, 0.2, 0.03);
    b.geo(new THREE.SphereGeometry(0.07, 12, 8), fabricMat(0xe8c8d0), -0.08, 0.2, -0.03);
    return 0.2;
  },
  pinchhanger(b, c) {
    const mt = m(c, 0.35, c === 0xb9bec2 ? 0.85 : 0);
    tube(b, chrome(), [[0, 0.22], [0, 0.27], [0.02, 0.29], [0.035, 0.27], [0.025, 0.25]], 0.003, 16);
    b.cyl(mt, 0, 0.19, 0, 0.012, 0.016, 0.035, 12);
    const W = 0.18,
      D = 0.12;
    for (const s of [-1, 1]) {
      tube(b, mt, [[0, 0.19], [s * W * 0.5, 0.17, 0], [s * W, 0.15, 0]], 0.004, 10);
      tube(b, mt, [[0, 0.19], [0, 0.17, s * D * 0.5], [0, 0.15, s * D]], 0.004, 10);
    }
    tube(b, mt, [[-W, 0.15, -D], [W, 0.15, -D], [W, 0.15, D], [-W, 0.15, D]], 0.0045, 40, true);
    tube(b, mt, [[-W, 0.15, 0], [W, 0.15, 0]], 0.003, 4);
    const pinC = [0xf0f0f0, 0xe8a0c0, 0x8ad0f0];
    let k = 0;
    for (const [x0, z0, x1, z1] of [[-W, -D, W, -D], [-W, D, W, D], [-W, -D, -W, D], [W, -D, W, D]] as number[][])
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const x = x0 + (x1 - x0) * t,
          z = z0 + (z1 - z0) * t;
        b.rod(m(0xbbbbbb, 0.5), V(x, 0.15, z), V(x, 0.12, z), 0.0012, 4);
        b.box(m(pinC[k++ % 3], 0.45), x, 0.105, z, 0.008, 0.03, 0.012);
      }
    return 0.25;
  },
  lintroller(b, c) {
    const mt = m(c, 0.4);
    grip(b, mt, 0, 0.12, 0.014);
    hang(b, mt, -0.003, 0.007);
    tube(b, mt, [[0, 0.115], [0, 0.14], [-0.03, 0.15], [-0.05, 0.16]], 0.007, 10);
    const W = c === 0x58b85a ? 0.16 : 0.1;
    b.geo(new THREE.CylinderGeometry(0.028, 0.028, W, 28), m(0xf8f8f4, 0.75), 0.0, 0.185, 0, 0, 0, PI / 2);
    b.geo(new THREE.CylinderGeometry(0.0285, 0.0285, 0.004, 28, 1, true), m(0xd0d0cc, 0.6, 0, true), W / 2 - 0.03, 0.185, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) b.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20), mt, (s * (W + 0.006)) / 2, 0.185, 0, 0, 0, PI / 2);
    tube(b, mt, [[-0.05, 0.16], [-W / 2 - 0.006, 0.17], [-W / 2 - 0.006, 0.185]], 0.004, 8);
    for (let i = 0; i < 6; i++) b.geo(new THREE.SphereGeometry(0.0022, 4, 3), m([0x333333, 0xcccccc, 0x8a6a4a][i % 3], 0.9), -W / 2 + 0.01 + i * 0.015, 0.185 + 0.027 * Math.cos(i), 0.027 * Math.sin(i));
    return 0.06;
  },
  vacuum(b, c) {
    const mt = m(c, 0.3);
    const handy = c === 0x3a9ad8;
    if (handy) {
      rbox(b, mt, 0, 0.1, 0, 0.06, 0.14, 0.07, 0.025);
      b.geo(LG([[0, 0], [0.03, 0], [0.032, 0.05], [0.02, 0.08], [0, 0.08]], 20), glass(0xd8e8f0, 0.5), 0, 0.17, 0);
      b.cyl(dark(), 0, 0.25, 0, 0.012, 0.02, 0.06, 14);
      tube(b, dark(), [[0, 0.03, -0.035], [0, 0.0, -0.06], [0, 0.04, -0.09], [0, 0.16, -0.06]], 0.012, 16);
      return 0.06;
    }
    grip(b, rubber(), 0, 0.12, 0.015);
    tube(b, mt, [[0, 0.115], [-0.04, 0.14], [-0.05, 0.2], [-0.03, 0.26], [0, 0.27]], 0.012, 16);
    b.box(m(0x222222, 0.4), -0.04, 0.15, 0, 0.012, 0.02, 0.012);
    rbox(b, mt, 0, 0.32, 0, 0.08, 0.13, 0.07, 0.03);
    b.geo(LG([[0, 0], [0.034, 0], [0.036, 0.08], [0.03, 0.1], [0, 0.1]], 24), glass(0xd8e8f0, 0.45), 0, 0.37, 0.0);
    b.geo(LG([[0, 0.39], [0.03, 0.39], [0.02, 0.44], [0, 0.44]], 18), m(0x888888, 0.95), 0, 0.0, 0);
    b.cyl(chrome(), 0, 0.47, 0, 0.012, 0.012, 0.5, 14);
    b.box(dark(), 0, 0.99, 0.02, 0.26, 0.03, 0.08);
    b.box(m(c, 0.4), 0, 1.002, 0.02, 0.24, 0.012, 0.075);
    b.cyl(m(0x9a4ad8, 0.5), 0, 0.97, 0.02, 0.014, 0.018, 0.03, 12);
    for (let i = -3; i <= 3; i++) b.box(m(0x111111, 0.9), i * 0.034, 0.974, 0.06, 0.02, 0.004, 0.004);
    return 0.06;
  },
  swatter(b, c) {
    const mt = m(c, 0.45);
    const elec = c === 0xf0d040;
    if (elec) {
      grip(b, m(0x2a2a30, 0.5), 0, 0.16, 0.016);
      b.box(m(0xff3030, 0.3), 0, 0.12, 0.016, 0.01, 0.014, 0.004);
      b.geo(new THREE.TorusGeometry(0.09, 0.008, 8, 36), mt, 0, 0.26, 0);
      b.geo(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 12), mt, 0, 0.165, 0);
      for (let i = -6; i <= 6; i++) {
        const x = i * 0.013;
        const h = Math.sqrt(Math.max(0, 0.085 ** 2 - x * x));
        b.rod(steel(), V(x, 0.26 - h, 0), V(x, 0.26 + h, 0), 0.0008, 4);
        b.rod(steel(), V(-h, 0.26 + x, 0.004), V(h, 0.26 + x, 0.004), 0.0008, 4);
      }
      return 0.07;
    }
    b.cyl(mt, 0, 0, 0, 0.004, 0.005, 0.28, 8);
    hang(b, mt, -0.004, 0.008);
    const pad = rrect(0.1, 0.11, 0.015);
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const hole = new THREE.Path();
        hole.absarc(i * 0.01, j * 0.011, 0.0032, 0, PI * 2, true);
        pad.holes.push(hole);
      }
    ext(b, m(c, 0.45, 0, true), pad, 0.003, 0.001, 0, 0.33, 0);
    b.box(mt, 0, 0.275, 0, 0.03, 0.012, 0.006);
    return 0.08;
  },
  scratcher(b, c) {
    const isMetal = c === 0xb9bec2;
    const mt = isMetal ? chrome() : c === 0xc8a060 ? woodM(0xd8c08a) : c === 0x2a1a14 ? m(0x2a1a14, 0.35) : m(c, 0.35);
    b.geo(LG([[0, 0], [0.008, 0], [0.01, 0.01], [0.007, 0.06], [0.0065, 0.36], [0.0075, 0.38], [0, 0.39]], 12), mt, 0, 0, 0);
    if (isMetal) for (let i = 0; i < 3; i++) b.cyl(m(0x9a9ea2, 0.3, 1), 0, 0.12 + i * 0.08, 0, 0.0085, 0.0085, 0.01, 12);
    if (c === 0x58b85a) {
      b.geo(new THREE.SphereGeometry(0.02, 16, 10), m(0xf8f8f8, 0.4), 0, -0.01, 0);
    }
    const hand = new THREE.Shape();
    hand.moveTo(-0.01, 0);
    hand.lineTo(-0.026, 0.03);
    for (let i = 0; i < 5; i++) {
      const x = -0.026 + i * 0.013;
      hand.lineTo(x, 0.05);
      hand.quadraticCurveTo(x + 0.0065, 0.058, x + 0.013, 0.05);
    }
    hand.lineTo(0.039, 0.03);
    hand.lineTo(0.01, 0);
    hand.lineTo(-0.01, 0);
    ext(b, mt, hand, 0.006, 0.002, -0.006, 0.375, 0.006, -0.5, 0, 0);
    b.geo(new THREE.TorusGeometry(0.006, 0.002, 6, 12), m(0xd82020, 0.6), 0, 0.01, 0, PI / 2, 0, 0);
    tube(b, m(0xd82020, 0.8), [[0, 0.004, 0.006], [0, -0.03, 0.01], [0, -0.06, 0.004]], 0.0015, 8);
    return 0.06;
  },
  shoehorn(b, c) {
    const isWood = c === 0xc8a060 || c === 0x7a4a2a;
    const mt = isWood ? woodM(c) : m(c, 0.3, c === 0xb9bec2 ? 0.9 : 0, true);
    const s = new THREE.Shape();
    s.moveTo(-0.012, 0);
    s.lineTo(-0.014, 0.12);
    s.quadraticCurveTo(-0.03, 0.17, -0.026, 0.2);
    s.quadraticCurveTo(0, 0.215, 0.026, 0.2);
    s.quadraticCurveTo(0.03, 0.17, 0.014, 0.12);
    s.lineTo(0.012, 0);
    s.quadraticCurveTo(0, -0.012, -0.012, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0.012, 0.005, 0, PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 14 });
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i),
        x = pos.getX(i);
      const k = Math.max(0, (y - 0.1) / 0.1);
      pos.setZ(i, pos.getZ(i) - k * (x * x) * 18);
    }
    g.computeVertexNormals();
    b.geo(g, mt, 0, 0, 0);
    tube(b, m(0x8a2020, 0.9), [[0, 0.012, 0.002], [0.008, -0.02, 0.002], [0, -0.04, 0.002], [-0.008, -0.02, 0.002], [0, 0.012, 0.002]], 0.0015, 16);
    return 0.06;
  },
  uchiwa(b, c) {
    const isShibu = c === 0x8a5a2a;
    b.geo(LG([[0, 0], [0.008, 0], [0.01, 0.01], [0.008, 0.11], [0.006, 0.12], [0, 0.12]], 10), isShibu ? woodM(0x6a4020) : woodM(0xe8d0a0), 0, 0, 0);
    const R = 0.12;
    const fan = new THREE.Shape();
    fan.moveTo(-0.01, 0);
    fan.quadraticCurveTo(-R * 1.05, 0.02, -R, R * 0.95);
    fan.quadraticCurveTo(0, R * 1.35, R, R * 0.95);
    fan.quadraticCurveTo(R * 1.05, 0.02, 0.01, 0);
    fan.lineTo(-0.01, 0);
    const paperC = c === 0x8a5a2a ? 0x8a5a2a : 0xf8f4ec;
    const g = new THREE.ShapeGeometry(fan, 24);
    b.geo(g, labelMat(256, 256, (cx, W, H) => {
      cx.fillStyle = '#' + paperC.toString(16).padStart(6, '0');
      cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#' + c.toString(16).padStart(6, '0');
      if (c === 0xd8382c) {
        for (let i = 0; i < 3; i++) {
          cx.beginPath();
          cx.ellipse(W * (0.3 + i * 0.2), H * (0.4 + (i % 2) * 0.2), W * 0.08, H * 0.04, 0.4 * i, 0, PI * 2);
          cx.fill();
        }
        cx.strokeStyle = '#3a78c8';
        cx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          cx.beginPath();
          cx.arc(W / 2, H * 1.2, W * (0.5 + i * 0.1), PI * 1.2, PI * 1.8);
          cx.stroke();
        }
      } else if (c === 0x2a2a5a) {
        cx.fillRect(0, 0, W, H);
        for (let k = 0; k < 3; k++)
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * PI * 2;
            cx.strokeStyle = ['#f0c020', '#e85a8a', '#58d8f0'][k];
            cx.lineWidth = 2;
            cx.beginPath();
            const X = W * (0.3 + k * 0.22),
              Y = H * (0.35 + (k % 2) * 0.25);
            cx.moveTo(X, Y);
            cx.lineTo(X + Math.cos(a) * 30, Y + Math.sin(a) * 30);
            cx.stroke();
          }
      } else if (c === 0xe880a8) {
        cx.fillRect(0, 0, W, H);
        cx.fillStyle = '#ffffff';
        cx.font = '900 70px "Noto Sans JP",sans-serif';
        cx.textAlign = 'center';
        cx.fillText('推し', W / 2, H * 0.6);
      } else if (c !== 0x8a5a2a) {
        cx.fillRect(0, H * 0.7, W, H * 0.3);
        cx.fillStyle = '#ffffff';
        for (let i = 0; i < 5; i++) cx.fillRect(0, H * 0.72 + i * 14, W, 4);
      }
    }), 0, 0.1, 0.001, 0, 0, 0, 1);
    const ribs = m(isShibu ? 0x4a2a10 : 0xd8c08a, 0.7);
    for (let i = 0; i < 15; i++) {
      const a = PI * (0.15 + (0.7 * i) / 14);
      b.rod(ribs, V(0, 0.1, 0), V(Math.cos(a) * R * 1.0, 0.1 + Math.sin(a) * R * 1.0, 0), 0.0009, 3);
    }
    tube(b, m(isShibu ? 0x3a2010 : shade(c, 0.7), 0.6), [[-0.01, 0.1], [-R * 1.05, 0.12], [-R, 0.1 + R * 0.95], [0, 0.1 + R * 1.18], [R, 0.1 + R * 0.95], [R * 1.05, 0.12], [0.01, 0.1]], 0.002, 40);
    return 0.06;
  },
  stapler(b, c) {
    const top = m(c, 0.3);
    const L = 0.14;
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(L, 0);
    s.quadraticCurveTo(L + 0.012, 0.004, L + 0.01, 0.018);
    s.lineTo(0.02, 0.032);
    s.quadraticCurveTo(0, 0.03, 0, 0.012);
    s.lineTo(0, 0);
    ext(b, top, s, 0.03, 0.004, -L / 2, 0.022, 0, 0, 0, 0);
    ext(b, m(shade(c, 0.5), 0.5), rrect(L + 0.01, 0.014, 0.006), 0.034, 0.003, 0.004, 0.008, 0);
    b.box(chrome(), L / 2 - 0.004, 0.022, 0, 0.026, 0.008, 0.026);
    b.box(rubber(), 0, 0.0, 0, L, 0.004, 0.032);
    b.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.036, 14), chrome(), -L / 2 + 0.008, 0.026, 0, PI / 2, 0, 0);
    b.box(lab('#' + shade(c, 0.6).toString(16).padStart(6, '0'), '#ffffff', 'MAX', 128, 48), 0.01, 0.047, 0, 0.04, 0.002, 0.016);
    return 0.03;
  },
  tape(b, c) {
    if (c === 0xdff0f4) {
      const base = m(0x2a2a30, 0.4);
      rbox(b, base, 0, 0.03, 0, 0.16, 0.06, 0.05, 0.02);
      b.geo(LG([[0.024, -0.012], [0.04, -0.012], [0.04, 0.012], [0.024, 0.012]], 28), glass(0xe8f4f8, 0.75), -0.01, 0.07, 0, PI / 2, 0, 0);
      b.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 20, 1, true), m(0xf0e8d8, 0.8, 0, true), -0.01, 0.07, 0, PI / 2, 0, 0);
      b.box(steel(), 0.07, 0.062, 0, 0.012, 0.004, 0.026);
      for (let i = 0; i < 6; i++) b.geo(new THREE.ConeGeometry(0.002, 0.004, 3), steel(), 0.077, 0.062, -0.01 + i * 0.004, 0, 0, -PI / 2);
      return 0.03;
    }
    const W = c === 0xc8a060 ? 0.05 : c === 0x58b85a ? 0.05 : c === 0xd8382c ? 0.019 : 0.015;
    const R = c === 0xf0a0c0 ? 0.03 : 0.052;
    const tapeM = c === 0xc8a060 ? tmat('wood', 0.8, 0, 0xc8a060) : m(c, c === 0xd8382c ? 0.25 : 0.7, 0, true);
    b.geo(LG([[0.038, -W / 2], [R, -W / 2], [R, W / 2], [0.038, W / 2]], 36), c === 0xc8a060 ? m(0xc8945a, 0.6, 0, true) : tapeM, 0, R, 0, PI / 2, 0, 0);
    b.geo(LG([[0.034, -W / 2 - 0.001], [0.038, -W / 2 - 0.001], [0.038, W / 2 + 0.001], [0.034, W / 2 + 0.001]], 28), m(0xd8c8a0, 0.9, 0, true), 0, R, 0, PI / 2, 0, 0);
    b.box(c === 0xc8a060 ? m(0xc8945a, 0.6) : tapeM, R + 0.0005, R * 0.4, 0, 0.0012, R * 0.8, W);
    if (c === 0xf0a0c0) for (let i = 0; i < 10; i++) b.geo(new THREE.CircleGeometry(0.003, 8), m(0xffffff, 0.6), Math.cos(i * 0.63) * (R + 0.0004), R + Math.sin(i * 0.63) * (R + 0.0004), 0, 0, PI / 2 - i * 0.63 + PI / 2, 0);
    return R;
  },
  calculator(b, c) {
    const W = 0.09,
      H = 0.14;
    const body = m(c, 0.4);
    rbox(b, body, 0, H / 2, 0, W, H, 0.016, 0.01);
    b.box(m(0x9aa890, 0.3), 0, H - 0.025, 0.0085, W - 0.02, 0.026, 0.002);
    b.box(labelMat(128, 32, (g, w, h) => {
      g.fillStyle = '#9aa890';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1a2a1a';
      g.font = 'bold 26px monospace';
      g.textAlign = 'right';
      g.fillText('1234567.', w - 6, h - 5);
    }), 0, H - 0.025, 0.0097, W - 0.024, 0.022, 0.0005);
    b.box(m(0x223a6a, 0.3, 0.4), 0.02, H - 0.006, 0.0085, 0.03, 0.006, 0.002);
    const keyC = [0x2a2a2e, 0xf0f0ee, 0xe8603a];
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 4; k++) {
        const col = k === 3 ? keyC[2] : r === 0 ? 0x6a6a70 : c === 0x2a2a30 ? 0x4a4a50 : keyC[0];
        rbox(b, m(col, 0.45), -0.03 + k * 0.02, 0.016 + r * 0.019, 0.0095, 0.016, 0.014, 0.004, 0.003);
      }
    return 0.05;
  },
  smartphone(b, c) {
    if (c === 0xd8382c) {
      const body = m(c, 0.25, 0.3);
      rbox(b, body, 0, 0.05, 0, 0.05, 0.1, 0.016, 0.012);
      rbox(b, body, 0, 0.15, 0.004, 0.05, 0.1, 0.01, 0.012);
      b.geo(new THREE.CylinderGeometry(0.007, 0.007, 0.054, 14), m(0x2a2a2a, 0.4, 0.5), 0, 0.1, 0.004, 0, 0, PI / 2);
      b.box(m(0x0a0a12, 0.1), 0, 0.155, 0.0094, 0.04, 0.06, 0.001);
      b.box(m(0x5ab8f0, 0.2, 0, false), 0, 0.157, 0.0098, 0.036, 0.052, 0.0005);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) rbox(b, m(0xe8e8e8, 0.4), -0.014 + k * 0.014, 0.018 + r * 0.013, 0.0085, 0.011, 0.009, 0.003, 0.002);
      return 0.04;
    }
    const tab = c === 0x3a3a40;
    const W = 0.072,
      H = 0.15;
    const frame = m(c === 0xd8b060 ? 0xd8b060 : 0x8a8e92, 0.2, 0.9);
    rbox(b, frame, 0, H / 2, 0, W, H, 0.008, 0.01);
    b.box(m(c, 0.15, 0.2), 0, H / 2, -0.0042, W - 0.006, H - 0.006, 0.001);
    b.box(m(0x050508, 0.05, 0.2), 0, H / 2, 0.0042, W - 0.004, H - 0.004, 0.0008);
    b.box(labelMat(128, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#3a2a8a');
      gr.addColorStop(1, '#e85a8a');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.font = 'bold 30px sans-serif';
      g.textAlign = 'center';
      g.fillText('12:34', w / 2, 50);
      for (let r = 0; r < 5; r++)
        for (let k = 0; k < 4; k++) {
          g.fillStyle = `hsl(${(r * 4 + k) * 37},70%,60%)`;
          g.beginPath();
          g.roundRect(10 + k * 29, 80 + r * 30, 20, 20, 5);
          g.fill();
        }
    }), 0, H / 2, 0.0048, W - 0.008, H - 0.012, 0.0003);
    b.box(m(0x000000, 0.2), 0, H - 0.008, 0.005, 0.018, 0.005, 0.0004);
    rbox(b, m(0x1a1a1e, 0.2, 0.5), -0.018, H - 0.022, -0.0055, 0.024, 0.024, 0.003, 0.006);
    for (const [x, y] of [[-0.024, H - 0.016], [-0.012, H - 0.016], [-0.018, H - 0.028]]) b.geo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 16), m(0x050510, 0.05, 0.5), x, y, -0.007, PI / 2, 0, 0);
    b.box(frame, W / 2 + 0.0008, H * 0.7, 0, 0.0015, 0.02, 0.003);
    if (tab) return 0.1;
    return 0.06;
  },
  controller(b, c) {
    const body = m(c, 0.4);
    const s = new THREE.Shape();
    s.moveTo(-0.05, 0.03);
    s.bezierCurveTo(-0.08, 0.03, -0.085, -0.01, -0.07, -0.05);
    s.bezierCurveTo(-0.06, -0.07, -0.035, -0.06, -0.025, -0.03);
    s.lineTo(0.025, -0.03);
    s.bezierCurveTo(0.035, -0.06, 0.06, -0.07, 0.07, -0.05);
    s.bezierCurveTo(0.085, -0.01, 0.08, 0.03, 0.05, 0.03);
    s.lineTo(-0.05, 0.03);
    ext(b, body, s, 0.024, 0.008, 0, 0.06, 0, 0, 0, 0);
    const big = c === 0x1c1c20;
    if (big) {
      b.box(body, 0, 0.04, 0, 0.26, 0.06, 0.14);
      b.cyl(steel(), -0.07, 0.07, 0, 0.005, 0.005, 0.05, 10);
      b.geo(new THREE.SphereGeometry(0.018, 16, 12), m(0xd82020, 0.3), -0.07, 0.125, 0);
      for (let i = 0; i < 6; i++) b.cyl(m([0xd82020, 0x2050d8, 0xf0c020][i % 3], 0.3), 0.02 + (i % 3) * 0.03, 0.07, (i < 3 ? -0.015 : 0.02), 0.011, 0.011, 0.008, 18);
      return 0.04;
    }
    const pad = dark();
    b.box(pad, -0.045, 0.065, 0.017, 0.024, 0.008, 0.004);
    b.box(pad, -0.045, 0.065, 0.017, 0.008, 0.024, 0.004);
    const btnC = [0x3ad85a, 0xe83a3a, 0x3a8ae8, 0xf0c020];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2;
      b.geo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 14), m(btnC[i], 0.3), 0.045 + Math.cos(a) * 0.011, 0.065 + Math.sin(a) * 0.011, 0.016, PI / 2, 0, 0);
    }
    if (c !== 0x9a9aa0)
      for (const x of [-0.022, 0.022]) {
        b.geo(new THREE.CylinderGeometry(0.008, 0.009, 0.008, 16), dark(), x, 0.042, 0.018, PI / 2, 0, 0);
        b.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 16), rubber(), x, 0.042, 0.022, PI / 2, 0, 0);
      }
    for (const x of [-0.008, 0.008]) b.box(m(0x555555, 0.4), x, 0.075, 0.015, 0.008, 0.003, 0.003);
    for (const x of [-0.05, 0.05]) rbox(b, dark(), x, 0.092, 0, 0.03, 0.01, 0.02, 0.004);
    tube(b, dark(), [[0, 0.092], [0, 0.13, -0.02], [0.03, 0.17, -0.03]], 0.003, 10);
    return 0.03;
  },
  headphones(b, c) {
    const mt = m(c, 0.35);
    const pad = fabricMat(c === 0xf0f0ee ? 0xd8d8d4 : 0x1a1a1c);
    const pts: number[][] = [];
    for (let i = 0; i <= 16; i++) {
      const a = PI * (i / 16);
      pts.push([Math.cos(a) * 0.085, 0.07 + Math.sin(a) * 0.1]);
    }
    tube(b, mt, pts, 0.008, 32);
    const inner = pts.slice(3, 14).map((p) => [p[0] * 0.92, p[1] - 0.01]);
    tube(b, pad, inner, 0.009, 16);
    for (const s of [-1, 1]) {
      b.rod(steel(), V(s * 0.085, 0.07), V(s * 0.085, 0.04), 0.003, 8);
      b.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 28), mt, s * 0.09, 0.03, 0, 0, 0, PI / 2);
      b.geo(new THREE.TorusGeometry(0.036, 0.013, 10, 28), pad, s * 0.07, 0.03, 0, 0, PI / 2, 0);
      b.geo(new THREE.CircleGeometry(0.03, 24), m(0x0a0a0a, 0.9), s * 0.072, 0.03, 0, 0, (-s * PI) / 2, 0);
      b.geo(new THREE.CircleGeometry(0.02, 20), m(c === 0x58b85a ? 0x58f08a : shade(c, 0.7), 0.3, 0.4), s * 0.1055, 0.03, 0, 0, (s * PI) / 2, 0);
    }
    if (c === 0x58b85a) tube(b, mt, [[-0.1, 0.02, 0.02], [-0.11, 0.0, 0.05], [-0.08, -0.01, 0.08]], 0.004, 10);
    return 0.17;
  },
  lantern(b, c) {
    if (c === 0xd8382c) {
      const paper = solid(0xe8382c, 0.8, 0, { emissive: new THREE.Color(0xff6020), emissiveIntensity: 0.35, side: THREE.DoubleSide });
      b.geo(LG([[0.03, 0.02], [0.06, 0.04], [0.075, 0.1], [0.07, 0.16], [0.05, 0.19], [0.03, 0.2]], 24), paper, 0, 0, 0);
      for (let i = 0; i < 9; i++) {
        const y = 0.035 + i * 0.019;
        const r = 0.03 + Math.sin(((y - 0.02) / 0.18) * PI) * 0.046;
        b.geo(new THREE.TorusGeometry(r, 0.0012, 4, 28), m(0x2a1a14, 0.8), 0, y, 0, PI / 2, 0, 0);
      }
      for (const y of [0.012, 0.2]) b.cyl(m(0x1a1a1a, 0.5), 0, y, 0, 0.032, 0.032, 0.014, 20);
      b.box(lab('#e8382c', '#1a1a1a', '祭', 64, 64), 0, 0.11, 0.075, 0.05, 0.05, 0.001);
      tube(b, m(0x2a1a14, 0.8), [[0, 0.21], [0, 0.26], [0, 0.3]], 0.003, 4);
      return 0.3;
    }
    const body = m(c, 0.4, 0.3);
    b.geo(LG([[0, 0], [0.05, 0], [0.055, 0.01], [0.05, 0.035], [0.035, 0.04], [0, 0.04]], 24), body, 0, 0, 0);
    const light = solid(0xfff0c0, 0.2, 0, { emissive: new THREE.Color(0xffc860), emissiveIntensity: 1.2 });
    b.geo(LG([[0, 0.04], [0.035, 0.045], [0.04, 0.09], [0.035, 0.135], [0, 0.14]], 20), glass(0xfff8e0, 0.45), 0, 0, 0);
    b.geo(new THREE.SphereGeometry(0.014, 12, 10), light, 0, 0.09, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      b.rod(body, V(Math.cos(a) * 0.042, 0.04, Math.sin(a) * 0.042), V(Math.cos(a) * 0.036, 0.14, Math.sin(a) * 0.036), 0.0035, 6);
    }
    b.geo(LG([[0, 0.138], [0.045, 0.138], [0.04, 0.16], [0.012, 0.175], [0, 0.175]], 20), body, 0, 0, 0);
    tube(b, steel(), [[-0.03, 0.15], [-0.03, 0.2], [0, 0.23], [0.03, 0.2], [0.03, 0.15]], 0.0025, 20);
    b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 12), m(0x222222, 0.6), 0.054, 0.02, 0, 0, 0, PI / 2);
    return 0.23;
  },
  cooler(b, c) {
    const body = m(c, 0.4);
    const W = 0.36,
      H = 0.22,
      D = 0.24;
    rbox(b, body, 0, H / 2, 0, W, H, D, 0.03);
    rbox(b, white(), 0, H + 0.022, 0, W + 0.01, 0.045, D + 0.01, 0.02);
    b.box(m(shade(c, 0.75), 0.5), 0, H - 0.01, D / 2 + 0.004, W - 0.04, 0.01, 0.003);
    for (const s of [-1, 1]) {
      rbox(b, m(0x2a2a30, 0.5), s * (W / 2 + 0.006), H * 0.7, 0, 0.012, 0.03, 0.06, 0.005);
    }
    tube(b, m(0x2a2a30, 0.5), [[-W / 2 - 0.012, H * 0.7], [-W / 2 - 0.02, H + 0.08], [0, H + 0.12], [W / 2 + 0.02, H + 0.08], [W / 2 + 0.012, H * 0.7]], 0.008, 32);
    rbox(b, m(0x2a2a30, 0.5), 0, H + 0.12, 0, 0.1, 0.022, 0.024, 0.01);
    b.box(m(0xe8e8e8, 0.4), 0.12, H + 0.046, 0, 0.06, 0.004, 0.04);
    b.box(lab('#' + c.toString(16).padStart(6, '0'), '#ffffff', 'COOLER', 256, 64), 0, H * 0.45, D / 2 + 0.0005, 0.18, 0.04, 0.001);
    return H + 0.12;
  },
  piggybank(b, c) {
    const mt = m(c, 0.25, c === 0xd8a820 ? 0.9 : 0);
    const body = new THREE.SphereGeometry(0.07, 26, 18);
    body.scale(1.25, 1, 1);
    b.geo(body, mt, 0, 0.08, 0);
    b.geo(LG([[0, 0], [0.028, 0], [0.03, 0.02], [0, 0.022]], 18), mt, 0.085, 0.08, 0, 0, 0, -PI / 2);
    for (const s of [-1, 1]) b.geo(new THREE.CircleGeometry(0.0045, 10), m(0x2a1a1a, 0.8), 0.1075, 0.08 + 0.002, s * 0.01, 0, PI / 2, 0);
    for (const x of [-0.05, 0.045]) for (const z of [-0.035, 0.035]) b.cyl(mt, x, 0, z, 0.018, 0.016, 0.03, 14);
    for (const s of [-1, 1]) {
      b.geo(new THREE.ConeGeometry(0.02, 0.035, 3), mt, 0.05, 0.145, s * 0.035, s * 0.3, 0, -0.3);
      b.geo(new THREE.SphereGeometry(0.0065, 10, 8), m(0x0a0a0a, 0.1), 0.083, 0.11, s * 0.03);
    }
    b.box(m(0x1a1a1a, 0.9), -0.005, 0.15, 0, 0.04, 0.003, 0.006);
    tube(b, mt, [[-0.088, 0.09], [-0.105, 0.1, 0.01], [-0.1, 0.115, -0.01], [-0.11, 0.12, 0]], 0.004, 12);
    b.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 20), m(0xe8c040, 0.2, 1), -0.005, 0.155, 0, 0, 0, PI / 2.2);
    return 0.08;
  },
  daruma(b, c) {
    const mt = m(c, 0.25, c === 0xd8a820 ? 0.85 : 0);
    const body = new THREE.SphereGeometry(0.08, 28, 20);
    body.scale(1, 1.12, 0.95);
    b.geo(body, mt, 0, 0.09, 0);
    const face = new THREE.SphereGeometry(0.081, 24, 16, -PI * 0.3, PI * 0.6, PI * 0.18, PI * 0.36);
    face.scale(1, 1.12, 0.95);
    b.geo(face, m(0xf8eedc, 0.4), 0, 0.093, 0, 0, PI, 0);
    for (const s of [-1, 1]) {
      b.geo(new THREE.CircleGeometry(0.012, 18), m(0xffffff, 0.3), 0.0775, 0.122, s * 0.02, 0, PI / 2, 0);
      if (s < 0) b.geo(new THREE.CircleGeometry(0.007, 14), m(0x0a0a0a, 0.2), 0.078, 0.122, s * 0.02, 0, PI / 2, 0);
      tube(b, m(0x1a1a1a, 0.6), [[0.074, 0.142, s * 0.006], [0.07, 0.148, s * 0.022], [0.066, 0.143, s * 0.036]], 0.0025, 8);
      tube(b, m(0x1a1a1a, 0.6), [[0.077, 0.1, s * 0.006], [0.074, 0.094, s * 0.022], [0.068, 0.084, s * 0.036]], 0.002, 8);
    }
    b.geo(new THREE.CircleGeometry(0.005, 10), m(0xd82020, 0.4), 0.0808, 0.108, 0, 0, PI / 2, 0);
    const gold = m(0xe8c040, 0.3, 0.8);
    b.geo(new THREE.TorusGeometry(0.05, 0.003, 6, 30, PI * 1.2), gold, 0.0, 0.075, 0, PI / 2, 0, PI * 0.9);
    b.box(lab('#' + c.toString(16).padStart(6, '0'), '#e8c040', '福', 64, 64), 0.071, 0.042, 0, 0.001, 0.04, 0.04);
    return 0.08;
  },
  maneki(b, c) {
    const mt = m(c, 0.25, c === 0xd8a820 ? 0.85 : 0);
    const body = new THREE.SphereGeometry(0.06, 22, 16);
    body.scale(0.95, 1.2, 0.85);
    b.geo(body, mt, 0, 0.07, 0);
    b.geo(new THREE.SphereGeometry(0.055, 22, 16), mt, 0, 0.17, 0);
    for (const s of [-1, 1]) {
      b.geo(new THREE.ConeGeometry(0.02, 0.035, 4), mt, s * 0.032, 0.225, 0, 0, PI / 4, s * -0.3);
      b.geo(new THREE.ConeGeometry(0.012, 0.02, 4), m(0xf0a0b0, 0.5), s * 0.032, 0.222, 0.006, 0, PI / 4, s * -0.3);
      tube(b, m(0x1a1a1a, 0.5), [[s * 0.034, 0.177, 0.05], [s * 0.022, 0.183, 0.054], [s * 0.01, 0.177, 0.055]], 0.0022, 8);
      for (let k = 0; k < 3; k++) b.rod(m(0x2a2a2a, 0.5), V(s * 0.025, 0.162 + k * 0.006, 0.05), V(s * 0.065, 0.16 + k * 0.012, 0.04), 0.0008, 3);
    }
    b.geo(new THREE.SphereGeometry(0.006, 8, 6), m(0xf08aa0, 0.4), 0, 0.165, 0.055);
    b.geo(new THREE.CapsuleGeometry(0.016, 0.06, 4, 10), mt, 0.05, 0.2, 0.01, 0, 0, -0.2);
    b.geo(new THREE.SphereGeometry(0.02, 12, 10), mt, 0.058, 0.24, 0.012);
    b.geo(new THREE.CapsuleGeometry(0.015, 0.04, 4, 10), mt, -0.03, 0.06, 0.045, PI / 2.5, 0, 0);
    b.geo(new THREE.TorusGeometry(0.045, 0.006, 8, 24, PI), m(0xd82020, 0.4), 0, 0.13, 0, PI / 2 + 0.3, 0, PI);
    b.geo(new THREE.SphereGeometry(0.013, 14, 10), m(0xe8c040, 0.2, 0.9), 0, 0.115, 0.052);
    const coin = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 6);
    coin.scale(0.8, 1, 1.3);
    b.geo(coin, m(0xe8c040, 0.2, 0.9), 0.02, 0.07, 0.055, PI / 2, 0, 0);
    b.box(lab('#e8c040', '#d82020', '千万両', 128, 64), 0.02, 0.07, 0.0587, 0.04, 0.025, 0.0005);
    return 0.08;
  },
  kendama(b, c) {
    const wood = woodM(0xe8d0a0);
    b.geo(LG([[0, 0], [0.009, 0], [0.011, 0.012], [0.009, 0.1], [0.01, 0.11], [0, 0.115]], 16), wood, 0, 0, 0);
    b.geo(LG([[0, 0], [0.016, 0], [0.012, 0.03], [0.003, 0.05], [0, 0.052]], 14), wood, 0, 0.1, 0);
    const cup = LG([[0.005, 0], [0.025, -0.004], [0.032, 0.008], [0.03, 0.012], [0.02, 0.004], [0, 0.004]], 20);
    b.geo(cup, wood, 0, 0.11, 0, 0, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.018, 0.016, 0.07, 16), wood, 0, 0.115, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) b.geo(LG([[0, 0], [0.026, 0], [0.024, 0.01], [0.012, 0.012], [0, 0.012]], 18), wood, s * 0.035, 0.115, 0, 0, 0, (-s * PI) / 2);
    const ball = m(c, 0.25);
    b.geo(new THREE.SphereGeometry(0.03, 24, 18), ball, 0.04, 0.2, 0.03);
    b.geo(new THREE.CircleGeometry(0.006, 12), m(0x1a1a1a, 0.6), 0.04, 0.17, 0.03, PI / 2, 0, 0);
    b.geo(new THREE.TorusGeometry(0.0305, 0.002, 6, 30), m(0xf8f8f0, 0.4), 0.04, 0.2, 0.03, PI / 2, 0, 0);
    tube(b, m(0xf0f0f0, 0.9), [[0, 0.115, 0.018], [0.02, 0.15, 0.03], [0.04, 0.175, 0.03]], 0.001, 10);
    return 0.05;
  },
  cone(b, c) {
    const mt = m(c, 0.55);
    const H = 0.45;
    b.geo(LG([[0.12, 0.02], [0.03, H - 0.01], [0.022, H], [0, H]], 28), mt, 0, 0, 0);
    for (const y of [0.15, 0.28]) {
      const r0 = 0.12 - (y / H) * 0.09;
      const h = 0.06;
      b.geo(new THREE.CylinderGeometry(r0 - (h / H) * 0.09 + 0.0012, r0 + 0.0012, h, 28, 1, true), m(0xf4f4f4, 0.25, 0, true), 0, y + h / 2, 0);
    }
    const base = new THREE.Shape();
    base.moveTo(-0.15, -0.15);
    base.lineTo(0.15, -0.15);
    base.lineTo(0.15, 0.15);
    base.lineTo(-0.15, 0.15);
    base.lineTo(-0.15, -0.15);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.11, 0, PI * 2, true);
    base.holes.push(hole);
    ext(b, m(shade(c, 0.55), 0.8), base, 0.024, 0.004, 0, 0.012, 0, PI / 2, 0, 0);
    return 0.36;
  },
};
