import * as THREE from 'three';
import { Builder } from './builder';
import { solid, labelMat, signMat } from './textures';
import { RNG } from './util';
import { queueProp } from './glbprops';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LG = (pts: number[][], seg = 16) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(p[0], p[1])),
    seg,
  );
const steel = () => solid(0x8c9298, 0.4, 0.8);
const dark = () => solid(0x1c1d20, 0.7, 0.2);

export function cardboard(b: Builder, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, solidBox = false) {
  b.box(solid(0xb48a58, 0.92), x, y + h / 2, z, w, h, d, { ry, solid: solidBox });
  b.box(solid(0xd8c8a0, 0.6), x, y + h / 2, z, w + 0.01, h + 0.002, 0.08, { ry });
  b.box(solid(0xf0f0ea, 0.9), x + Math.cos(ry) * w * 0.25, y + h * 0.6, z - Math.sin(ry) * w * 0.25 + (d / 2 + 0.003) * Math.cos(ry), 0.18, 0.12, 0.004, { ry });
}

export function pallet(b: Builder, x: number, z: number, w = 1.2, d = 1.0, ry = 0) {
  const wd = solid(0xb88a52, 0.9);
  for (let i = 0; i < 3; i++) b.box(wd, x, 0.07, z, w, 0.14, 0.12 + 0, { ry }), (i = 3);
  for (const o of [-1, 0, 1]) {
    const dx = Math.cos(ry) * 0,
      dz = 0;
    b.box(wd, x + dx, 0.06, z + dz + o * (d / 2 - 0.06) * Math.cos(ry), w * (ry ? 0.12 : 1), 0.12, d * (ry ? 1 : 0.12), { ry: 0 });
  }
  b.box(wd, x, 0.145, z, w, 0.03, d, { ry });
}

export function plant(b: Builder, x: number, y: number, z: number, s = 1) {
  b.geo(LG([[0, 0], [0.12, 0], [0.16, 0.2], [0.17, 0.3], [0.15, 0.3], [0.14, 0.2], [0, 0.04]]), solid(0xb4603a, 0.8), x, y, z, 0, 0, 0, s);
  b.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 12), solid(0x3a2a1a, 1), x, y + 0.27 * s, z, 0, 0, 0, s);
  const g = solid(0x2f8a3a, 0.6, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2,
      l = 0.5 + (i % 3) * 0.15;
    const cg = new THREE.CapsuleGeometry(0.06, l, 4, 8);
    cg.scale(1, 1, 0.25);
    cg.translate(0, l / 2 + 0.05, 0);
    b.geo(cg, g, x, y + 0.28 * s, z, 0.5 + (i % 3) * 0.15, a, 0, s);
  }
}

export function tree(b: Builder, x: number, y: number, z: number, s: number, kind: number, rng: RNG) {
  // GLBの木があればそれを使う（当たり判定だけ手続き側で追加）
  const TINT = [null, 0xf6b4cc, 0xf0c838, 0x5a9a50];
  if (queueProp('tree', x, y, z, s, TINT[kind % 4], rng.range(0, 1000))) {
    b.col(x, y + 2, z, 0.5 * s, 4, 0.5 * s);
    return;
  }
  const bark = solid(0x5a4030, 1);
  const trunk = LG([[0, 0], [0.22, 0], [0.18, 0.5], [0.13, 2], [0.1, 3.4], [0, 3.5]], 10);
  b.geo(trunk, bark, x, y, z, 0, 0, 0, s);
  const cols = [0x3a8a3a, 0xf0a8c0, 0xd8b020, 0x2f7a4a];
  const fol = solid(cols[kind % 4], 0.8);
  const n = 6 + rng.int(0, 3);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, PI * 2),
      r = rng.range(0.4, 1.5) * s,
      hy = (2.8 + rng.range(0, 1.8)) * s;
    const ico = new THREE.IcosahedronGeometry(rng.range(0.9, 1.5) * s, 1);
    const p = ico.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const f = 1 + 0.18 * Math.sin(p.getX(k) * 5 + i) * Math.cos(p.getZ(k) * 4);
      p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.85, p.getZ(k) * f);
    }
    ico.computeVertexNormals();
    b.geo(ico, fol, x + Math.cos(a) * r, y + hy, z + Math.sin(a) * r);
    if (i < 3) b.rod(bark, V(x, y + 2.2 * s, z), V(x + Math.cos(a) * r, y + hy - 0.6 * s, z + Math.sin(a) * r), 0.06 * s, 5);
  }
  b.col(x, y + 2, z, 0.5 * s, 4, 0.5 * s);
}

