import * as THREE from 'three';
import type { Builder } from './builder';
import { solid, labelMat } from './textures';

/**
 * 琵琶湖シリーズの3Dモデル。
 * 湖岸線は実際の琵琶湖の経度・緯度をなぞった点列から作る。
 * 北湖の塩津湾・大浦湾・海津大崎、東岸の長浜・彦根のふくらみ、
 * 琵琶湖大橋のくびれ、細長い南湖と瀬田川の出口まで入っている。
 */
type Fn = (b: Builder, c: number) => number;
const PI = Math.PI;

// [経度, 緯度] 北端の塩津から時計回り
const SHORE: [number, number][] = [
  [136.17, 35.528], [136.195, 35.505], [136.215, 35.48], [136.232, 35.45], [136.255, 35.41], [136.262, 35.38],
  [136.255, 35.34], [136.238, 35.29], [136.225, 35.262], [136.19, 35.23], [136.15, 35.195], [136.11, 35.18],
  [136.08, 35.168], [136.04, 35.16], [136.0, 35.145], [135.965, 35.128], [135.94, 35.112], [135.93, 35.1],
  [135.945, 35.07], [135.935, 35.04], [135.915, 35.005], [135.905, 34.98], [135.885, 34.995], [135.866, 35.01],
  [135.875, 35.045], [135.89, 35.075], [135.912, 35.105], [135.925, 35.13], [135.94, 35.16], [135.965, 35.2],
  [135.99, 35.24], [136.015, 35.275], [136.05, 35.3], [136.07, 35.33], [136.055, 35.37], [136.035, 35.405],
  [136.05, 35.44], [136.075, 35.47], [136.09, 35.48], [136.1, 35.45], [136.115, 35.425], [136.122, 35.46],
  [136.118, 35.505], [136.135, 35.505], [136.145, 35.47], [136.158, 35.455], [136.16, 35.49], [136.165, 35.515],
];
/** 竹生島と沖島 */
const ISLANDS: [number, number, number][] = [
  [136.137, 35.418, 0.9],
  [136.065, 35.205, 1.4],
];
const LON0 = 136.06,
  LAT0 = 35.255;
const KX = Math.cos((35.25 * PI) / 180) * 111,
  KY = 111;
/** 経度緯度 → km（東が+x、北が+y） */
const km = (lon: number, lat: number) => new THREE.Vector2((lon - LON0) * KX, (lat - LAT0) * KY);
const SHORE_KM = SHORE.map(([a, b]) => km(a, b));
const LEN_KM = (() => {
  let lo = Infinity,
    hi = -Infinity;
  for (const p of SHORE_KM) {
    lo = Math.min(lo, p.y);
    hi = Math.max(hi, p.y);
  }
  return hi - lo;
})();
const MID_Y = (() => {
  let lo = Infinity,
    hi = -Infinity;
  for (const p of SHORE_KM) {
    lo = Math.min(lo, p.y);
    hi = Math.max(hi, p.y);
  }
  return (lo + hi) / 2;
})();

/** 南北の長さが len メートルの琵琶湖形。なめらかな曲線で、中心が原点 */
export function biwaShape(len: number, inset = 0): THREE.Shape {
  const k = len / LEN_KM;
  const curve = new THREE.CatmullRomCurve3(
    SHORE_KM.map((p) => new THREE.Vector3(p.x * k, (p.y - MID_Y) * k, 0)),
    true,
    'centripetal',
  );
  const pts = curve.getSpacedPoints(150).slice(0, -1);
  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    let x = p.x,
      y = p.y;
    if (inset > 0) {
      // 時計回りなので進行方向の右手側が内側。法線方向に inset だけ縮める（上掛けのアイシング用）
      const a = pts[(i + pts.length - 2) % pts.length],
        b = pts[(i + 2) % pts.length];
      const tx = b.x - a.x,
        ty = b.y - a.y;
      const tl = Math.hypot(tx, ty) || 1;
      x += (ty / tl) * inset;
      y -= (tx / tl) * inset;
    }
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}
/** 島の位置（biwaShape と同じ座標系） */
export function biwaIslands(len: number) {
  const k = len / LEN_KM;
  return ISLANDS.map(([lon, lat, r]) => {
    const p = km(lon, lat);
    return { x: p.x * k, y: (p.y - MID_Y) * k, r: r * k };
  });
}

function slab(b: Builder, shape: THREE.Shape, depth: number, bev: number, mat: THREE.Material, y: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 4 });
  // 押し出し方向(Z)を上(Y)に向け、北が奥(-Z)になるよう寝かせる
  g.rotateX(-PI / 2);
  b.geo(g, mat, 0, y, 0);
}

