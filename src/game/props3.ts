import * as THREE from 'three';
import type { Builder } from './builder';
import { solid, labelMat, tmat, fabricMat } from './textures';

/**
 * 遠距離型日用品 8種の3Dモデル。
 * 規約: 銃口・投げる方向が +Z、握り位置を戻り値(Y)で返す。単位はメートル。
 * 手に持つとき、エンジン側で +Z が狙う方向を向くように回転される。
 */
type Fn = (b: Builder, c: number) => number;
const PI = Math.PI;
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const m = (c: number, r = 0.5, mt = 0, ds = false) => solid(c, r, mt, ds ? { side: THREE.DoubleSide } : {});
const chrome = () => m(0xe2e6ea, 0.12, 1);
const dark = () => m(0x1a1a1e, 0.75);
const woodM = (t = 0xffffff) => tmat('wood', 0.7, 0, t);
const shade = (c: number, k: number) => {
  const col = new THREE.Color(c);
  col.multiplyScalar(k);
  return col.getHex();
};
const isWoodish = (c: number) => [0xc8a060, 0xd8b070, 0xb08a58, 0x9a6a3c, 0xe0c48a].includes(c);

function tube(b: Builder, mat: THREE.Material, pts: number[][], r: number, seg = 24, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] || 0)), closed);
  b.add(new THREE.TubeGeometry(curve, seg, r, 8, closed), mat);
}
/** 形状を押し出す（形状のx→ワールドZ になるよう回すときは ry=-PI/2） */
function ext(b: Builder, mat: THREE.Material, s: THREE.Shape, depth: number, bev = 0.002, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  b.geo(g, mat, x, y, z, rx, ry, rz);
}
/** 側面形状(z,y)をX方向に厚みを付けて押し出す */
function side(b: Builder, mat: THREE.Material, pts: number[][], width: number, bev = 0.003, x = 0) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) {
    if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else s.lineTo(p[0], p[1]);
  }
  s.closePath();
  ext(b, mat, s, width, bev, x, 0, 0, 0, -PI / 2, 0);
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
const LG = (pts: number[][], seg = 28) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
const lcache = new Map<string, THREE.MeshStandardMaterial>();
function lab(key: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 256) {
  let l = lcache.get(key);
  if (!l) {
    l = labelMat(w, h, draw);
    lcache.set(key, l);
  }
  return l;
}
/** 凸凹のある球（丸めた紙・アルミ） */
function crumple(r: number, seed: number, amp = 0.22) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const n = Math.sin(v.x * 91 + seed) * Math.cos(v.y * 77 + seed * 2) + Math.sin(v.z * 113 + seed * 3) * 0.6;
    v.multiplyScalar(1 + n * amp * 0.5);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g.toNonIndexed();
}