export function bench(b: Builder, x: number, y: number, z: number, ry: number) {
  const wd = solid(0x9a6a3c, 0.8);
  const c = Math.cos(ry),
    s = Math.sin(ry);
  const P = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (let i = 0; i < 4; i++) {
    const [px, pz] = P(0, -0.2 + i * 0.13);
    b.box(wd, px, y + 0.45, pz, 1.6, 0.04, 0.1, { ry });
  }
  for (let i = 0; i < 3; i++) {
    const [px, pz] = P(0, -0.22);
    b.box(wd, px, y + 0.62 + i * 0.12, pz, 1.6, 0.08, 0.04, { ry });
  }
  for (const sx of [-0.7, 0.7]) {
    const [px, pz] = P(sx, 0);
    b.box(steel(), px, y + 0.22, pz, 0.05, 0.44, 0.5, { ry });
  }
  b.col(x, y + 0.5, z, 1.7, 1, 0.6, ry);
}

export function trashBin(b: Builder, x: number, y: number, z: number) {
  b.cyl(solid(0x3a4a58, 0.5, 0.4), x, y, z, 0.26, 0.24, 0.85, 14, true);
  b.cyl(dark(), x, y + 0.85, z, 0.27, 0.27, 0.05, 14);
  b.box(dark(), x, y + 0.65, z + 0.25, 0.22, 0.1, 0.02);
}

export function lampPost(b: Builder, x: number, y: number, z: number, h = 6.5, ry = 0) {
  const m = solid(0x5a6068, 0.5, 0.6);
  b.geo(LG([[0, 0], [0.14, 0], [0.12, 0.3], [0.07, 0.5], [0.06, 1], [0.05, h], [0, h]], 10), m, x, y, z);
  const ex = Math.cos(ry) * 1.6,
    ez = -Math.sin(ry) * 1.6;
  b.rod(m, V(x, y + h - 0.2, z), V(x + ex * 0.5, y + h + 0.5, z + ez * 0.5), 0.045, 6);
  b.rod(m, V(x + ex * 0.5, y + h + 0.5, z + ez * 0.5), V(x + ex, y + h + 0.3, z + ez), 0.04, 6);
  b.box(solid(0xfff2c0, 0.3, 0, { emissive: new THREE.Color(0xffe8a0), emissiveIntensity: 0.5 }), x + ex, y + h + 0.22, z + ez, 0.6, 0.08, 0.28, { ry });
  b.col(x, y + 1, z, 0.3, 2, 0.3);
}

export function trafficLight(b: Builder, x: number, y: number, z: number, ry: number) {
  const m = solid(0x4a5058, 0.5, 0.5);
  b.cyl(m, x, y, z, 0.07, 0.09, 5.4, 10, true);
  const c = Math.cos(ry),
    s = Math.sin(ry);
  const ax = x + c * 2.2,
    az = z - s * 2.2;
  b.rod(m, V(x, y + 5, z), V(ax, y + 5.5, az), 0.05, 6);
  const head = (hx: number, hz: number, hy: number) => {
    b.box(dark(), hx, hy, hz, 1.0, 0.34, 0.3, { ry });
    const cols = [0x20c040, 0xf0c020, 0xe02020];
    cols.forEach((cc, i) => {
      const ox = (i - 1) * 0.3;
      b.cyl(solid(cc, 0.3, 0, { emissive: new THREE.Color(cc), emissiveIntensity: i === 0 ? 1 : 0.15 }), hx + c * ox * 1 + s * 0.16, hy - 0.05, hz - s * ox + c * 0.16, 0.11, 0.11, 0.03, 12);
    });
  };
  head(ax, az, y + 5.6);
  head(x, z, y + 4.2);
  b.box(solid(0x2a7a3a, 0.5), x + c * 0.2, y + 4.7, z - s * 0.2, 0.6, 0.25, 0.04, { ry });
}

export function powerPole(b: Builder, x: number, y: number, z: number, ry: number, h = 9) {
  const m = solid(0x9a9a92, 0.9);
  b.geo(LG([[0, 0], [0.2, 0], [0.16, h * 0.5], [0.12, h]], 10), m, x, y, z);
  const c = Math.cos(ry),
    s = Math.sin(ry);
  const arm = solid(0x4a4e52, 0.6, 0.5);
  for (const hh of [h - 0.5, h - 1.6]) {
    b.box(arm, x, y + hh, z, 2.4 * Math.abs(c) + 0.1, 0.1, 2.4 * Math.abs(s) + 0.1, {});
    for (const o of [-1, 1]) b.cyl(solid(0xe8e2d0, 0.3), x + c * o * 1.0, y + hh + 0.1, z - s * o * 1.0, 0.05, 0.07, 0.18, 8);
  }
  b.cyl(solid(0x6a6e72, 0.5, 0.6), x + c * 0.2, y + h - 3.4, z - s * 0.2, 0.28, 0.28, 0.9, 10); // トランス
  b.col(x, y + 2, z, 0.4, 4, 0.4);
}