/** 焼き色のまだらを描いたクッキー生地 */
const doughCache = new Map<string, THREE.Material>();
function dough(c: number, rough = 0.85) {
  const key = `${c}:${rough}`;
  let mt = doughCache.get(key);
  if (!mt) {
    const base = new THREE.Color(c);
    mt = labelMat(
      128,
      128,
      (g, W, H) => {
        g.fillStyle = `#${base.getHexString()}`;
        g.fillRect(0, 0, W, H);
        let s = 7;
        const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 260; i++) {
          const d = base.clone().multiplyScalar(0.78 + rnd() * 0.3);
          g.fillStyle = `#${d.getHexString()}`;
          g.globalAlpha = 0.35;
          g.beginPath();
          g.arc(rnd() * W, rnd() * H, 1 + rnd() * 3.5, 0, PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      },
      rough,
    );
    const map = (mt as THREE.MeshStandardMaterial).map;
    if (map) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(28, 28);
    }
    doughCache.set(key, mt);
  }
  return mt;
}

export const BIWA_MODELS: Record<string, Fn> = {
  /** 琵琶湖クッキー: 色でプレーン・ミルク・バターを作り分ける */
  biwacookie(b, c) {
    const L = 0.13;
    const milk = c === 0xf2e6cc;
    const butter = c === 0xf0c040;
    const body = dough(milk ? 0xe0bc84 : butter ? 0xdc9e3a : 0xc98a44);
    const top = milk ? solid(0xf8f2e4, 0.55) : butter ? solid(0xf2c652, 0.28, 0.05) : dough(c, 0.8);
    slab(b, biwaShape(L), 0.008, 0.0028, body, 0.0028);
    // 上面: ミルクは白いアイシング、バターはつやのある塗り、プレーンは明るい焼き色
    slab(b, biwaShape(L, 0.0012), 0.0016, 0.0008, top, 0.0124);
    // 竹生島と沖島はアーモンドのかけら
    const nut = solid(milk ? 0x8a5a32 : 0x6a3c1e, 0.6);
    for (const is of biwaIslands(L)) {
      const r = Math.max(0.0035, is.r * 1.6);
      b.geo(new THREE.SphereGeometry(r, 10, 6, 0, PI * 2, 0, PI / 2), nut, is.x, 0.0148, -is.y, 0, 0, 0);
    }
    return 0.008;
  },
  /** 琵琶湖クッキーの箱: 丸い缶のフタの真ん中に琵琶湖が乗っている */
  biwabox(b, c) {
    const R = 0.1,
      H = 0.072;
    const can = solid(c, 0.3, 0.35);
    const gold = solid(0xd8b050, 0.25, 0.9);
    const cream = solid(0xf4ecd8, 0.45);
    // 本体と帯ラベル
    b.geo(new THREE.CylinderGeometry(R, R, H, 40), can, 0, H / 2, 0);
    const label = labelMat(512, 64, (g, W, Hh) => {
      g.fillStyle = `#${new THREE.Color(c).getHexString()}`;
      g.fillRect(0, 0, W, Hh);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 3;
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, Hh * (0.78 + k * 0.12) + Math.sin(x / 18) * 3);
        g.stroke();
      }
      g.fillStyle = '#ffffff';
      g.font = `900 ${Hh * 0.5}px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('琵琶湖クッキー', W * 0.25, Hh * 0.42);
      g.fillText('琵琶湖クッキー', W * 0.75, Hh * 0.42);
    });
    b.geo(new THREE.CylinderGeometry(R + 0.0008, R + 0.0008, H * 0.55, 40, 1, true), label, 0, H * 0.42, 0);
    // フタ
    b.geo(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.02, 40), can, 0, H + 0.006, 0);
    b.geo(new THREE.TorusGeometry(R + 0.003, 0.0035, 8, 48), gold, 0, H + 0.016, 0, PI / 2, 0, 0);
    b.geo(new THREE.CylinderGeometry(R - 0.004, R - 0.004, 0.002, 40), cream, 0, H + 0.0165, 0);
    // 真ん中の琵琶湖
    slab(b, biwaShape(0.15), 0.004, 0.0015, solid(0x3a8ad8, 0.2, 0.1), H + 0.0175);
    slab(b, biwaShape(0.15, 0.003), 0.0012, 0, solid(0x7ac4f0, 0.15, 0.1), H + 0.023);
    for (const is of biwaIslands(0.15)) b.geo(new THREE.CylinderGeometry(Math.max(0.003, is.r * 1.5), Math.max(0.003, is.r * 1.5), 0.003, 10), solid(0x4a8a3a, 0.6), is.x, H + 0.0255, -is.y);
    return 0.04;
  },
};