export const MODELS3: Record<string, Fn> = {
  /** 輪ゴム鉄砲 */
  rubberband(b, c) {
    const wood = isWoodish(c) || c === 0xe0c48a;
    const body = wood ? woodM(c) : m(c, 0.45);
    const W = 0.016;
    side(b, body, [[-0.03, 0], [0.004, 0], [0.016, 0.085], [0.3, 0.088], [0.306, 0.094], [0.306, 0.112], [-0.035, 0.112], [-0.048, 0.1], [-0.022, 0.086]], W, 0.003);
    // グリップのすべり止め溝
    for (let i = 0; i < 4; i++) b.box(m(shade(c, 0.75), 0.6), 0, 0.016 + i * 0.016, -0.026 + i * 0.002, W + 0.004, 0.004, 0.012);
    // トリガー＋ガード
    side(b, m(shade(c, 0.6), 0.4), [[0.028, 0.084], [0.036, 0.084], [0.04, 0.06], [0.032, 0.052], [0.03, 0.066]], 0.006, 0.0015);
    tube(b, m(shade(c, 0.7), 0.4), [[0, 0.05, 0.012], [0, 0.04, 0.04], [0, 0.06, 0.07], [0, 0.084, 0.07]], 0.003, 14);
    // 銃口の切り欠きと照準
    b.box(m(0x1a1a1e, 0.6), 0, 0.114, 0.3, W * 0.6, 0.006, 0.006);
    b.box(m(shade(c, 0.6), 0.4), 0, 0.118, 0.27, 0.004, 0.008, 0.012);
    // 後部の引っかけ（洗濯ばさみ式）
    side(b, m(shade(c, 0.8), 0.4), [[-0.04, 0.112], [-0.012, 0.112], [-0.012, 0.126], [-0.03, 0.13]], W * 0.8, 0.0015);
    // 張った輪ゴム（二重）
    const rb = m(0xd8a24a, 0.6);
    for (const s of [-1, 1]) tube(b, rb, [[s * 0.006, 0.116, 0.302], [s * 0.007, 0.123, 0.12], [s * 0.006, 0.128, -0.026]], 0.0014, 12);
    b.geo(new THREE.TorusGeometry(0.008, 0.0016, 6, 16), rb, 0, 0.104, 0.302, 0, PI / 2, 0);
    // 予備の輪ゴム
    for (let i = 0; i < 3; i++) b.geo(new THREE.TorusGeometry(0.013, 0.0016, 6, 18), rb, 0, 0.1, 0.12 + i * 0.006, 0, PI / 2, 0);
    // 木ネジ
    for (const z of [0.0, 0.2]) b.geo(new THREE.CylinderGeometry(0.0035, 0.0035, W + 0.003, 10), chrome(), 0, 0.1, z, 0, 0, PI / 2);
    return 0.045;
  },
  /** ゴムパチンコ */
  slingshot(b, c) {
    const wood = isWoodish(c);
    const body = wood ? woodM(c) : m(c, 0.35, c === 0x1c1c20 ? 0.4 : 0);
    if (wood) {
      tube(b, body, [[0, 0], [0.004, 0.06], [0, 0.12]], 0.013, 12);
      for (const s of [-1, 1]) tube(b, body, [[0, 0.115], [s * 0.03, 0.16], [s * 0.05, 0.215], [s * 0.052, 0.235]], 0.0105, 14);
      b.geo(new THREE.SphereGeometry(0.014, 12, 10), body, 0, 0.118, 0);
    } else {
      const s = new THREE.Shape();
      s.moveTo(-0.014, 0);
      s.lineTo(0.014, 0);
      s.lineTo(0.016, 0.11);
      s.quadraticCurveTo(0.06, 0.13, 0.062, 0.235);
      s.lineTo(0.044, 0.235);
      s.quadraticCurveTo(0.04, 0.15, 0, 0.14);
      s.quadraticCurveTo(-0.04, 0.15, -0.044, 0.235);
      s.lineTo(-0.062, 0.235);
      s.quadraticCurveTo(-0.06, 0.13, -0.016, 0.11);
      s.closePath();
      ext(b, body, s, 0.018, 0.004);
      // リストサポート
      if (c === 0x1c1c20) tube(b, chrome(), [[0, 0.02, -0.01], [0, 0.01, -0.07], [0, 0.06, -0.12], [0, 0.11, -0.1]], 0.004, 16);
    }
    // 持ち手のテープ巻き
    const tape = fabricMat(wood ? 0x3a2a1a : 0x2a2a2e);
    b.geo(new THREE.CylinderGeometry(0.0155, 0.0155, 0.075, 16, 1, true), tape, 0, 0.05, 0);
    for (let i = 0; i < 6; i++) b.geo(new THREE.TorusGeometry(0.0158, 0.0018, 5, 18), m(wood ? 0x2a1a10 : 0x111114, 0.9), 0, 0.016 + i * 0.012, 0, PI / 2 + 0.25, 0, 0);
    // ゴム（先端→後ろの革パッド）
    const tipX = wood ? 0.052 : 0.053;
    const rb = m(c === 0xe8603a ? 0xf0d040 : 0xd85a2a, 0.55);
    for (const s of [-1, 1]) {
      b.geo(new THREE.TorusGeometry(0.008, 0.003, 6, 12), rb, s * tipX, 0.228, 0, 0, 0, PI / 2);
      tube(b, rb, [[s * tipX, 0.228, -0.002], [s * 0.035, 0.222, -0.05], [s * 0.016, 0.215, -0.085]], 0.0034, 12);
    }
    const pouch = new THREE.SphereGeometry(0.022, 14, 8, 0, PI * 2, PI * 0.25, PI * 0.5);
    pouch.scale(1, 0.55, 0.45);
    b.geo(pouch, m(0x6a4428, 0.9, 0, true), 0, 0.215, -0.09, 0, 0, 0);
    b.geo(new THREE.SphereGeometry(0.009, 10, 8), m(0x8a8a8e, 0.8), 0, 0.215, -0.09);
    return 0.05;
  },
  /** スポンジ弾ブラスター */
  blaster(b, c) {
    const body = m(c, 0.42);
    const acc = c === 0xe8903a ? 0x2a6ad8 : c === 0x2a6ad8 ? 0xf0a020 : 0xf0c020;
    const accM = m(acc, 0.4);
    const W = 0.04;
    side(b, body, [[-0.035, 0], [0.006, 0], [0.02, 0.08], [0.17, 0.08], [0.2, 0.09], [0.2, 0.135], [0.02, 0.14], [-0.07, 0.135], [-0.085, 0.1], [-0.05, 0.08]], W, 0.006);
    // 側面パネル（2色成形）
    for (const s of [-1, 1]) side(b, m(shade(c, 0.78), 0.5), [[0.03, 0.09], [0.16, 0.09], [0.17, 0.12], [0.04, 0.128]], 0.004, 0.0015, s * (W / 2 + 0.003));
    // バレルと先端
    b.geo(new THREE.CylinderGeometry(0.017, 0.017, 0.08, 18), dark(), 0, 0.112, 0.235, PI / 2, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.021, 0.019, 0.022, 18), accM, 0, 0.112, 0.278, PI / 2, 0, 0);
    b.geo(new THREE.CylinderGeometry(0.0125, 0.0125, 0.003, 16), m(0x050506, 0.9), 0, 0.112, 0.29, PI / 2, 0, 0);
    // 装填中のダーツ（銃口から先端だけ見える）
    b.geo(new THREE.SphereGeometry(0.0115, 12, 8, 0, PI * 2, 0, PI / 2), m(0xf06020, 0.6), 0, 0.112, 0.285, PI / 2, 0, 0);
    // コッキングスライド
    rbox(b, accM, 0, 0.152, 0.1, 0.03, 0.018, 0.09, 0.006);
    for (let i = 0; i < 5; i++) b.box(m(shade(acc, 0.7), 0.5), 0, 0.162, 0.068 + i * 0.016, 0.032, 0.003, 0.004);
    // 照準・レール
    b.box(dark(), 0, 0.146, 0.2, 0.006, 0.014, 0.01);
    b.box(dark(), 0, 0.14, -0.04, 0.02, 0.012, 0.03);
    // ドラム（連射タイプ）
    if (c === 0x5a3a8a || c === 0xd8382c) {
      b.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.034, 6), accM, 0, 0.085, 0.09, 0, 0, PI / 2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.036, 10), m(0xf06020, 0.6), 0, 0.085 + Math.cos(a) * 0.022, 0.09 + Math.sin(a) * 0.022, 0, 0, PI / 2);
      }
    }
    // トリガー
    side(b, accM, [[0.03, 0.08], [0.04, 0.08], [0.045, 0.05], [0.036, 0.045], [0.034, 0.062]], 0.008, 0.0015);
    tube(b, body, [[0, 0.045, 0.012], [0, 0.03, 0.04], [0, 0.05, 0.075], [0, 0.08, 0.08]], 0.004, 14);
    // グリップの肉抜き
    for (let i = 0; i < 3; i++) b.box(m(shade(c, 0.6), 0.6), 0, 0.02 + i * 0.02, -0.03 + i * 0.003, W + 0.008, 0.005, 0.02);
    // ロゴ
    b.box(lab('blaster' + acc, (g, w, h) => {
      g.fillStyle = '#' + acc.toString(16).padStart(6, '0');
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.font = '900 60px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('BLAST', w / 2, h / 2);
    }, 256, 96), W / 2 + 0.0055, 0.112, 0.1, 0.0005, 0.018, 0.06);
    return 0.04;
  },
  /** 節分の豆 */
  beans(b, c) {
    const bag = c === 0xd83a2a || c === 0xe8d8a0;
    if (bag) {
      // 小袋
      const g = new THREE.BoxGeometry(0.11, 0.15, 0.04, 8, 10, 4);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / 0.075;
        p.setZ(i, p.getZ(i) * (1.25 - 0.55 * y * y) + Math.sin(p.getX(i) * 50) * 0.002);
        p.setX(i, p.getX(i) * (1 - 0.06 * y * y));
      }
      g.computeVertexNormals();
      const red = c === 0xd83a2a;
      b.geo(g, lab('beanbag' + c, (gg, w, h) => {
        gg.fillStyle = red ? '#d83a2a' : '#e8d8a0';
        gg.fillRect(0, 0, w, h);
        gg.fillStyle = red ? '#f6e27a' : '#7a4a20';
        gg.font = '900 92px "Noto Sans JP",sans-serif';
        gg.textAlign = 'center';
        gg.textBaseline = 'middle';
        gg.fillText(red ? '福豆' : '大豆', w / 2, h * 0.42);
        gg.font = '700 30px sans-serif';
        gg.fillText(red ? '鬼は外 福は内' : '国産 100%', w / 2, h * 0.75);
        if (red) {
          gg.fillStyle = '#2a2a2a';
          gg.beginPath();
          gg.arc(w * 0.18, h * 0.16, 16, 0, 7);
          gg.fill();
        }
      }), 0, 0.075, 0);
      b.box(m(red ? 0xb02a1e : 0xc8b880, 0.7), 0, 0.152, 0, 0.11, 0.01, 0.012);
      return 0.05;
    }
    const gold = c === 0xd8a820;
    const wm = gold ? m(0xd8a820, 0.25, 1) : woodM(c);
    const S = 0.12,
      H = 0.07,
      T = 0.008;
    b.box(wm, 0, T / 2, 0, S, T, S);
    for (const [x, z, w, d] of [[0, S / 2 - T / 2, S, T], [0, -S / 2 + T / 2, S, T], [S / 2 - T / 2, 0, T, S - 2 * T], [-S / 2 + T / 2, 0, T, S - 2 * T]]) b.box(wm, x, H / 2, z, w, H, d);
    // 「福」の焼き印
    b.box(lab('fuku' + gold, (g, w, h) => {
      g.fillStyle = gold ? '#d8a820' : '#d8b070';
      g.fillRect(0, 0, w, h);
      g.fillStyle = gold ? '#8a1a10' : '#3a1a08';
      g.font = '900 170px "Noto Sans JP",serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('福', w / 2, h / 2 + 8);
    }), 0, H / 2, S / 2 + 0.0004, 0.06, 0.05, 0.0005);
    // 豆の山
    const peanut = c === 0xb08a58;
    const bean = m(peanut ? 0xc8a070 : 0xe2c48a, 0.65);
    let k = 0;
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const r = Math.hypot(i, j);
        if (r > 3.4) continue;
        const y = H - 0.008 + (3.4 - r) * 0.006;
        const x = i * 0.0145 + Math.sin(k * 7) * 0.003,
          z = j * 0.0145 + Math.cos(k * 5) * 0.003;
        if (peanut) b.geo(new THREE.CapsuleGeometry(0.0055, 0.012, 3, 8), bean, x, y, z, PI / 2, k * 0.7, 0);
        else b.geo(new THREE.SphereGeometry(0.0068, 8, 6), bean, x, y, z);
        k++;
      }
    return 0.035;
  },
  /** フリスビー */
  frisbee(b, c) {
    const paper = c === 0xf4f4f0;
    const R = c === 0x3a68c8 ? 0.15 : 0.12;
    const cz = R - 0.01;
    if (paper) {
      const pts: number[][] = [[0, 0.004]];
      for (let i = 0; i <= 12; i++) pts.push([R * 0.62 + (i / 12) * R * 0.38, 0.004 + (i / 12) * 0.014 + (i % 2) * 0.0012]);
      pts.push([R, 0.02], [R * 1.01, 0.017]);
      b.geo(LG(pts.reverse(), 48), m(0xf4f4f0, 0.8, 0, true), 0, 0, cz);
      return 0.01;
    }
    const glow = c === 0x58e8a0;
    const dog = c === 0xe8603a;
    const mt = glow ? solid(c, 0.4, 0, { emissive: new THREE.Color(c), emissiveIntensity: 0.6 }) : m(c, dog ? 0.85 : 0.3, 0, true);
    b.geo(LG([[R * 0.9, 0.0], [R, 0.006], [R * 1.005, 0.022], [R * 0.95, 0.03], [R * 0.6, 0.034], [0.0, 0.036], [0, 0.031], [R * 0.6, 0.029], [R * 0.93, 0.025], [R * 0.96, 0.008], [R * 0.9, 0.0]], 48), mt, 0, 0, cz);
    // 上面の印刷
    const disc = new THREE.CircleGeometry(R * 0.7, 40);
    disc.rotateX(-PI / 2);
    b.geo(disc, lab('fris' + c, (g, w, h) => {
      const hx = '#' + c.toString(16).padStart(6, '0');
      g.fillStyle = hx;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i++) {
        g.lineWidth = 10 - i * 3;
        g.beginPath();
        g.arc(w / 2, h / 2, w * (0.44 - i * 0.07), 0, 7);
        g.stroke();
      }
      g.fillStyle = '#fff';
      g.font = `900 ${dog ? 40 : 46}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(dog ? 'WAN!' : 'FLY', w / 2, h / 2);
      if (dog) {
        g.font = '60px sans-serif';
        g.fillText('🦴', w / 2, h * 0.72);
      }
    }), 0, 0.0365, cz);
    if (glow) b.geo(new THREE.TorusGeometry(R * 0.98, 0.003, 6, 48), solid(0xeaffea, 0.3, 0, { emissive: new THREE.Color(0x9affc8), emissiveIntensity: 1.5 }), 0, 0.02, cz, PI / 2, 0, 0);
    return 0.015;
  },
  /** ブーメラン */
  boomerang(b, c) {
    const wood = isWoodish(c);
    const mt = wood ? woodM(c) : m(c, 0.4, 0, c === 0xf4f4f0);
    const paper = c === 0xf4f4f0;
    const T = paper ? 0.002 : 0.009;
    const arm = (len: number, ang: number) => {
      const s = new THREE.Shape();
      const w = 0.026;
      s.moveTo(0, -w);
      s.quadraticCurveTo(len * 0.55, -w * 1.25, len, -w * 0.5);
      s.quadraticCurveTo(len + w * 0.9, 0, len, w * 0.6);
      s.quadraticCurveTo(len * 0.55, w * 1.1, 0, w);
      s.quadraticCurveTo(-w * 1.2, 0, 0, -w);
      ext(b, mt, s, T, paper ? 0.0005 : 0.003, 0, 0.01, 0.02, PI / 2, 0, ang);
    };
    if (c === 0x3a68c8) {
      for (let i = 0; i < 4; i++) arm(0.12, PI / 4 + (i * PI) / 2 + PI / 2);
    } else if (paper) {
      for (let i = 0; i < 3; i++) arm(0.1, PI / 2 + (i * 2 * PI) / 3);
    } else {
      const L = c === 0x7a4a2a ? 0.26 : 0.19;
      arm(L, PI / 2 - 0.55);
      arm(L, PI / 2 + 0.55);
    }
    // 塗装の帯と点
    if (!paper) {
      const deco = m(wood ? 0xf0e8d0 : 0xffffff, 0.5);
      for (let i = 0; i < 5; i++) {
        for (const s of c === 0x3a68c8 ? [0, 1, 2, 3] : [-1, 1]) {
          const a = c === 0x3a68c8 ? PI / 4 + (s * PI) / 2 + PI / 2 : PI / 2 + s * 0.55;
          const r = 0.04 + i * 0.026;
          b.geo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.001, 10), wood ? m(i % 2 ? 0xd8382c : 0xf0e8d0, 0.5) : deco, Math.cos(a) * r, 0.01 + T / 2 + 0.0035, 0.02 + Math.sin(a) * r);
        }
      }
    }
    return 0.01;
  },
  /** 丸めたティッシュ・紙・アルミ */
  paperball(b, c) {
    const foil = c === 0xc8ccd0;
    const news = c === 0xd8d4c8;
    const flyer = c === 0xf0c040;
    const R = c === 0xf8f8f6 ? 0.055 : 0.045;
    let mt: THREE.Material;
    if (foil) mt = solid(0xd8dce0, 0.22, 1, { flatShading: true });
    else if (news || flyer)
      mt = lab('paper' + c, (g, w, h) => {
        g.fillStyle = news ? '#e6e2d6' : '#f6d860';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 30; i++) {
          g.fillStyle = news ? (i % 7 === 0 ? '#333' : '#777') : ['#d83a2a', '#2a6ad8', '#222'][i % 3];
          g.fillRect(8 + ((i * 37) % 120), (i * 17) % h, news ? 90 + ((i * 13) % 60) : 40, news ? 4 : 14);
        }
        if (flyer) {
          g.fillStyle = '#d83a2a';
          g.font = '900 52px sans-serif';
          g.fillText('SALE', 110, 150);
        }
      });
    else mt = solid(0xf8f8f6, 0.95, 0, { flatShading: true });
    if (mt instanceof THREE.MeshStandardMaterial && !foil && (news || flyer)) mt.flatShading = true;
    b.geo(crumple(R, c % 97), mt, 0, R, 0);
    // しわの飛び出し
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + (c % 5);
      const g = new THREE.ConeGeometry(R * 0.28, R * 0.5, 4);
      b.geo(g, mt, Math.cos(a) * R * 0.85, R + Math.sin(i * 2.3) * R * 0.6, Math.sin(a) * R * 0.85, Math.sin(a) * 1.2, a, Math.cos(a) * 1.2);
    }
    return R;
  },
  /** 水風船 */
  balloon(b, c) {
    const R = 0.06;
    const yoyo = c === 0xf080b0;
    const pts: number[][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = t * PI;
      const r = Math.sin(a) * R * (1 - 0.25 * t);
      pts.push([r, -Math.cos(a) * R * 1.05 + R * 1.05 + 0.012]);
    }
    pts[0][0] = 0.004;
    const skin = solid(c, 0.15, 0, { transparent: true, opacity: 0.78 });
    b.geo(LG(pts, 28), skin, 0, 0, 0);
    // 中の水
    const inner = LG(pts.map((p) => [p[0] * 0.92, p[1] * 0.92 + 0.002]), 20);
    b.geo(inner, solid(shade(c, 0.6), 0.1, 0, { transparent: true, opacity: 0.45 }), 0, 0, 0);
    // 結び目
    b.geo(new THREE.SphereGeometry(0.007, 10, 8), m(shade(c, 0.85), 0.3), 0, 0.006, 0);
    b.geo(new THREE.ConeGeometry(0.009, 0.012, 10), m(shade(c, 0.85), 0.3), 0, -0.004, 0, PI, 0, 0);
    if (yoyo) {
      // ヨーヨーの模様と輪ゴム
      for (let i = 0; i < 3; i++) b.geo(new THREE.TorusGeometry(R * (0.98 - i * 0.02), 0.0028, 6, 32), m([0xffffff, 0xf0d040, 0x3a9ad8][i], 0.4), 0, R * 1.05 + 0.012 + (i - 1) * 0.02, 0, PI / 2 + i * 0.4, 0, 0);
      tube(b, m(0xf0f0f0, 0.6), [[0, -0.01], [0.004, -0.06], [0, -0.11]], 0.0016, 10);
      b.geo(new THREE.TorusGeometry(0.012, 0.002, 6, 14), m(0xf0f0f0, 0.6), 0, -0.12, 0);
    } else {
      // ハイライト
      b.geo(new THREE.SphereGeometry(R * 0.18, 10, 8), solid(0xffffff, 0.05, 0, { transparent: true, opacity: 0.35 }), R * 0.45, R * 1.5, R * 0.45);
    }
    return 0.004;
  },
};

/** 角丸箱（ベベル付き） */
function rbox(b: Builder, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.01) {
  // 側面形状(z,y)を押し出すので d が奥行き(Z)、w が幅(X)
  const rr = Math.min(r, d / 2 - 0.001, h / 2 - 0.001);
  const s = rrect(d - rr * 0.4, h - rr * 0.4, rr);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - rr * 0.4), bevelEnabled: true, bevelSize: rr * 0.2, bevelThickness: rr * 0.2, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -(w - rr * 0.4) / 2);
  b.geo(g, mat, x, y, z, 0, -PI / 2, 0);
}