/** 電線（カテナリ曲線） */
export function wire(b: Builder, a: THREE.Vector3, c: THREE.Vector3, sag = 0.6, r = 0.012) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector3(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t - Math.sin(t * PI) * sag, a.z + (c.z - a.z) * t));
  }
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, r, 4), solid(0x15161a, 0.6));
}

const vcache = new Map<number, THREE.MeshStandardMaterial>();
export function vending(b: Builder, x: number, y: number, z: number, ry: number, ci: number) {
  const cols = ['#d8302a', '#2a6ad8', '#2aa860', '#e8a020'];
  const col = cols[ci % 4];
  let fm = vcache.get(ci % 4);
  if (!fm) {
    fm = labelMat(256, 512, (g, W, H) => {
      g.fillStyle = col;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#e8f4f8';
      g.fillRect(14, 16, W - 28, 270);
      const cc = ['#d8302a', '#3a7ad8', '#e8c020', '#2aa860', '#8a4a2a', '#f08a20', '#c060d8'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        g.fillStyle = cc[(r * 5 + c) % 7];
        g.fillRect(24 + c * 42, 30 + r * 84, 24, 56);
        g.fillStyle = '#fff';
        g.fillRect(26 + c * 42, 44 + r * 84, 20, 14);
      }
      g.fillStyle = '#111';
      g.fillRect(24, 410, 130, 60);
      g.fillStyle = '#ccc';
      g.fillRect(180, 330, 50, 70);
      g.fillStyle = '#4af';
      for (let i = 0; i < 5; i++) g.fillRect(22 + i * 42, 300, 34, 16);
      g.fillStyle = '#fff';
      g.font = 'bold 22px sans-serif';
      g.fillText('つめたい あたたかい', 22, 495);
    });
    vcache.set(ci % 4, fm);
  }
  const c = Math.cos(ry),
    s = Math.sin(ry);
  b.box(solid(col, 0.4, 0.2), x, y + 0.95, z, 0.9 * Math.abs(c) + 0.75 * Math.abs(s), 1.9, 0.9 * Math.abs(s) + 0.75 * Math.abs(c), { ry: 0 });
  b.box(fm, x + s * 0.378, y + 0.95, z + c * 0.378, 0.78, 1.7, 0.01, { ry });
  b.col(x, y + 0.95, z, 0.9, 1.9, 0.75, ry);
  b.box(solid(0xf0f0f0, 0.4), x, y + 1.93, z, 0.9 * Math.abs(c) + 0.75 * Math.abs(s), 0.05, 0.9 * Math.abs(s) + 0.75 * Math.abs(c), {});
}

export function acUnit(b: Builder, x: number, y: number, z: number, ry: number, s = 1) {
  const c = Math.cos(ry),
    sn = Math.sin(ry);
  b.box(solid(0xe4e6e2, 0.6), x, y + 0.3 * s, z, 0.8 * s, 0.6 * s, 0.3 * s, { ry });
  b.cyl(dark(), x + sn * 0.153 * s, y + 0.3 * s, z + c * 0.153 * s, 0.22 * s, 0.22 * s, 0.01, 16);
  b.geo(new THREE.TorusGeometry(0.22 * s, 0.012, 5, 18), steel(), x + sn * 0.16 * s, y + 0.3 * s, z + c * 0.16 * s, 0, ry, 0);
  for (let i = 0; i < 4; i++) b.box(steel(), x + sn * 0.154 * s, y + 0.1 * s + i * 0.15 * s, z + c * 0.154 * s, 0.7 * s, 0.01, 0.003, { ry });
}

export function guardrail(b: Builder, x0: number, z0: number, x1: number, z1: number, y = 0) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / 2));
  const ry = Math.atan2(-(z1 - z0), x1 - x0);
  const m = solid(0xd8dadc, 0.4, 0.7);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    b.cyl(m, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, 0.04, 0.04, 0.85, 6);
  }
  b.box(m, (x0 + x1) / 2, y + 0.7, (z0 + z1) / 2, len, 0.2, 0.04, { ry });
  b.box(solid(0xd8302a, 0.5), (x0 + x1) / 2, y + 0.45, (z0 + z1) / 2, len, 0.05, 0.03, { ry });
  b.col((x0 + x1) / 2, y + 0.5, (z0 + z1) / 2, len, 1, 0.15, ry);
}

