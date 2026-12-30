import * as THREE from 'three';
import { Builder } from './builder';
import { solid, fabricMat, labelMat, tmat } from './textures';
import type { ItemDef } from './data';
import { MODELS2 } from './props2';
import { MODELS3 } from './props3';
import { BIWA_MODELS } from './biwa';
import { getItemAsset } from './assets';

type Fn = (b: Builder, c: number) => number; // 戻り値 = 握り位置(Y)
const PI = Math.PI;
const m = (c: number, r = 0.5, mt = 0, ds = false) => solid(c, r, mt, ds ? { side: THREE.DoubleSide } : {});
const LG = (pts: number[][], seg = 24) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(p[0], p[1])),
    seg,
  );
const dark = () => m(0x16161a, 0.8);
const steel = () => m(0xc4c9cd, 0.28, 0.95);
const chrome = () => m(0xe2e6ea, 0.12, 1);
const rubber = () => m(0x1b1b1d, 0.95);
const woodM = (t = 0xffffff) => tmat('wood', 0.7, 0, t);

function tube(b: Builder, mat: THREE.Material, pts: number[][], r: number, seg = 24, closed = false) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)),
    closed,
  );
  b.add(new THREE.TubeGeometry(curve, seg, r, 8, closed), mat);
}
function ext(b: Builder, mat: THREE.Material, s: THREE.Shape, depth: number, bev = 0.002, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 10 });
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
const lcache = new Map<string, THREE.MeshStandardMaterial>();
function lab(key: string, bg: string, fg: string, text: string, w = 256, h = 128) {
  const k = key + bg + fg + text;
  let l = lcache.get(k);
  if (!l) {
    l = labelMat(w, h, (g, W, H) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.fillStyle = fg;
      g.fillRect(0, H * 0.08, W, H * 0.06);
      g.fillRect(0, H * 0.86, W, H * 0.06);
      g.font = `900 ${H * 0.4}px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2);
    });
    lcache.set(k, l);
  }
  return l;
}
/** ラベル付き円筒 */
function band(b: Builder, mat: THREE.Material, r: number, y: number, h: number) {
  b.geo(new THREE.CylinderGeometry(r, r, h, 24, 1, true), mat, 0, y + h / 2, 0);
}
/** ボトル系 */
function bottle(b: Builder, c: number, prof: number[][], capC: number, label: string, text: string, labelY: number, labelH: number, glass = false, ox = 0) {
  const mat = glass ? m(c, 0.05, 0.1, true) : m(c, 0.25, 0, true);
  if (glass) (mat as THREE.MeshStandardMaterial).transparent = true, ((mat as THREE.MeshStandardMaterial).opacity = 0.78);
  b.geo(LG(prof), mat, ox, 0, 0);
  const top = prof[prof.length - 1];
  b.cyl(m(capC, 0.4), ox, top[1] - 0.004, 0, top[0] * 1.05, top[0] * 1.05, 0.03, 16);
  const r = prof.reduce((a, p) => (Math.abs(p[1] - labelY) < 0.05 ? Math.max(a, p[0]) : a), 0.03);
  band(b, lab(label, label, '#ffffff', text), r + 0.002, labelY, labelH);
}

const MODELS: Record<string, Fn> = {
  pan(b, c) {
    const metal = m(c, 0.35, 0.8, true);
    b.cyl(rubber(), 0, 0, 0, 0.019, 0.022, 0.2, 14);
    b.cyl(m(0x333333, 0.5, 0.6), 0, 0.2, 0, 0.012, 0.019, 0.03, 10);
    b.rod(steel(), new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.34, 0), 0.009);
    b.cyl(steel(), 0, 0.32, 0, 0.01, 0.01, 0.03, 8);
    b.geo(LG([[0, 0], [0.095, 0], [0.13, 0.012], [0.15, 0.05], [0.158, 0.056], [0.152, 0.056], [0.14, 0.022], [0.1, 0.008], [0, 0.008]], 32), metal, 0, 0.5, 0, PI / 2, 0, 0);
    b.geo(new THREE.TorusGeometry(0.155, 0.004, 6, 32), steel(), 0, 0.5, 0.056);
    b.geo(new THREE.TorusGeometry(0.012, 0.004, 6, 10), steel(), 0, 0.006, 0);
    return 0.1;
  },
  pot(b, c) {
    const mt = m(c, 0.3, 0.7, true);
    b.geo(LG([[0, 0], [0.12, 0], [0.135, 0.01], [0.14, 0.02], [0.14, 0.15], [0.145, 0.155], [0.138, 0.156], [0.132, 0.14], [0.132, 0.02], [0, 0.012]]), mt, 0, 0.0, 0);
    for (const s of [-1, 1]) {
      b.box(m(0x1a1a1a, 0.7), s * 0.18, 0.12, 0, 0.07, 0.016, 0.03);
      b.box(steel(), s * 0.145, 0.12, 0, 0.02, 0.012, 0.025);
    }
    b.geo(LG([[0, 0.15], [0.14, 0.15], [0.145, 0.155], [0.12, 0.17], [0.03, 0.185], [0.03, 0.2], [0.012, 0.2], [0, 0.19]]), mt, 0, 0, 0);
    return 0.12;
  },
  kettle(b, c) {
    const mt = m(c, 0.3, 0.75, true);
    b.geo(LG([[0, 0], [0.11, 0], [0.135, 0.02], [0.14, 0.07], [0.12, 0.13], [0.09, 0.15], [0.05, 0.155], [0, 0.155]]), mt, 0, 0, 0);
    b.geo(LG([[0.045, 0.15], [0.05, 0.168], [0.02, 0.18], [0, 0.18]]), steel(), 0, 0.0, 0);
    b.cyl(dark(), 0, 0.178, 0, 0.012, 0.016, 0.02, 10);
    tube(b, mt, [[0.13, 0.04], [0.19, 0.08], [0.215, 0.12], [0.2, 0.145]], 0.011, 8);
    tube(b, mt, [[-0.1, 0.1, 0], [-0.17, 0.16, 0], [-0.1, 0.19, 0]], 0.006, 10);
    tube(b, dark(), [[-0.08, 0.17, 0], [0, 0.25, 0], [0.08, 0.17, 0]], 0.011, 18);
    return 0.25;
  },
  teapot(b, c) {
    const mt = m(c, 0.35, c === 0x232326 ? 0.7 : 0.05, true);
    b.geo(LG([[0, 0], [0.07, 0], [0.1, 0.03], [0.11, 0.07], [0.09, 0.11], [0.05, 0.125], [0, 0.125]]), mt, 0, 0, 0);
    b.geo(LG([[0.04, 0.12], [0.045, 0.135], [0.01, 0.145], [0, 0.145]]), mt, 0, 0, 0);
    tube(b, mt, [[0.09, 0.04], [0.13, 0.07], [0.15, 0.1]], 0.012, 8);
    tube(b, dark(), [[-0.085, 0.1], [-0.15, 0.1], [-0.13, 0.04], [-0.095, 0.03]], 0.009, 12);
    return 0.12;
  },
  mug(b, c) {
    const mt = m(c, 0.2, 0.05, true);
    b.geo(LG([[0, 0], [0.04, 0], [0.045, 0.004], [0.045, 0.1], [0.042, 0.1], [0.04, 0.008], [0, 0.006]]), mt, 0, 0, 0);
    b.geo(new THREE.TorusGeometry(0.028, 0.007, 8, 14, PI * 1.2), mt, 0.045, 0.055, 0, 0, 0, -PI * 0.6);
    return 0.05;
  },
  plate(b, c) {
    b.geo(LG([[0, 0.004], [0.06, 0.004], [0.075, 0.015], [0.115, 0.027], [0.117, 0.03], [0.113, 0.03], [0.07, 0.016], [0.06, 0.008], [0, 0.008]]), m(c, 0.15, 0, true), 0, 0.15, 0, PI / 2, 0, 0, 1.4);
    return 0.15;
  },
  bowl(b, c) {
    b.geo(LG([[0, 0], [0.035, 0], [0.04, 0.012], [0.08, 0.04], [0.1, 0.08], [0.098, 0.082], [0.076, 0.045], [0.036, 0.016], [0, 0.012]], 28), m(c, 0.2, c === 0xc4c8cb ? 0.9 : 0, true), 0, 0.08, 0, PI, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 10), rubber(), 0, 0.02, 0);
    return 0.02;
  },
  ladle(b, c) {
    const mt = m(c, 0.3, 0.8, true);
    b.cyl(mt, 0, 0, 0, 0.007, 0.01, 0.3, 8);
    tube(b, mt, [[0, 0.3, 0], [0, 0.34, 0.02], [0, 0.34, 0.07]], 0.007, 8);
    b.geo(LG([[0, 0], [0.04, 0.005], [0.06, 0.03], [0.055, 0.032], [0.036, 0.012], [0, 0.008]]), mt, 0, 0.34, 0.12, PI / 2, 0, 0);
    return 0.12;
  },
  rollpin(b, c) {
    const w = m(c, 0.5);
    b.cyl(w, 0, 0.0, 0, 0.012, 0.012, 0.08, 8);
    b.geo(LG([[0, 0.08], [0.03, 0.08], [0.036, 0.1], [0.038, 0.22], [0.036, 0.3], [0.03, 0.31], [0, 0.31]]), w, 0, 0, 0);
    b.cyl(w, 0, 0.31, 0, 0.012, 0.012, 0.08, 8);
    return 0.04;
  },
  cutboard(b, c) {
    const w = m(c, 0.55);
    ext(b, w, rrect(0.36, 0.24, 0.03), 0.02, 0.004, 0, 0.12, 0, PI / 2, 0, 0);
    b.geo(new THREE.TorusGeometry(0.014, 0.004, 6, 12), dark(), 0, 0.12, 0.1, PI / 2);
    return 0.12;
  },
  lid(b, c) {
    b.geo(LG([[0, 0.06], [0.1, 0.045], [0.15, 0.02], [0.155, 0.0], [0.15, 0.0], [0.145, 0.018], [0.1, 0.04], [0, 0.055]], 28), m(c, 0.2, c === 0xbfe0ea ? 0 : 0.9, true), 0, 0.2, 0, 0, 0, 0, 1);
    b.cyl(rubber(), 0, 0.255, 0, 0.012, 0.018, 0.035, 10);
    b.cyl(steel(), 0, 0.2, 0, 0.004, 0.004, 0.06, 6);
    b.cyl(rubber(), 0, 0, 0, 0.012, 0.012, 0.2, 8);
    return 0.1;
  },
  spatula(b, c) {
    b.cyl(m(c === 0xc79a62 ? 0xc79a62 : 0x2a2a2e, 0.5), 0, 0, 0, 0.011, 0.014, 0.2, 10);
    tube(b, steel(), [[0, 0.2, 0], [0, 0.26, 0.02], [0, 0.28, 0.05]], 0.006, 8);
    const s = new THREE.Shape();
    s.moveTo(-0.045, 0);
    s.lineTo(0.045, 0);
    s.lineTo(0.05, 0.1);
    s.lineTo(-0.05, 0.1);
    ext(b, m(c, 0.4, 0, true), s, 0.004, 0.001, 0, 0.28, 0.06, PI / 2.4);
    return 0.1;
  },
  thermos(b, c) {
    b.geo(LG([[0, 0], [0.05, 0], [0.058, 0.01], [0.06, 0.03], [0.06, 0.24], [0.052, 0.26], [0.045, 0.265], [0, 0.265]]), m(c, 0.25, 0.85, true), 0, 0, 0);
    b.cyl(rubber(), 0, 0.005, 0, 0.056, 0.056, 0.03, 16);
    b.cyl(m(0x2a2a2e, 0.5), 0, 0.265, 0, 0.043, 0.047, 0.05, 16);
    b.cyl(m(0xc83a2a, 0.5), 0, 0.31, 0, 0.03, 0.043, 0.02, 16);
    tube(b, rubber(), [[0.045, 0.28, 0], [0.09, 0.26, 0], [0.09, 0.14, 0], [0.06, 0.12, 0]], 0.007, 12);
    return 0.12;
  },
  petbottle(b, c) {
    const prof = [[0, 0], [0.025, 0], [0.034, 0.005], [0.036, 0.02], [0.033, 0.03], [0.036, 0.04], [0.036, 0.13], [0.033, 0.14], [0.036, 0.15], [0.036, 0.2], [0.03, 0.235], [0.014, 0.25], [0.012, 0.265]];
    bottle(b, 0xd8eef7, prof, c, '#' + c.toString(16).padStart(6, '0'), 'お茶', 0.075, 0.07, true);
    b.cyl(m(c, 0.2, 0, true), 0, 0.02, 0, 0.034, 0.034, 0.12, 20);
    return 0.12;
  },
  winebottle(b, c) {
    b.geo(LG([[0, 0], [0.03, 0], [0.037, 0.008], [0.038, 0.03], [0.038, 0.17], [0.034, 0.21], [0.018, 0.25], [0.014, 0.3], [0.015, 0.33], [0.017, 0.335], [0.017, 0.345], [0, 0.345]]), m(c, 0.05, 0.1, true), 0, 0, 0);
    b.cyl(m(0x1c1c1c, 0.6), 0, 0.29, 0, 0.0185, 0.0185, 0.06, 12);
    band(b, lab('wine', '#e8dcc0', '#7a1a2a', 'VINO'), 0.0385, 0.07, 0.1);
    return 0.12;
  },
  carton(b, c) {
    b.bx(m(c, 0.5), -0.035, 0, -0.035, 0.035, 0.19, 0.035);
    const roof = new THREE.BufferGeometry();
    const v = [-0.035, 0.19, -0.035, 0.035, 0.19, -0.035, 0.035, 0.19, 0.035, -0.035, 0.19, 0.035, -0.035, 0.24, 0, 0.035, 0.24, 0];
    const idx = [0, 3, 4, 1, 5, 2, 3, 2, 5, 3, 5, 4, 0, 4, 5, 0, 5, 1];
    roof.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    roof.setIndex(idx);
    roof.computeVertexNormals();
    b.add(roof, m(c, 0.5, 0, true));
    b.box(lab('milk', '#' + c.toString(16).padStart(6, '0'), '#2a5ab0', 'ミルク'), 0, 0.09, 0.0355, 0.065, 0.12, 0.002);
    b.box(m(0xe8e8e8, 0.5), 0, 0.235, 0, 0.07, 0.004, 0.008);
    return 0.1;
  },
  can(b, c) {
    b.geo(LG([[0, 0], [0.03, 0], [0.033, 0.003], [0.033, 0.003], [0.033, 0.097], [0.03, 0.1], [0, 0.1]]), m(0xcfd3d6, 0.2, 0.95), 0, 0, 0);
    band(b, lab('can', '#' + c.toString(16).padStart(6, '0'), '#f4f4f4', 'COFFEE'), 0.0335, 0.012, 0.076);
    b.geo(new THREE.TorusGeometry(0.01, 0.002, 6, 12), steel(), 0, 0.101, 0.0, PI / 2);
    return 0.05;
  },
  ricecooker(b, c) {
    b.geo(LG([[0, 0], [0.15, 0], [0.175, 0.02], [0.18, 0.1], [0.17, 0.17], [0.13, 0.22], [0.06, 0.245], [0, 0.25]], 28), m(c, 0.3, 0.1), 0, 0.0, 0);
    b.box(m(0x2a2a30, 0.4), 0, 0.09, 0.17, 0.1, 0.07, 0.02);
    b.box(m(0x58d8a8, 0.3), 0, 0.09, 0.182, 0.06, 0.02, 0.003);
    tube(b, rubber(), [[-0.07, 0.24, 0], [0, 0.3, 0], [0.07, 0.24, 0]], 0.012, 12);
    return 0.28;
  },
  broom(b, c) {
    b.cyl(woodM(), 0, 0, 0, 0.012, 0.012, 1.0, 8);
    b.geo(LG([[0, 0], [0.04, 0.01], [0.06, 0.1], [0.075, 0.28], [0.07, 0.3], [0, 0.3]], 12), m(c, 0.9), 0, -0.3, 0, 0, 0, 0, 1);
    b.cyl(m(0x3a2a1a, 0.7), 0, 0.0, 0, 0.032, 0.04, 0.05, 12);
    b.cyl(m(0xd8382c, 0.6), 0, -0.02, 0, 0.045, 0.045, 0.012, 12);
    return 0.5;
  },
  mop(b, c) {
    b.cyl(m(0xc8ccd0, 0.3, 0.8), 0, 0, 0, 0.011, 0.011, 1.0, 8);
    const sm = m(c, 0.95);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2;
      tube(b, sm, [[Math.cos(a) * 0.02, 0.0, Math.sin(a) * 0.02], [Math.cos(a) * 0.06, -0.08, Math.sin(a) * 0.06], [Math.cos(a) * 0.08, -0.22, Math.sin(a) * 0.08]], 0.007, 6);
    }
    b.cyl(m(0x2a2a2e, 0.5), 0, -0.01, 0, 0.04, 0.045, 0.05, 12);
    return 0.5;
  },
  plunger(b, c) {
    b.cyl(woodM(), 0, 0, 0, 0.013, 0.013, 0.45, 8);
    b.geo(LG([[0, 0], [0.012, 0.01], [0.04, 0.03], [0.075, 0.015], [0.08, 0.0], [0.076, 0.0], [0.07, 0.008], [0.036, 0.022], [0, 0.0]]), m(c, 0.4, 0, true), 0, 0.0, 0, PI, 0, 0, 1);
    b.cyl(m(c, 0.4), 0, -0.01, 0, 0.02, 0.015, 0.05, 10);
    b.geo(LG([[0, 0], [0.04, 0.0], [0.06, 0.03], [0.07, 0.07], [0.08, 0.075], [0.081, 0.08], [0.075, 0.08], [0, 0.04]]), m(c, 0.4, 0, true), 0, -0.1, 0);
    return 0.3;
  },
  bucket(b, c) {
    b.geo(LG([[0, 0], [0.085, 0], [0.1, 0.01], [0.135, 0.26], [0.138, 0.265], [0.13, 0.265], [0.096, 0.02], [0, 0.015]], 28), m(c, 0.35, c === 0xb9bec2 ? 0.8 : 0, true), 0, 0, 0);
    tube(b, steel(), [[-0.138, 0.25, 0], [-0.12, 0.38, 0], [0, 0.44, 0], [0.12, 0.38, 0], [0.138, 0.25, 0]], 0.006, 20);
    b.cyl(m(0x1b4a98, 0.2, 0, true), 0, 0.2, 0, 0.12, 0.12, 0.0, 16);
    b.cyl(m(0x2a6ab8, 0.05, 0.3), 0, 0.225, 0, 0.118, 0.118, 0.002, 20);
    b.cyl(rubber(), 0, 0.42, 0, 0.012, 0.012, 0.06, 8);
    return 0.4;
  },
  dustpan(b, c) {
    const s = new THREE.Shape();
    s.moveTo(-0.14, 0);
    s.lineTo(0.14, 0);
    s.lineTo(0.12, 0.23);
    s.quadraticCurveTo(0, 0.26, -0.12, 0.23);
    ext(b, m(c, 0.4, c === 0xb9bec2 ? 0.7 : 0, true), s, 0.006, 0.003, 0, 0.1, 0.0, -PI / 2.2);
    b.box(m(c, 0.4), 0, 0.14, -0.13, 0.28, 0.04, 0.008);
    tube(b, m(c, 0.4), [[0, 0.16, -0.1], [0, 0.3, -0.12], [0, 0.4, -0.12]], 0.014, 10);
    b.cyl(rubber(), 0, 0.37, -0.12, 0.016, 0.016, 0.14, 8);
    return 0.45;
  },
  duster(b, c) {
    b.cyl(woodM(), 0, 0, 0, 0.012, 0.012, 0.42, 8);
    const fm = m(c, 0.95, 0, true);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2,
        rr = 0.02 + (i % 3) * 0.01;
      tube(b, fm, [[Math.cos(a) * 0.01, 0.4, Math.sin(a) * 0.01], [Math.cos(a) * rr * 2, 0.5, Math.sin(a) * rr * 2], [Math.cos(a) * rr * 3, 0.6 - (i % 4) * 0.02, Math.sin(a) * rr * 3]], 0.004, 5);
    }
    b.cyl(m(0xd8382c, 0.6), 0, 0.4, 0, 0.02, 0.025, 0.04, 10);
    return 0.2;
  },
  spray(b, c) {
    b.geo(LG([[0, 0], [0.04, 0], [0.047, 0.01], [0.047, 0.1], [0.03, 0.15], [0.022, 0.17], [0.022, 0.19]]), m(c, 0.08, 0.05, true), 0, 0, 0);
    b.cyl(m(0xf2f2f2, 0.4), 0, 0.185, 0, 0.026, 0.026, 0.03, 12);
    b.box(m(0xf2f2f2, 0.4), 0.02, 0.23, 0, 0.1, 0.045, 0.045);
    b.cyl(m(0xf2f2f2, 0.4), 0.075, 0.23, 0, 0.012, 0.016, 0.03, 8);
    b.geo(new THREE.CylinderGeometry(0.01, 0.014, 0.05, 8), m(0xe8e8e8, 0.4), 0.085, 0.23, 0, 0, 0, PI / 2);
    b.box(m(0xd0d0d0, 0.4), -0.002, 0.185, 0.0, 0.012, 0.075, 0.03);
    tube(b, m(c, 0.2, 0, true), [[0.045, 0.2, 0], [0.065, 0.19, 0], [0.05, 0.17, 0]], 0.005, 6);
    b.rod(m(0xe8e8e8, 0.3), new THREE.Vector3(0, 0.19, 0), new THREE.Vector3(0.01, 0.01, 0), 0.003);
    band(b, lab('spray', '#' + c.toString(16).padStart(6, '0'), '#ffffff', '除菌'), 0.0475, 0.03, 0.07);
    return 0.12;
  },
  detergent(b, c) {
    b.geo(LG([[0, 0], [0.06, 0], [0.07, 0.01], [0.07, 0.17], [0.06, 0.22], [0.035, 0.245], [0.03, 0.26]], 22), m(c, 0.2, 0, true), 0, 0, 0, 0, 0, 0, 1);
    b.cyl(m(0xf2f2f2, 0.35), 0, 0.255, 0, 0.034, 0.038, 0.035, 12);
    b.cyl(m(0xf2f2f2, 0.35), 0, 0.29, 0, 0.012, 0.03, 0.04, 12);
    tube(b, m(c, 0.2), [[0.065, 0.2, 0], [0.11, 0.17, 0], [0.11, 0.1, 0], [0.07, 0.07, 0]], 0.012, 10);
    band(b, lab('det', '#f4f4f4', '#' + c.toString(16).padStart(6, '0'), '洗剤'), 0.071, 0.04, 0.1);
    return 0.12;
  },
  spraycan(b, c) {
    b.geo(LG([[0, 0], [0.03, 0], [0.033, 0.004], [0.033, 0.17], [0.03, 0.19], [0.018, 0.2], [0.016, 0.2], [0, 0.2]]), m(0xd6dadd, 0.2, 0.95), 0, 0, 0);
    b.cyl(m(c, 0.3), 0, 0.185, 0, 0.0185, 0.0185, 0.04, 14);
    b.cyl(m(c, 0.3), 0, 0.2, 0, 0.0185, 0.0165, 0.06, 14);
    b.box(m(0x151515, 0.5), 0.012, 0.248, 0, 0.026, 0.018, 0.016);
    band(b, lab('scan', '#' + c.toString(16).padStart(6, '0'), '#ffffff', 'SPRAY'), 0.0335, 0.02, 0.14);
    return 0.12;
  },
  sponge(b, c) {
    b.box(m(0xd8d0b0, 0.95), 0, 0.02, 0, 0.11, 0.04, 0.07);
    ext(b, m(c, 0.95), rrect(0.115, 0.075, 0.012), 0.025, 0.004, 0, 0.0, 0, PI / 2, 0, 0);
    b.box(m(0x3a8a4a, 0.98), 0, 0.044, 0, 0.115, 0.014, 0.075);
    return 0.02;
  },
  glove(b, c) {
    const mt = m(c, 0.35, 0, true);
    b.geo(LG([[0.0, 0], [0.045, 0], [0.05, 0.02], [0.046, 0.12], [0.0, 0.12]], 14), mt, 0, 0, 0);
    b.box(mt, 0, 0.17, 0, 0.085, 0.1, 0.03);
    for (let i = 0; i < 4; i++) b.geo(new THREE.CapsuleGeometry(0.0095, 0.07 + (i === 1 || i === 2 ? 0.015 : 0), 4, 8), mt, -0.03 + i * 0.02, 0.27 + (i === 1 || i === 2 ? 0.008 : 0), 0);
    b.geo(new THREE.CapsuleGeometry(0.01, 0.055, 4, 8), mt, 0.055, 0.2, 0, 0, 0, -0.9);
    return 0.05;
  },
  tissuebox(b, c) {
    b.box(lab('tis', '#' + c.toString(16).padStart(6, '0'), '#58a8d8', 'TISSUE'), 0, 0.045, 0, 0.24, 0.09, 0.12, {});
    b.box(m(0xf8f8f8, 0.95), 0, 0.095, 0, 0.17, 0.006, 0.01);
    const t = new THREE.Shape();
    t.moveTo(-0.05, 0);
    t.quadraticCurveTo(-0.04, 0.06, 0, 0.09);
    t.quadraticCurveTo(0.04, 0.05, 0.05, 0);
    ext(b, m(0xfdfdfd, 0.98, 0, true), t, 0.002, 0.002, 0, 0.09, 0, 0, 0.3);
    b.geo(new THREE.TorusGeometry(0.07, 0.003, 6, 20), m(0x6a8ab0, 0.5), 0, 0.091, 0, PI / 2, 0, 0, 1);
    return 0.05;
  },
  toiletroll(b, c) {
    b.geo(LG([[0.018, 0], [0.058, 0], [0.058, 0.11], [0.018, 0.11]], 24), m(c, 0.95, 0, true), 0, 0, 0);
    b.cyl(m(0xc8a878, 0.9), 0, 0.0, 0, 0.02, 0.02, 0.11, 14);
    b.geo(new THREE.RingGeometry(0.018, 0.058, 24), m(0xf0f0f0, 0.95, 0, true), 0, 0.111, 0, -PI / 2);
    b.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 24, 1, true), m(0xe8eef8, 0.9), 0, 0.055, 0);
    return 0.05;
  },
  towel(b, c) {
    const f = fabricMat(c);
    b.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 20), f, 0, 0.15, 0, 0, 0, 0);
    b.geo(new THREE.TorusGeometry(0.045, 0.012, 8, 20), f, 0, 0.3, 0, PI / 2);
    b.geo(new THREE.TorusGeometry(0.045, 0.012, 8, 20), f, 0, 0.0, 0, PI / 2);
    b.cyl(m(0xf0f0f0, 0.9), 0, 0.12, 0, 0.0605, 0.0605, 0.05, 20);
    return 0.15;
  },
  hanger(b, c) {
    const mt = c === 0xb88a58 ? woodM() : m(c, 0.35, c === 0xb9bec2 ? 0.9 : 0);
    tube(b, mt, [[-0.2, 0, 0], [-0.1, 0.09, 0], [0, 0.14, 0], [0.1, 0.09, 0], [0.2, 0, 0]], 0.006, 14);
    b.rod(mt, new THREE.Vector3(-0.2, 0, 0), new THREE.Vector3(0.2, 0, 0), 0.006);
    tube(b, steel(), [[0, 0.14, 0], [0, 0.17, 0], [0.02, 0.2, 0], [0, 0.22, 0], [-0.02, 0.2, 0]], 0.004, 10);
    return 0.0;
  },
  shovel(b, c) {
    b.cyl(woodM(), 0, 0.0, 0, 0.016, 0.016, 0.7, 8);
    tube(b, m(0x2a2a2e, 0.6), [[-0.06, 0.72, 0], [-0.06, 0.78, 0], [0.06, 0.78, 0], [0.06, 0.72, 0]], 0.012, 14);
    b.cyl(m(0x3a3a3e, 0.4, 0.6), 0, 0.64, 0, 0.022, 0.025, 0.1, 10);
    b.geo(LG([[0, 0.0], [0.07, 0.01], [0.115, 0.06], [0.12, 0.2], [0.11, 0.23], [0.1, 0.23], [0.105, 0.2], [0.1, 0.07], [0.06, 0.02], [0, 0.015]], 20, ), m(c, 0.35, 0.7, true), 0, -0.2, 0, -0.1, 0, 0, 1);
    return 0.7;
  },
  rake(b, c) {
    b.cyl(woodM(), 0, 0, 0, 0.014, 0.014, 0.9, 8);
    const mt = m(c, 0.5, 0.5);
    b.box(mt, 0, -0.01, 0, 0.3, 0.02, 0.02);
    for (let i = 0; i < 12; i++) tube(b, mt, [[-0.14 + i * 0.0255, -0.01, 0], [-0.14 + i * 0.0255, -0.08, 0.02], [-0.14 + i * 0.0255, -0.17, 0.0]], 0.004, 6);
    b.rod(mt, new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(-0.07, -0.01, 0), 0.006);
    b.rod(mt, new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.07, -0.01, 0), 0.006);
    return 0.5;
  },
  hose(b, c) {
    const mt = m(c, 0.5);
    for (let i = 0; i < 4; i++) b.geo(new THREE.TorusGeometry(0.12 - i * 0.002, 0.014, 8, 28), mt, 0, 0.015 + i * 0.027, 0, PI / 2);
    tube(b, mt, [[0.12, 0.1, 0], [0.2, 0.14, 0.05], [0.22, 0.12, 0.15]], 0.014, 10);
    b.cyl(m(0xe8c82a, 0.4), 0.22, 0.11, 0.15, 0.02, 0.025, 0.12, 10);
    b.cyl(steel(), 0.22, 0.11, 0.26, 0.012, 0.014, 0.04, 8);
    return 0.1;
  },
  wateringcan(b, c) {
    const mt = m(c, 0.4, 0.5, true);
    b.geo(LG([[0, 0], [0.1, 0], [0.12, 0.01], [0.12, 0.2], [0.115, 0.205], [0.1, 0.02], [0, 0.015]]), mt, 0, 0, 0);
    tube(b, mt, [[0.1, 0.02, 0], [0.2, 0.12, 0], [0.32, 0.26, 0]], 0.016, 12);
    b.geo(new THREE.CylinderGeometry(0.045, 0.022, 0.03, 14), mt, 0.34, 0.275, 0, 0, 0, -0.9);
    tube(b, mt, [[-0.1, 0.2, 0], [-0.18, 0.2, 0], [-0.18, 0.06, 0], [-0.11, 0.03, 0]], 0.012, 12);
    tube(b, mt, [[-0.08, 0.2, 0], [0, 0.3, 0], [0.08, 0.2, 0]], 0.008, 12);
    return 0.28;
  },
  pump(b, c) {
    b.cyl(m(c, 0.3, 0.2), 0, 0.02, 0, 0.022, 0.022, 0.5, 14);
    b.cyl(steel(), 0, 0.52, 0, 0.006, 0.006, 0.3, 8);
    b.cyl(rubber(), 0, 0.82, 0, 0.012, 0.012, 0.16, 8);
    b.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), rubber(), 0, 0.83, 0, 0, 0, PI / 2);
    b.box(m(0x2a2a2e, 0.6), 0, 0.01, 0, 0.18, 0.02, 0.06);
    tube(b, rubber(), [[0.02, 0.45, 0], [0.12, 0.4, 0], [0.12, 0.06, 0]], 0.006, 10);
    return 0.65;
  },
  paintcan(b, c) {
    const mt = m(0xc8ccd0, 0.3, 0.85);
    b.geo(LG([[0, 0], [0.075, 0], [0.078, 0.004], [0.078, 0.176], [0.074, 0.18], [0, 0.18]]), mt, 0, 0, 0);
    b.cyl(m(c, 0.35), 0, 0.18, 0, 0.082, 0.082, 0.012, 20);
    band(b, lab('paint', '#e8e8e4', '#' + c.toString(16).padStart(6, '0'), 'PAINT'), 0.079, 0.03, 0.12);
    tube(b, steel(), [[-0.078, 0.15, 0], [-0.08, 0.28, 0], [0, 0.32, 0], [0.08, 0.28, 0], [0.078, 0.15, 0]], 0.004, 16);
    b.geo(new THREE.TorusGeometry(0.04, 0.002, 6, 20), m(c, 0.1), 0, 0.195, 0, PI / 2);
    return 0.2;
  },
  extinguisher(b, c) {
    b.geo(LG([[0, 0], [0.06, 0], [0.07, 0.01], [0.07, 0.34], [0.06, 0.4], [0.03, 0.43], [0.03, 0.45]], 22), m(c, 0.25, 0.3), 0, 0, 0);
    b.cyl(m(0x1a1a1a, 0.4, 0.5), 0, 0.44, 0, 0.025, 0.03, 0.06, 12);
    b.box(m(0x1a1a1a, 0.4, 0.5), 0.02, 0.51, 0, 0.1, 0.03, 0.03);
    b.box(m(0x1a1a1a, 0.4, 0.5), 0.03, 0.495, 0.0, 0.1, 0.012, 0.03, {});
    tube(b, rubber(), [[0.035, 0.45, 0], [0.12, 0.4, 0], [0.12, 0.2, 0.0], [0.08, 0.12, 0.03]], 0.01, 14);
    b.cyl(m(0xf0f0f0, 0.4), 0.08, 0.1, 0.03, 0.015, 0.028, 0.05, 10);
    band(b, lab('ext', '#f2f2f2', '#d8201c', '消火器'), 0.0705, 0.14, 0.13);
    b.geo(new THREE.TorusGeometry(0.014, 0.002, 6, 12), steel(), 0.008, 0.5, 0.032);
    return 0.35;
  },
  flashlight(b, c) {
    const mt = m(c, 0.35, 0.6);
    b.cyl(mt, 0, 0, 0, 0.022, 0.025, 0.2, 18);
    b.cyl(m(0x1a1a1a, 0.9), 0, 0.03, 0, 0.0265, 0.0265, 0.1, 18);
    b.geo(LG([[0.022, 0.2], [0.04, 0.26], [0.042, 0.27], [0.036, 0.27], [0.02, 0.22]]), steel(), 0, 0, 0);
    b.cyl(m(0xfff4c0, 0.1, 0, false), 0, 0.268, 0, 0.034, 0.034, 0.002, 18);
    b.box(m(0xd8382c, 0.4), 0.025, 0.14, 0, 0.012, 0.02, 0.014);
    return 0.08;
  },
  battery(b, c) {
    b.geo(LG([[0, 0], [0.032, 0], [0.034, 0.004], [0.034, 0.16], [0.03, 0.165], [0, 0.165]]), m(c, 0.3, 0.3), 0, 0, 0);
    b.cyl(m(0xc8a868, 0.3, 1), 0, 0.165, 0, 0.012, 0.012, 0.012, 10);
    b.cyl(m(0x1a1a1a, 0.5), 0, 0.06, 0, 0.0345, 0.0345, 0.05, 16);
    return 0.08;
  },
  stool(b, c) {
    const mt = m(c, 0.5, 0.1);
    b.cyl(mt, 0, 0.26, 0, 0.14, 0.15, 0.04, 20);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      b.rod(mt, new THREE.Vector3(Math.cos(a) * 0.1, 0.26, Math.sin(a) * 0.1), new THREE.Vector3(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16), 0.012);
    }
    b.geo(new THREE.TorusGeometry(0.13, 0.006, 6, 20), mt, 0, 0.12, 0, PI / 2);
    return 0.26;
  },
  umbrella(b, c) {
    const cm = m(c, 0.55, 0, true);
    if (c === 0xe8f0f4) (cm as THREE.MeshStandardMaterial).transparent = true, ((cm as THREE.MeshStandardMaterial).opacity = 0.6);
    b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.85, 8), m(0x4a4e52, 0.3, 0.8), 0, 0.5, 0);
    const dome = new THREE.SphereGeometry(0.45, 24, 10, 0, PI * 2, 0, PI * 0.38);
    b.geo(dome, cm, 0, 0.35, 0, 0, 0, 0, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      tube(b, m(0x2a2a2e, 0.4, 0.7), [[0, 0.92, 0], [Math.cos(a) * 0.25, 0.82, Math.sin(a) * 0.25], [Math.cos(a) * 0.42, 0.62, Math.sin(a) * 0.42]], 0.004, 8);
    }
    b.cyl(m(0x2a2a2e, 0.4, 0.7), 0, 0.92, 0, 0.004, 0.012, 0.1, 6);
    tube(b, c === 0x1c1c20 ? rubber() : m(0x3a2a1a, 0.5), [[0, 0.04, 0], [0, -0.03, 0], [0.05, -0.1, 0], [0.1, -0.08, 0], [0.11, -0.03, 0]], 0.013, 16);
    return 0.0;
  },
  clock(b, c) {
    const mt = m(c, 0.4, 0.1);
    b.cyl(mt, 0, 0, 0, 0.12, 0.12, 0.04, 28);
    b.geo(
      new THREE.CircleGeometry(0.105, 28),
      labelMat(256, 256, (g, W, H) => {
        g.fillStyle = '#fafaf4';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#222';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * PI * 2;
          g.fillRect(W / 2 + Math.sin(a) * 100 - 4, H / 2 - Math.cos(a) * 100 - 4, 8, 8);
        }
      }),
      0, 0.0, 0.0205,
    );
    b.geo(new THREE.TorusGeometry(0.108, 0.01, 8, 28), steel(), 0, 0, 0.02);
    b.box(dark(), 0, 0.04, 0.026, 0.006, 0.08, 0.002);
    b.box(dark(), 0.03, 0.0, 0.026, 0.06, 0.004, 0.002);
    b.box(m(0xd8382c, 0.4), -0.02, -0.03, 0.027, 0.002, 0.07, 0.002);
    for (const s of [-1, 1]) b.cyl(mt, s * 0.07, -0.12, 0, 0.01, 0.014, 0.04, 8);
    return 0;
  },
  vase(b, c) {
    b.geo(LG([[0, 0], [0.06, 0], [0.09, 0.05], [0.095, 0.11], [0.06, 0.2], [0.035, 0.26], [0.04, 0.3], [0.055, 0.31], [0.052, 0.315], [0.032, 0.31], [0.03, 0.26]], 24), m(c, 0.08, 0.1, true), 0, 0, 0);
    b.geo(new THREE.TorusGeometry(0.093, 0.004, 6, 24), m(0xd8b868, 0.3, 0.8), 0, 0.11, 0, PI / 2);
    for (let i = 0; i < 3; i++) {
      tube(b, m(0x3a8a3a, 0.6), [[0, 0.25, 0], [(i - 1) * 0.04, 0.4, 0], [(i - 1) * 0.08, 0.5, 0.01]], 0.003, 6);
      b.geo(new THREE.SphereGeometry(0.03, 10, 8), m([0xe8506a, 0xf0d040, 0xf0f0f0][i], 0.6), (i - 1) * 0.08, 0.51, 0.01);
    }
    return 0.1;
  },
  pillow(b, c) {
    const g = new THREE.BoxGeometry(0.5, 0.14, 0.32, 12, 4, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.25,
        y = p.getY(i) / 0.07,
        z = p.getZ(i) / 0.16;
      const k = 1 - 0.35 * Math.pow(Math.abs(x), 3) - 0.35 * Math.pow(Math.abs(z), 3);
      p.setXYZ(i, p.getX(i) * (1 - 0.05 * z * z), y * 0.07 * (0.5 + 0.5 * Math.max(0.1, k)), p.getZ(i) * (1 - 0.06 * x * x));
    }
    g.computeVertexNormals();
    b.geo(g, fabricMat(c), 0, 0.07, 0);
    return 0.07;
  },
  cushion(b, c) {
    const g = new THREE.BoxGeometry(0.4, 0.12, 0.4, 10, 4, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.2,
        z = p.getZ(i) / 0.2;
      const k = 1 - 0.3 * Math.pow(Math.abs(x), 4) - 0.3 * Math.pow(Math.abs(z), 4);
      p.setY(i, p.getY(i) * (0.4 + 0.6 * Math.max(0, k)) * 1.3);
    }
    g.computeVertexNormals();
    b.geo(g, fabricMat(c), 0, 0.07, 0);
    b.geo(new THREE.SphereGeometry(0.012, 8, 6), m(0x222222, 0.5), 0, 0.14, 0);
    return 0.07;
  },
  plush(b, c) {
    const f = fabricMat(c);
    const s = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const g = new THREE.SphereGeometry(r, 18, 14);
      g.scale(sx, sy, sz);
      b.geo(g, f, x, y, z);
    };
    s(0.085, 0, 0.1, 0, 1, 1.1, 0.9);
    s(0.06, 0, 0.215, 0.0);
    s(0.025, -0.05, 0.265, 0, 1, 1, 0.6);
    s(0.025, 0.05, 0.265, 0, 1, 1, 0.6);
    s(0.025, 0, 0.205, 0.055, 1, 0.8, 0.8);
    b.geo(new THREE.CapsuleGeometry(0.025, 0.07, 4, 8), f, -0.1, 0.13, 0.015, 0, 0, 0.6);
    b.geo(new THREE.CapsuleGeometry(0.025, 0.07, 4, 8), f, 0.1, 0.13, 0.015, 0, 0, -0.6);
    b.geo(new THREE.CapsuleGeometry(0.03, 0.06, 4, 8), f, -0.05, 0.03, 0.04, PI / 2.4, 0, 0);
    b.geo(new THREE.CapsuleGeometry(0.03, 0.06, 4, 8), f, 0.05, 0.03, 0.04, PI / 2.4, 0, 0);
    b.geo(new THREE.SphereGeometry(0.008, 8, 6), dark(), -0.022, 0.225, 0.054);
    b.geo(new THREE.SphereGeometry(0.008, 8, 6), dark(), 0.022, 0.225, 0.054);
    b.geo(new THREE.SphereGeometry(0.01, 8, 6), dark(), 0, 0.208, 0.07);
    b.geo(new THREE.TorusGeometry(0.05, 0.007, 6, 16), m(0xd8382c, 0.6), 0, 0.17, 0, PI / 2);
    return 0.1;
  },
  slipper(b, c) {
    const f = fabricMat(c);
    const sole = new THREE.Shape();
    sole.moveTo(0, 0);
    sole.bezierCurveTo(0.05, 0, 0.055, 0.1, 0.045, 0.16);
    sole.bezierCurveTo(0.035, 0.28, -0.035, 0.28, -0.045, 0.16);
    sole.bezierCurveTo(-0.055, 0.1, -0.05, 0, 0, 0);
    ext(b, m(0x5a4a3a, 0.8), sole, 0.012, 0.004, 0, 0.01, 0, PI / 2, 0, 0);
    const up = new THREE.SphereGeometry(0.06, 14, 10, 0, PI * 2, 0, PI / 2);
    up.scale(1, 0.55, 1.1);
    b.geo(up, f, 0, 0.018, 0.19);
    return 0.1;
  },
  boot(b, c) {
    const mt = m(c, 0.35, 0, true);
    b.geo(LG([[0, 0], [0.05, 0], [0.055, 0.02], [0.05, 0.28], [0.065, 0.3], [0.065, 0.32], [0.045, 0.32], [0, 0.31]], 18), mt, 0, 0.04, 0);
    const foot = new THREE.CapsuleGeometry(0.052, 0.12, 6, 14);
    b.geo(foot, mt, 0, 0.07, 0.09, PI / 2, 0, 0);
    b.box(m(0x2a2a2a, 0.9), 0, 0.02, 0.07, 0.115, 0.04, 0.26);
    return 0.2;
  },
  fan(b, c) {
    const mt = m(c, 0.4, 0.1);
    b.geo(LG([[0, 0], [0.1, 0], [0.11, 0.015], [0.08, 0.03], [0.03, 0.04], [0, 0.04]]), mt, 0, 0, 0);
    b.cyl(mt, 0, 0.04, 0, 0.02, 0.025, 0.26, 10);
    b.cyl(mt, 0, 0.3, 0.02, 0.05, 0.05, 0.08, 14);
    b.geo(new THREE.TorusGeometry(0.14, 0.005, 6, 28), steel(), 0, 0.36, 0.09);
    b.geo(new THREE.TorusGeometry(0.14, 0.005, 6, 28), steel(), 0, 0.36, 0.045);
    b.geo(new THREE.TorusGeometry(0.08, 0.003, 6, 22), steel(), 0, 0.36, 0.09);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      b.rod(steel(), new THREE.Vector3(Math.cos(a) * 0.14, 0.36 + Math.sin(a) * 0.14, 0.09), new THREE.Vector3(Math.cos(a) * 0.14, 0.36 + Math.sin(a) * 0.14, 0.045), 0.002, 4);
      b.rod(steel(), new THREE.Vector3(0, 0.36, 0.09), new THREE.Vector3(Math.cos(a) * 0.14, 0.36 + Math.sin(a) * 0.14, 0.09), 0.0018, 4);
    }
    for (let i = 0; i < 4; i++) {
      const bl = new THREE.Shape();
      bl.moveTo(0, 0);
      bl.quadraticCurveTo(0.05, 0.06, 0.03, 0.12);
      bl.quadraticCurveTo(-0.01, 0.08, 0, 0);
      ext(b, m(0x9ac8e0, 0.3, 0, true), bl, 0.003, 0.001, 0, 0.36, 0.065, 0, 0, (i * PI) / 2);
    }
    return 0.15;
  },
  dryer(b, c) {
    const mt = m(c, 0.25, 0.05);
    b.geo(LG([[0, 0], [0.04, 0], [0.055, 0.04], [0.06, 0.14], [0.05, 0.18], [0.045, 0.2], [0.0, 0.2]]), mt, 0, 0, 0, PI / 2, 0, 0, 1);
    b.geo(LG([[0.04, 0.2], [0.05, 0.22], [0.045, 0.235], [0.04, 0.235]]), dark(), 0, 0.0, 0, PI / 2);
    b.geo(new THREE.CapsuleGeometry(0.02, 0.12, 6, 12), mt, 0, -0.09, 0.0, 0, 0, 0.1);
    b.box(dark(), 0, -0.02, 0.0, 0.03, 0.02, 0.01);
    b.geo(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 16), m(0x2a2a2e, 0.5), 0, 0.17, 0, 0, 0, PI / 2);
    return -0.09;
  },
  iron(b, c) {
    const sh = new THREE.Shape();
    sh.moveTo(-0.06, -0.12);
    sh.lineTo(0.06, -0.12);
    sh.quadraticCurveTo(0.07, 0.04, 0.0, 0.16);
    sh.quadraticCurveTo(-0.07, 0.04, -0.06, -0.12);
    ext(b, steel(), sh, 0.01, 0.003, 0, 0.0, 0, PI / 2, 0, 0);
    ext(b, m(c, 0.3), sh, 0.05, 0.01, 0, 0.0, 0, PI / 2, 0, 0, );
    b.geo(new THREE.BoxGeometry(0.1, 0.08, 0.18), m(c, 0.3), 0, 0.07, -0.02);
    tube(b, m(0x2a2a30, 0.4), [[0, 0.1, -0.1], [0, 0.18, -0.09], [0, 0.18, 0.03], [0, 0.1, 0.06]], 0.016, 14);
    b.box(steel(), 0, 0.116, 0.07, 0.04, 0.004, 0.06);
    return 0.17;
  },
  remote(b, c) {
    ext(b, m(c, 0.35), rrect(0.05, 0.19, 0.015), 0.02, 0.005, 0, 0.1, 0, 0, 0, 0);
    for (let i = 0; i < 9; i++) b.cyl(m(i === 0 ? 0xd8382c : 0x6a6a70, 0.5), -0.012 + (i % 3) * 0.012, 0.075 + Math.floor(i / 3) * 0.022, 0.0, 0.004, 0.004, 0.0, 8);
    for (let i = 0; i < 9; i++) b.geo(new THREE.SphereGeometry(0.0055, 8, 6), m(i === 0 ? 0xd8382c : 0x8a8a92, 0.5), -0.015 + (i % 3) * 0.015, 0.06 + Math.floor(i / 3) * 0.022, 0.014);
    b.geo(new THREE.SphereGeometry(0.008, 8, 6), m(0x300000, 0.2), 0, 0.185, 0.0);
    return 0.1;
  },
  book(b, c) {
    b.box(m(c, 0.6), 0, 0.04, 0.0, 0.17, 0.08, 0.24);
    b.box(m(0xf0ead8, 0.9), 0.005, 0.04, 0.0, 0.16, 0.065, 0.225);
    b.box(m(c, 0.6), -0.083, 0.04, 0.0, 0.012, 0.08, 0.24);
    b.box(lab('book', '#' + c.toString(16).padStart(6, '0'), '#e8c860', '辞典'), 0, 0.0825, 0, 0.14, 0.003, 0.2);
    return 0.04;
  },
  magazine(b, c) {
    b.geo(LG([[0.012, 0], [0.04, 0], [0.04, 0.26], [0.012, 0.26]], 18), m(c, 0.6, 0, true), 0, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.0405, 0.0405, 0.012, 18, 1, true), m(0xe8e0d0, 0.8), 0, 0.2, 0);
    b.geo(new THREE.CylinderGeometry(0.0405, 0.0405, 0.012, 18, 1, true), m(0xe8e0d0, 0.8), 0, 0.04, 0);
    return 0.13;
  },
  lamp(b, c) {
    const mt = m(c, 0.35, 0.4);
    b.cyl(mt, 0, 0, 0, 0.09, 0.1, 0.02, 20);
    tube(b, mt, [[0, 0.02, 0], [0, 0.2, 0], [0.1, 0.38, 0], [0.18, 0.4, 0]], 0.01, 14);
    b.geo(LG([[0.02, 0], [0.07, -0.08], [0.075, -0.085], [0.07, -0.08], [0.02, 0.01]], 18), mt, 0.2, 0.42, 0, 0, 0, -0.4);
    b.geo(new THREE.SphereGeometry(0.03, 10, 8), m(0xfff4c0, 0.2, 0, false, ), 0.21, 0.36, 0);
    return 0.2;
  },
  trashcan(b, c) {
    const mt = m(c, 0.35, 0.3, true);
    b.geo(LG([[0, 0], [0.1, 0], [0.13, 0.28], [0.133, 0.3], [0.125, 0.3], [0.096, 0.01], [0, 0.01]], 20), mt, 0, 0, 0);
    b.geo(LG([[0, 0.32], [0.12, 0.31], [0.14, 0.3], [0.14, 0.295], [0.13, 0.298], [0.1, 0.305], [0, 0.31]]), mt, 0, 0.0, 0);
    b.cyl(rubber(), 0, 0.32, 0, 0.02, 0.02, 0.025, 8);
    b.box(rubber(), 0, 0.08, 0.12, 0.08, 0.03, 0.04);
    return 0.15;
  },
  pole(b, c) {
    b.cyl(m(c, 0.3, 0.8), 0, 0, 0, 0.014, 0.014, 1.6, 10);
    b.cyl(m(0x2a2a2e, 0.5), 0, -0.01, 0, 0.018, 0.018, 0.03, 10);
    b.cyl(m(0x2a2a2e, 0.5), 0, 1.58, 0, 0.018, 0.018, 0.03, 10);
    b.cyl(m(0xd8382c, 0.5), 0, 0.8, 0, 0.016, 0.016, 0.1, 10);
    return 0.8;
  },
  beater(b, c) {
    b.cyl(m(0xb88a58, 0.5), 0, 0, 0, 0.012, 0.014, 0.35, 8);
    const mt = m(c, 0.6);
    tube(b, mt, [[0, 0.35, 0], [0.07, 0.45, 0], [0.1, 0.6, 0], [0, 0.72, 0], [-0.1, 0.6, 0], [-0.07, 0.45, 0], [0, 0.35, 0]], 0.009, 24);
    for (let i = 1; i < 5; i++) b.rod(mt, new THREE.Vector3(-0.1 * (1 - Math.abs(i - 2.5) * 0.1), 0.45 + i * 0.05, 0), new THREE.Vector3(0.1 * (1 - Math.abs(i - 2.5) * 0.1), 0.45 + i * 0.05, 0), 0.005);
    return 0.15;
  },
  racket(b, c) {
    const mt = m(c, 0.3, 0.2);
    b.cyl(rubber(), 0, 0, 0, 0.014, 0.014, 0.2, 10);
    b.rod(mt, new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(-0.03, 0.3, 0), 0.008);
    b.rod(mt, new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0.03, 0.3, 0), 0.008);
    const sy = 1.25;
    b.geo(new THREE.TorusGeometry(0.1, 0.009, 8, 30), mt, 0, 0.42, 0, 0, 0, 0, 1);
    for (let i = -4; i <= 4; i++) {
      const h = Math.sqrt(Math.max(0, 0.1 * 0.1 - (i * 0.02) ** 2));
      b.rod(m(0xf0f0f0, 0.5), new THREE.Vector3(i * 0.02, 0.42 - h, 0), new THREE.Vector3(i * 0.02, 0.42 + h, 0), 0.0012, 4);
      b.rod(m(0xf0f0f0, 0.5), new THREE.Vector3(-h, 0.42 + i * 0.02, 0), new THREE.Vector3(h, 0.42 + i * 0.02, 0), 0.0012, 4);
    }
    return sy * 0.1;
  },
  ring(b, c) {
    b.geo(new THREE.TorusGeometry(0.25, 0.035, 14, 36), m(c, 0.35), 0, 0.25, 0, 0, 0, 0, 1);
    b.geo(new THREE.TorusGeometry(0.25, 0.0355, 8, 36, PI / 3), m(0xffffff, 0.35), 0, 0.25, 0);
    b.geo(new THREE.TorusGeometry(0.25, 0.0355, 8, 36, PI / 3), m(0xffffff, 0.35), 0, 0.25, 0, 0, 0, PI);
    return 0.0;
  },
  beachball(b, c) {
    const cols = [c, 0xffffff, 0xd8382c, 0xffffff, 0x2f6fc8, 0xffffff];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.SphereGeometry(0.15, 14, 12, (i / 6) * PI * 2, PI / 3);
      b.geo(g, m(cols[i], 0.4, 0, true), 0, 0.15, 0);
    }
    b.cyl(m(0xf0f0f0, 0.5), 0, 0.29, 0, 0.012, 0.012, 0.02, 8);
    return 0.15;
  },
  dumbbell(b, c) {
    const mt = m(c, 0.55, 0.3);
    b.cyl(m(0xaaaaaa, 0.3, 0.9), 0, -0.1, 0, 0.014, 0.014, 0.2, 12);
    for (const s of [-1, 1]) {
      b.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 6), mt, 0, s * 0.12, 0);
      b.geo(new THREE.CylinderGeometry(0.045, 0.06, 0.02, 6), mt, 0, s * 0.165, 0);
    }
    b.cyl(m(0x1a1a1a, 0.9), 0, -0.05, 0, 0.018, 0.018, 0.1, 12);
    return 0;
  },
  kettlebell(b, c) {
    const mt = m(c, 0.45, 0.4);
    b.geo(new THREE.SphereGeometry(0.1, 22, 18), mt, 0, 0.1, 0);
    b.cyl(mt, 0, 0.0, 0, 0.07, 0.07, 0.02, 20);
    tube(b, mt, [[-0.05, 0.17, 0], [-0.07, 0.25, 0], [0, 0.29, 0], [0.07, 0.25, 0], [0.05, 0.17, 0]], 0.016, 16);
    b.geo(new THREE.CircleGeometry(0.035, 20), m(0xf0f0f0, 0.5), 0, 0.12, 0.099);
    return 0.25;
  },
  yogamat(b, c) {
    b.geo(LG([[0.02, 0], [0.09, 0], [0.09, 0.6], [0.02, 0.6]], 22), m(c, 0.7, 0, true), 0, 0, 0);
    b.cyl(m(c, 0.7), 0, 0.0, 0, 0.092, 0.092, 0.002, 22);
    b.geo(new THREE.TorusGeometry(0.06, 0.004, 6, 22), m(0x222222, 0.6), 0, 0.15, 0, PI / 2);
    b.geo(new THREE.TorusGeometry(0.06, 0.004, 6, 22), m(0x222222, 0.6), 0, 0.45, 0, PI / 2);
    return 0.3;
  },
  watergun(b, c) {
    const mt = m(c, 0.3);
    const s = new THREE.Shape();
    s.moveTo(-0.1, 0);
    s.lineTo(0.12, 0);
    s.lineTo(0.17, 0.04);
    s.lineTo(0.17, 0.09);
    s.lineTo(-0.08, 0.1);
    s.quadraticCurveTo(-0.14, 0.08, -0.1, 0);
    ext(b, mt, s, 0.05, 0.006, 0, 0.1, 0, 0, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.014, 0.018, 0.14, 10), m(0x2a2a2e, 0.4), 0.22, 0.17, 0, 0, 0, PI / 2);
    b.geo(LG([[0, 0], [0.04, 0], [0.045, 0.04], [0.04, 0.085], [0, 0.085]]), m(0xbfe8f4, 0.05, 0, true), -0.0, 0.2, 0);
    b.geo(new THREE.CapsuleGeometry(0.02, 0.09, 4, 8), mt, -0.06, 0.04, 0, 0, 0, 0.2);
    tube(b, m(0x2a2a2e, 0.5), [[0.02, 0.1, 0], [0.02, 0.07, 0], [0.03, 0.05, 0]], 0.005, 6);
    return 0.1;
  },
  ricebag(b, c) {
    const g = new THREE.BoxGeometry(0.2, 0.34, 0.1, 8, 10, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.17;
      p.setX(i, p.getX(i) * (1 - 0.12 * y * y));
      p.setZ(i, p.getZ(i) * (1.3 - 0.4 * y * y) + Math.sin(p.getX(i) * 40) * 0.004);
    }
    g.computeVertexNormals();
    b.geo(g, lab('rice', '#' + c.toString(16).padStart(6, '0'), '#c83a2a', 'お米', 256, 128), 0, 0.17, 0);
    b.box(m(c, 0.9), 0, 0.345, 0, 0.2, 0.012, 0.03);
    return 0.17;
  },
  jug(b, c) {
    b.geo(LG([[0, 0], [0.09, 0], [0.1, 0.01], [0.1, 0.24], [0.08, 0.3], [0.04, 0.31], [0, 0.31]], 4), m(c, 0.35, 0, true), 0, 0, 0, 0, PI / 4, 0, 1);
    b.cyl(m(0xf0f0f0, 0.4), 0.04, 0.31, 0, 0.026, 0.03, 0.04, 12);
    tube(b, m(c, 0.35), [[-0.06, 0.29, 0], [-0.03, 0.38, 0], [0.04, 0.38, 0], [0.07, 0.29, 0]], 0.012, 14);
    return 0.2;
  },
  ketchup(b, c) {
    b.geo(LG([[0, 0], [0.03, 0], [0.04, 0.01], [0.04, 0.12], [0.03, 0.17], [0.015, 0.19], [0.01, 0.2]], 18), m(c, 0.25, 0, true), 0, 0, 0);
    b.cyl(m(0xf0f0f0, 0.4), 0, 0.2, 0, 0.012, 0.014, 0.03, 10);
    b.cyl(m(c, 0.3), 0, 0.225, 0, 0.001, 0.012, 0.025, 10);
    band(b, lab('ket', '#' + c.toString(16).padStart(6, '0'), '#f4f4f4', 'SAUCE'), 0.041, 0.03, 0.08);
    return 0.1;
  },
  cushionbat(b, c) {
    const s = new THREE.Shape();
    s.moveTo(-0.025, 0);
    for (let i = 0; i <= 8; i++) s.lineTo(i % 2 ? 0.02 : 0.03, i * 0.04 + 0.0);
    s.lineTo(0.04, 0.4);
    s.lineTo(-0.04, 0.4);
    ext(b, m(c, 0.8), s, 0.008, 0.002, 0, 0.1, 0, 0, 0, 0);
    b.cyl(m(c, 0.8), 0, -0.1, 0, 0.012, 0.012, 0.15, 8);
    b.cyl(m(0xd8382c, 0.8), 0, 0.2, 0, 0.03, 0.03, 0.01, 8);
    return 0.0;
  },

  // ===== 凶器 =====
  knife(b, c) {
    const bl = new THREE.Shape();
    bl.moveTo(0, 0);
    bl.lineTo(0.032, 0);
    bl.lineTo(0.034, 0.17);
    bl.quadraticCurveTo(0.02, 0.2, 0.0, 0.215);
    bl.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(bl, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.001, bevelSegments: 1 });
    b.geo(g, m(c, 0.18, 0.95, true), -0.016, 0.12, -0.001);
    b.cyl(steel(), 0, 0.11, 0, 0.011, 0.012, 0.02, 10);
    b.geo(LG([[0.008, 0], [0.013, 0.01], [0.014, 0.06], [0.011, 0.11], [0.008, 0.11]], 12), m(0x1c1c1c, 0.6), 0, 0, 0, 0, 0, 0, 1);
    for (const y of [0.03, 0.08]) b.geo(new THREE.SphereGeometry(0.0035, 6, 6), chrome(), 0.0, y, 0.0125);
    return 0.06;
  },
  cutter(b, c) {
    ext(b, m(c, 0.4), rrect(0.03, 0.14, 0.01), 0.014, 0.003, 0, 0.07, 0, 0, 0, 0);
    const bl = new THREE.Shape();
    bl.moveTo(0, 0);
    bl.lineTo(0.02, 0);
    bl.lineTo(0.02, 0.05);
    bl.lineTo(0.0, 0.075);
    ext(b, m(0xdce0e4, 0.15, 0.95, true), bl, 0.0015, 0.0004, -0.006, 0.14, 0, 0, 0, 0);
    b.box(m(0x2a2a2e, 0.4), 0.0, 0.1, 0.009, 0.012, 0.03, 0.006);
    b.box(m(0x2a2a2e, 0.4), 0.0, 0.03, 0.008, 0.032, 0.05, 0.003);
    return 0.05;
  },
  scissors(b, c) {
    const mt = m(0xc4c9cd, 0.2, 0.95, true);
    for (const s of [-1, 1]) {
      const bl = new THREE.Shape();
      bl.moveTo(0, 0);
      bl.lineTo(0.018 * s, 0.02);
      bl.lineTo(0.012 * s, 0.17);
      bl.lineTo(0.0, 0.17);
      ext(b, mt, bl, 0.002, 0.0006, 0, 0.1 + 0.0, s * 0.002, 0, 0, s * -0.03);
      b.geo(new THREE.TorusGeometry(0.026, 0.005, 8, 18), m(c, 0.4), s * 0.028, 0.03, s * 0.002, 0, 0, 0, 1);
      tube(b, m(c, 0.4), [[s * 0.004, 0.1, 0], [s * 0.01, 0.07, 0], [s * 0.025, 0.055, 0]], 0.005, 6);
    }
    b.geo(new THREE.SphereGeometry(0.006, 8, 6), chrome(), 0, 0.1, 0.004);
    return 0.05;
  },
  hammer(b, c) {
    b.geo(LG([[0.011, 0], [0.016, 0.01], [0.014, 0.12], [0.011, 0.25], [0.012, 0.3]], 12), woodM(c), 0, 0, 0, 0, 0, 0, 1);
    b.box(m(0x3a3a3e, 0.4, 0.7), 0, 0.31, 0, 0.1, 0.034, 0.034);
    b.geo(new THREE.CylinderGeometry(0.019, 0.017, 0.03, 12), steel(), 0.056, 0.31, 0, 0, 0, PI / 2);
    const cl = new THREE.Shape();
    cl.moveTo(0, 0);
    cl.quadraticCurveTo(-0.06, 0.005, -0.09, -0.04);
    cl.lineTo(-0.075, -0.05);
    cl.quadraticCurveTo(-0.05, -0.01, 0, -0.02);
    ext(b, m(0x3a3a3e, 0.35, 0.8), cl, 0.026, 0.002, -0.04, 0.33, 0, 0, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 10), rubber(), 0, 0.03, 0);
    return 0.1;
  },
  sledge(b, c) {
    b.geo(LG([[0.014, 0], [0.019, 0.02], [0.016, 0.3], [0.014, 0.8], [0.014, 0.85]], 12), woodM(c), 0, 0, 0, 0, 0, 0, 1);
    b.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 14), m(0x4a4e52, 0.35, 0.85), 0, 0.88, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) b.cyl(chrome(), s * 0.11, 0.88, 0, 0.0, 0.0, 0.0, 4), b.geo(new THREE.CylinderGeometry(0.05, 0.046, 0.02, 14), steel(), 0, 0.88, 0, 0, 0, PI / 2, 1);
    b.cyl(rubber(), 0, 0.02, 0, 0.02, 0.02, 0.2, 10);
    return 0.15;
  },
  saw(b) {
    const hd = rrect(0.1, 0.12, 0.03);
    const hole = new THREE.Path();
    hole.absarc(0, 0.01, 0.025, 0, PI * 2, true);
    hd.holes.push(hole);
    ext(b, m(0x8a5a2a, 0.5), hd, 0.014, 0.003, 0.0, 0.06, 0, 0, 0, 0);
    const bl = new THREE.Shape();
    bl.moveTo(-0.03, 0);
    bl.lineTo(0.03, 0);
    bl.lineTo(0.016, 0.36);
    for (let i = 0; i < 22; i++) {
      const y = 0.36 - (i / 22) * 0.36;
      bl.lineTo(-0.0 - 0.027 * (1 - y / 0.36) * 0 + (-0.03 + 0.014 * (y / 0.36)), y);
      bl.lineTo(-0.036 + 0.014 * (y / 0.36), y - 0.008);
    }
    ext(b, m(0xc9ced2, 0.2, 0.95, true), bl, 0.0012, 0.0003, 0.0, 0.12, 0, 0, 0, 0);
    return 0.06;
  },
  bat(b) {
    b.geo(LG([[0, 0], [0.018, 0], [0.019, 0.01], [0.015, 0.05], [0.014, 0.3], [0.02, 0.5], [0.03, 0.62], [0.034, 0.7], [0.034, 0.8], [0.03, 0.84], [0.0, 0.85]], 24), m(0xb9bec2, 0.25, 0.95), 0, 0, 0);
    b.cyl(rubber(), 0, 0.02, 0, 0.0185, 0.0165, 0.27, 16);
    b.cyl(m(0x2a2a2e, 0.4), 0, 0.0, 0, 0.022, 0.022, 0.018, 16);
    band(b, lab('bat', '#c9ced2', '#2a2a30', 'METAL', 256, 64), 0.0345, 0.72, 0.09);
    return 0.14;
  },
  machete(b, c) {
    const bl = new THREE.Shape();
    bl.moveTo(0, 0);
    bl.lineTo(0.04, 0);
    bl.lineTo(0.05, 0.3);
    bl.quadraticCurveTo(0.052, 0.42, 0.0, 0.46);
    bl.lineTo(0, 0);
    ext(b, m(c, 0.35, 0.9, true), bl, 0.003, 0.0012, -0.02, 0.13, 0, 0, 0, 0);
    b.geo(LG([[0.01, 0], [0.016, 0.01], [0.016, 0.1], [0.012, 0.13], [0.01, 0.13]], 12), m(0x1c1c1c, 0.8), 0, 0, 0, 0, 0, 0, 1);
    b.box(steel(), 0, 0.128, 0, 0.034, 0.006, 0.018);
    return 0.06;
  },
  axe(b, c) {
    b.geo(LG([[0.014, 0], [0.019, 0.02], [0.016, 0.3], [0.013, 0.7]], 12), woodM(c), 0, 0, 0, 0, 0, 0, 1);
    const h = new THREE.Shape();
    h.moveTo(0, 0);
    h.lineTo(0.05, 0.015);
    h.quadraticCurveTo(0.17, -0.06, 0.2, 0.12);
    h.quadraticCurveTo(0.17, 0.2, 0.05, 0.14);
    h.lineTo(0, 0.12);
    ext(b, m(0x6a6e72, 0.3, 0.9, true), h, 0.022, 0.003, 0.0, 0.58, 0, 0, 0, 0);
    b.box(m(0x4a4e52, 0.4, 0.8), -0.012, 0.64, 0, 0.04, 0.08, 0.03);
    return 0.18;
  },
  crowbar(b) {
    const mt = m(0x4a4e52, 0.4, 0.85);
    tube(b, mt, [[0, 0, 0], [0, 0.4, 0], [0, 0.72, 0], [0.01, 0.82, 0], [0.06, 0.88, 0], [0.12, 0.86, 0]], 0.011, 28);
    tube(b, mt, [[0, 0, 0], [0.0, -0.04, 0], [-0.05, -0.08, 0], [-0.1, -0.06, 0]], 0.011, 10);
    b.box(mt, 0.135, 0.855, 0, 0.012, 0.04, 0.02, { ry: 0 });
    b.cyl(m(0xc03a2a, 0.5), 0, 0.3, 0, 0.0125, 0.0125, 0.2, 10);
    return 0.4;
  },
  wrench(b, c) {
    b.geo(LG([[0.0, 0], [0.018, 0.01], [0.02, 0.1], [0.016, 0.5], [0.0, 0.5]], 14), m(c, 0.35, 0.5), 0, 0, 0, 0, 0, 0, 1);
    b.cyl(rubber(), 0, 0.02, 0, 0.0215, 0.0185, 0.22, 12);
    const j = new THREE.Shape();
    j.moveTo(-0.03, 0);
    j.lineTo(0.03, 0);
    j.lineTo(0.035, 0.07);
    j.lineTo(0.012, 0.07);
    j.lineTo(0.012, 0.05);
    j.lineTo(-0.012, 0.05);
    j.lineTo(-0.012, 0.09);
    j.lineTo(-0.035, 0.09);
    ext(b, m(c, 0.35, 0.5), j, 0.026, 0.002, 0, 0.5, 0, 0, 0, 0);
    b.cyl(steel(), 0, 0.53, 0.0, 0.026, 0.026, 0.01, 10);
    return 0.2;
  },
  screwdriver(b, c) {
    b.geo(LG([[0.0, 0], [0.02, 0.0], [0.025, 0.03], [0.025, 0.1], [0.018, 0.13], [0.01, 0.135]], 14), m(c, 0.35, 0, false), 0, 0, 0);
    for (let i = 0; i < 6; i++) b.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 5), m(0x1a1a1a, 0.7), Math.cos((i / 6) * PI * 2) * 0.025, 0.065, Math.sin((i / 6) * PI * 2) * 0.025);
    b.cyl(chrome(), 0, 0.135, 0, 0.005, 0.005, 0.2, 8);
    b.cyl(steel(), 0, 0.33, 0, 0.0035, 0.005, 0.02, 8);
    return 0.07;
  },
  pick(b, c) {
    b.geo(LG([[0.014, 0], [0.019, 0.02], [0.016, 0.4], [0.014, 0.75]], 12), woodM(c), 0, 0, 0, 0, 0, 0, 1);
    tube(b, m(0x5a5e62, 0.3, 0.9), [[-0.22, 0.7, 0], [-0.12, 0.78, 0], [0, 0.78, 0], [0.12, 0.78, 0], [0.22, 0.7, 0]], 0.014, 20);
    b.box(m(0x4a4e52, 0.4, 0.8), 0, 0.77, 0, 0.04, 0.06, 0.04);
    return 0.2;
  },

  // ===== 回復アイテム =====
  bandaid(b, c) {
    ext(b, m(c, 0.7), rrect(0.1, 0.03, 0.015), 0.004, 0.001, 0, 0.003, 0, PI / 2, 0, 0);
    b.box(m(0xf4f4f0, 0.9), 0, 0.007, 0, 0.034, 0.003, 0.026);
    return 0;
  },
  onigiri(b) {
    const t = new THREE.Shape();
    t.moveTo(-0.05, -0.04);
    t.quadraticCurveTo(0, -0.055, 0.05, -0.04);
    t.quadraticCurveTo(0.065, -0.03, 0.04, 0.0);
    t.quadraticCurveTo(0.01, 0.06, 0.0, 0.06);
    t.quadraticCurveTo(-0.01, 0.06, -0.04, 0.0);
    t.quadraticCurveTo(-0.065, -0.03, -0.05, -0.04);
    ext(b, m(0xf8f8f4, 0.9), t, 0.04, 0.012, 0, 0.06, 0, 0, 0, 0);
    ext(b, m(0x14201a, 0.5), rrect(0.075, 0.035, 0.004), 0.046, 0.003, 0, 0.03, 0, 0, 0, 0);
    return 0.06;
  },
  tea(b) {
    const prof = [[0, 0], [0.025, 0], [0.034, 0.005], [0.036, 0.02], [0.036, 0.15], [0.03, 0.2], [0.013, 0.22], [0.012, 0.235]];
    bottle(b, 0xd8e8d0, prof, 0x2a5a2a, '#2f6a2f', 'お茶', 0.05, 0.1, true);
    b.cyl(m(0x2f6a2f, 0.3, 0, true), 0, 0.02, 0, 0.0345, 0.0345, 0.1, 20);
    return 0.1;
  },
  drink(b, c) {
    b.geo(LG([[0, 0], [0.025, 0], [0.028, 0.005], [0.028, 0.08], [0.022, 0.1], [0.012, 0.11], [0.012, 0.12]], 16), m(c, 0.05, 0.05, true), 0, 0, 0);
    b.cyl(m(0xd8b030, 0.3, 0.9), 0, 0.118, 0, 0.0145, 0.0145, 0.02, 12);
    band(b, lab('drk', '#f0d040', '#8a1a1a', '元気', 128, 64), 0.0285, 0.025, 0.06);
    return 0.06;
  },
  bento(b, c) {
    b.box(m(0x1a1a1a, 0.4), 0, 0.03, 0, 0.2, 0.06, 0.14);
    b.box(m(0xf8f8f4, 0.9), -0.04, 0.062, 0, 0.1, 0.01, 0.12);
    b.box(m(0xc86a2a, 0.7), 0.05, 0.062, -0.03, 0.08, 0.012, 0.05);
    b.box(m(0x4a8a3a, 0.7), 0.05, 0.062, 0.03, 0.08, 0.012, 0.05);
    b.box(m(0xd8d0b0, 0.2, 0, true), 0, 0.075, 0, 0.206, 0.003, 0.146);
    b.box(m(c, 0.4), 0, 0.078, 0, 0.206, 0.003, 0.03);
    return 0.03;
  },
  firstaid(b) {
    ext(b, m(0xf4f4f2, 0.45), rrect(0.26, 0.18, 0.02), 0.09, 0.008, 0, 0.09, 0, PI / 2, 0, 0);
    b.box(m(0xd8201c, 0.5), 0, 0.136, 0, 0.1, 0.004, 0.03);
    b.box(m(0xd8201c, 0.5), 0, 0.136, 0, 0.03, 0.004, 0.1);
    tube(b, m(0xaaaaaa, 0.3, 0.8), [[-0.05, 0.14, 0], [-0.05, 0.19, 0], [0.05, 0.19, 0], [0.05, 0.14, 0]], 0.01, 10);
    for (const s of [-1, 1]) b.box(steel(), s * 0.1, 0.095, 0.0, 0.01, 0.02, 0.012);
    return 0.12;
  },
  iv(b, c) {
    const g = new THREE.BoxGeometry(0.12, 0.2, 0.025, 6, 8, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.8 - Math.pow(p.getX(i) / 0.06, 2) * 0.5 - Math.pow(p.getY(i) / 0.1, 2) * 0.5));
    g.computeVertexNormals();
    const mt = m(c, 0.08, 0, true);
    (mt as THREE.MeshStandardMaterial).transparent = true;
    (mt as THREE.MeshStandardMaterial).opacity = 0.72;
    b.geo(g, mt, 0, 0.12, 0);
    b.box(lab('iv', '#e8f4f8', '#2a78c8', '点滴', 128, 64), 0, 0.13, 0.025, 0.08, 0.06, 0.002);
    b.cyl(m(0xe8e8e8, 0.4), 0, 0.0, 0, 0.012, 0.016, 0.03, 8);
    tube(b, m(0xdde8ee, 0.3), [[0, 0.0, 0], [0.04, -0.05, 0.02], [0.1, -0.05, 0.04]], 0.004, 8);
    return 0.12;
  },
  protein(b, c) {
    b.geo(LG([[0, 0], [0.04, 0], [0.05, 0.01], [0.055, 0.2], [0.05, 0.205], [0, 0.205]], 18), m(0xf2f2f2, 0.2, 0, true), 0, 0, 0);
    b.geo(LG([[0, 0.2], [0.055, 0.2], [0.05, 0.25], [0.04, 0.28], [0.0, 0.285]], 18), m(c, 0.3, 0, true), 0, 0, 0);
    b.cyl(m(c, 0.3), 0, 0.28, 0, 0.0, 0.0, 0.0, 4);
    band(b, lab('pro', '#f2f2f2', '#' + c.toString(16).padStart(6, '0'), 'PROTEIN', 256, 64), 0.056, 0.05, 0.12);
    return 0.1;
  },
};
// 新日用品40種のモデルを統合
Object.assign(MODELS, MODELS2);
// 遠距離型日用品のモデルを統合
Object.assign(MODELS, MODELS3);
Object.assign(MODELS, BIWA_MODELS);
// 欠けているモデルのフォールバック
for (const k of ['pole']) if (!MODELS[k]) MODELS[k] = MODELS.broom;

const tpl = new Map<number, THREE.Group>();
/** 日用品の3Dモデル（テンプレート） */
export function itemTemplate(def: ItemDef): THREE.Group {
  let g = tpl.get(def.id);
  if (g) return g;
  const b = new Builder(null);
  const fn = MODELS[def.model] || MODELS.cushion;
  let grip = fn(b, def.color);
  g = b.build(true, false);
  // manifest.json の items に GLB があれば差し替え（失敗時は手続き生成モデルのまま）
  const glb = getItemAsset(def.model);
  if (glb) {
    try {
      const proc = new THREE.Box3().setFromObject(g);
      const src = glb.gltf.scene.clone(true);
      const e = glb.entry;
      if (e.rotation) src.rotation.set(e.rotation[0], e.rotation[1], e.rotation[2]);
      const wrap = new THREE.Group();
      wrap.add(src);
      wrap.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(wrap);
      const h = bb.max.y - bb.min.y || 1;
      const target = e.height ?? (proc.max.y - proc.min.y || 0.3);
      const k = target / h;
      src.scale.multiplyScalar(k);
      src.position.y -= bb.min.y * k;
      src.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        if (e.tint) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const tinted = mats.map((mt) => {
            const c = (mt as THREE.MeshStandardMaterial).clone();
            if (c.color) c.color.multiply(new THREE.Color(def.color));
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? tinted : tinted[0];
        }
      });
      g = wrap;
      grip = target * (e.grip ?? 0.25);
    } catch (err) {
      console.warn('item GLB failed', def.model, err);
    }
  }
  g.scale.setScalar(def.scale);
  const box = new THREE.Box3().setFromObject(g);
  g.userData = { grip: grip * def.scale, height: box.max.y - box.min.y, minY: box.min.y, maxY: box.max.y, minX: box.min.x, maxX: box.max.x, width: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) };
  tpl.set(def.id, g);
  return g;
}

export function hasModel(key: string) {
  return !!MODELS[key];
}
export const MODEL_KEYS = Object.keys(MODELS);