export function car(b: Builder, x: number, y: number, z: number, ry: number, color: number, type = 0) {
  const body = solid(color, 0.25, 0.5);
  const L = type === 1 ? 5.4 : 4.2,
    H = type === 1 ? 1.95 : 1.45;
  const lo = new THREE.Shape();
  lo.moveTo(-L / 2, 0.32);
  lo.lineTo(-L / 2, 0.8);
  lo.quadraticCurveTo(-L / 2 + 0.1, 0.9, -L / 2 + 0.5, 0.95);
  lo.lineTo(L / 2 - 0.9, 0.97);
  lo.quadraticCurveTo(L / 2 - 0.2, 0.92, L / 2, 0.75);
  lo.lineTo(L / 2, 0.38);
  lo.lineTo(-L / 2, 0.32);
  const lg = new THREE.ExtrudeGeometry(lo, { depth: 1.62, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 3, curveSegments: 8 });
  lg.translate(0, 0, -0.81);
  b.geo(lg, body, x, y, z, 0, ry, 0);
  const cab = new THREE.Shape();
  const cl = type === 1 ? -L / 2 + 0.2 : -L / 2 + 0.9;
  cab.moveTo(cl, 0.95);
  cab.lineTo(cl + 0.2, H);
  cab.lineTo(type === 1 ? L / 2 - 0.4 : L / 2 - 1.35, H);
  cab.lineTo(type === 1 ? L / 2 - 0.2 : L / 2 - 0.85, 0.97);
  cab.lineTo(cl, 0.95);
  const cg = new THREE.ExtrudeGeometry(cab, { depth: 1.4, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  cg.translate(0, 0, -0.7);
  b.geo(cg, solid(0x0c1820, 0.05, 0.9), x, y, z, 0, ry, 0);
  const roof = new THREE.BoxGeometry((type === 1 ? L - 0.6 : L - 2.4) - 0.3, 0.06, 1.46);
  b.geo(roof, body, x, y + H + 0.04, z, 0, ry, 0);
  // 柱 (Aピラー)
  const cs = Math.cos(ry),
    sn = Math.sin(ry);
  const P = (lx: number, ly: number, lz: number) => V(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs);
  for (const sz of [-1, 1]) {
    b.rod(body, P(cl + 0.1, 0.97, sz * 0.7), P(cl + 0.25, H, sz * 0.7), 0.035, 5);
    b.rod(body, P((type === 1 ? L / 2 - 0.3 : L / 2 - 1.1), 0.97, sz * 0.7), P(type === 1 ? L / 2 - 0.4 : L / 2 - 1.35, H, sz * 0.7), 0.04, 5);
  }
  // ホイール
  for (const wx of [-L * 0.3, L * 0.3])
    for (const wz of [-0.8, 0.8]) {
      const p = P(wx, 0.32, wz);
      b.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), solid(0x16161a, 0.9), p.x, p.y, p.z, PI / 2, ry, 0);
      const q = P(wx, 0.32, wz * 1.06);
      b.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), solid(0xc8ccd0, 0.3, 0.9), q.x, q.y, q.z, PI / 2, ry, 0);
    }
  // ライト・ナンバー
  for (const sz of [-1, 1]) {
    const hp = P(L / 2 + 0.05, 0.7, sz * 0.58);
    b.box(solid(0xfff8d8, 0.2, 0, { emissive: new THREE.Color(0xfff0b0), emissiveIntensity: 0.3 }), hp.x, hp.y, hp.z, 0.06, 0.12, 0.3, { ry });
    const tp = P(-L / 2 - 0.05, 0.75, sz * 0.6);
    b.box(solid(0xd02020, 0.3, 0, { emissive: new THREE.Color(0xd02020), emissiveIntensity: 0.4 }), tp.x, tp.y, tp.z, 0.05, 0.1, 0.25, { ry });
  }
  const np = P(-L / 2 - 0.1, 0.55, 0);
  b.box(solid(0xf4f4ee, 0.4), np.x, np.y, np.z, 0.04, 0.16, 0.34, { ry });
  b.col(x, y + 0.8, z, L, 1.6, 1.8, ry);
}

export function sign(b: Builder, text: string, bg: string, fg: string, x: number, y: number, z: number, w: number, h: number, ry: number, vertical = false) {
  const c = Math.cos(ry),
    s = Math.sin(ry);
  const m = signMat(text, bg, fg, vertical);
  b.box(dark(), x - s * 0.02, y, z - c * 0.02, w + 0.1, h + 0.1, 0.1, { ry });
  b.box(m, x + s * 0.045, y, z + c * 0.045, w, h, 0.02, { ry });
}

export function crate(b: Builder, x: number, y: number, z: number, w: number, h: number, d: number, col: number) {
  b.box(solid(col, 0.6), x, y + h / 2, z, w, h, d);
  b.box(solid(0x1a1a1a, 0.6), x, y + h * 0.5, z, w + 0.01, 0.03, d + 0.01);
}
