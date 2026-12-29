import * as THREE from 'three';
import { flushProps } from './glbprops';
import { Builder, World } from './builder';
import { solid, tmat, signMat, glassMat } from './textures';
import { RNG } from './util';
import { cardboard, pallet, plant, tree, crate } from './deco';

const X0 = -45,
  X1 = 45,
  Z0 = -30,
  Z1 = 30,
  H1 = 6,
  H2 = 12;

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
function subtract(r: Rect, h: Rect): Rect[] {
  if (h.x0 >= r.x1 || h.x1 <= r.x0 || h.z0 >= r.z1 || h.z1 <= r.z0) return [r];
  const out: Rect[] = [];
  if (h.x0 > r.x0) out.push({ x0: r.x0, z0: r.z0, x1: h.x0, z1: r.z1 });
  if (h.x1 < r.x1) out.push({ x0: h.x1, z0: r.z0, x1: r.x1, z1: r.z1 });
  const mx0 = Math.max(r.x0, h.x0),
    mx1 = Math.min(r.x1, h.x1);
  if (h.z0 > r.z0) out.push({ x0: mx0, z0: r.z0, x1: mx1, z1: h.z0 });
  if (h.z1 < r.z1) out.push({ x0: mx0, z0: h.z1, x1: mx1, z1: r.z1 });
  return out;
}
const overlap = (a: Rect, h: Rect, m = 0) => !(h.x0 - m >= a.x1 || h.x1 + m <= a.x0 || h.z0 - m >= a.z1 || h.z1 + m <= a.z0);

const SIGNS = ['日用品', 'キッチン用品', '清掃用品', '園芸・ガーデン', 'DIY・工具', '収納・整理', '水まわり', '寝具・インテリア', '家電・電池', 'ペット・レジャー', '文具', 'アウトドア'];
const COLS = [0x2f6fc8, 0xd8382c, 0x2aa860, 0xe8a020, 0x7a58a8, 0x1a9aa8];

export function buildHomeCenter(rng: RNG): World {
  const w = new World();
  w.half = 44.2;
  const b = new Builder(w); // 通常
  const roofB = new Builder(w); // 影を落とさない屋根
  const glassB = new Builder(w);

  const floorM = tmat('floor', 0.35, 0.05);
  const wallM = tmat('concrete', 0.9, 0, 0xe8e2d4);
  const band = solid(0xe8702a, 0.6);
  const rackBlue = solid(0x1f5fb8, 0.45, 0.5);
  const rackOrange = solid(0xe8702a, 0.45, 0.4);
  const gondola = solid(0xcfd3d6, 0.5, 0.4);
  const boardM = solid(0xd8dcde, 0.55, 0.3);
  const woodDeck = tmat('wood', 0.7, 0, 0xe0c8a0);

  // 床
  b.bx(floorM, X0, -0.6, Z0, X1, 0, Z1, { tile: [4, 4], solid: true });
  // 外壁 (厚み0.6)
  const T = 0.6;
  b.bx(wallM, X0 - T, 0, Z0 - T, X1 + T, H2, Z0, { solid: true, tile: [6, 6] });
  b.bx(wallM, X0 - T, 0, Z1, X1 + T, H2, Z1 + T, { solid: true, tile: [6, 6] });
  b.bx(wallM, X0 - T, 0, Z0, X0, H2, Z1, { solid: true, tile: [6, 6] });
  b.bx(wallM, X1, 0, Z0, X1 + T, H2, Z1, { solid: true, tile: [6, 6] });
  // 壁面のオレンジ帯・腰壁・高窓
  for (const [x0, z0, x1, z1] of [[X0, Z0, X1, Z0 + 0.1], [X0, Z1 - 0.1, X1, Z1], [X0, Z0, X0 + 0.1, Z1], [X1 - 0.1, Z0, X1, Z1]]) {
    b.bx(band, x0, 3.2, z0, x1, 3.6, z1);
    b.bx(solid(0x6a6e72, 0.6, 0.3), x0, 0, z0, x1, 1.0, z1);
  }
  for (let x = X0 + 3; x < X1 - 3; x += 6) {
    for (const z of [Z0, Z1]) {
      const s = z === Z0 ? 1 : -1;
      glassB.bx(glassMat(), x, 8.2, z + s * 0.12, x + 4.5, 11.0, z + s * 0.16);
      b.bx(solid(0x3a3e42, 0.5, 0.6), x - 0.1, 8.1, z + s * 0.1, x + 4.6, 8.3, z + s * 0.3);
      b.bx(solid(0x3a3e42, 0.5, 0.6), x - 0.1, 11.0, z + s * 0.1, x + 4.6, 11.2, z + s * 0.3);
      for (let k = 0; k <= 3; k++) b.bx(solid(0x3a3e42, 0.5, 0.6), x + k * 1.5 - 0.05, 8.1, z + s * 0.1, x + k * 1.5 + 0.05, 11.2, z + s * 0.3);
    }
  }
  // 入口 (自動ドア)
  const frame = solid(0xb8bec4, 0.3, 0.9);
  for (let i = 0; i < 3; i++) {
    const cx = -9 + i * 9;
    glassB.bx(glassMat(), cx - 3, 0.1, Z1 - 0.2, cx + 3, 3.3, Z1 - 0.15);
    b.bx(frame, cx - 3.1, 0, Z1 - 0.3, cx - 2.9, 3.4, Z1 - 0.1);
    b.bx(frame, cx + 2.9, 0, Z1 - 0.3, cx + 3.1, 3.4, Z1 - 0.1);
    b.bx(frame, cx - 3.1, 3.3, Z1 - 0.3, cx + 3.1, 3.5, Z1 - 0.1);
    b.bx(frame, cx - 0.05, 0, Z1 - 0.3, cx + 0.05, 3.3, Z1 - 0.1);
  }
  b.box(signMat('ホームセンター ティッシュ', '#e8702a', '#ffffff', false), 0, 5.0, Z1 - 0.3, 14, 1.8, 0.2);

  // 床の通路ライン
  for (let x = X0 + 4; x < X1; x += 18) b.bx(solid(0xe8c020, 0.6), x, 0.003, Z0 + 1, x + 0.15, 0.006, Z1 - 1);

  // 2F スラブ
  const holes: Rect[] = [{ x0: -16, z0: -11, x1: 16, z1: 11 }];
  const stairDefs = [
    { x: -42.4, z: 27.8, dir: -1 },
    { x: -42.4, z: -27.8, dir: 1 },
    { x: 42.4, z: 27.8, dir: -1 },
    { x: 42.4, z: -27.8, dir: 1 },
  ];
  rng.shuffle(stairDefs);
  const stairs = stairDefs.slice(0, 2 + rng.int(0, 1));
  const RISE = H1 / 34,
    TREAD = 0.27;
  const stairRects: Rect[] = [];
  for (const s of stairs) {
    const run = 34 * TREAD;
    const zEnd = s.z + s.dir * run;
    const r: Rect = { x0: s.x - 1.6, x1: s.x + 1.6, z0: Math.min(s.z, zEnd) - 0.1, z1: Math.max(s.z, zEnd) + 0.1 };
    stairRects.push(r);
    holes.push(r);
    const sm = solid(0x8a8e92, 0.55, 0.4);
    for (let i = 0; i < 34; i++) {
      const za = s.z + s.dir * i * TREAD,
        zb = s.z + s.dir * (i + 1) * TREAD;
      b.bx(i % 2 ? sm : solid(0x9a9ea2, 0.55, 0.4), s.x - 1.5, 0, Math.min(za, zb), s.x + 1.5, (i + 1) * RISE, Math.max(za, zb), { solid: true });
      b.bx(solid(0xe8c020, 0.6), s.x - 1.5, (i + 1) * RISE, za + (zb - za) * 0.0 - (s.dir > 0 ? 0 : 0.04), s.x + 1.5, (i + 1) * RISE + 0.006, za + (s.dir > 0 ? 0.04 : 0));
    }
    // 手すり
    for (const sx of [-1.6, 1.6]) {
      b.rod(frame, new THREE.Vector3(s.x + sx, 1.0, s.z), new THREE.Vector3(s.x + sx, H1 + 1.0, zEnd), 0.03, 6);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const zz = s.z + (zEnd - s.z) * t,
          hh = H1 * t;
        b.rod(frame, new THREE.Vector3(s.x + sx, hh, zz), new THREE.Vector3(s.x + sx, hh + 1.0, zz), 0.02, 5);
      }
    }
    b.box(signMat('2F ↑', '#1f5fb8', '#ffffff'), s.x, 3.0, s.z, 3, 0.8, 0.1);
  }
  let slab: Rect[] = [{ x0: X0, z0: Z0, x1: X1, z1: Z1 }];
  for (const h of holes) slab = slab.flatMap((r) => subtract(r, h));
  const slabM = tmat('floor', 0.4, 0.05, 0xd8d4c8);
  for (const r of slab) {
    b.bx(slabM, r.x0, H1 - 0.45, r.z0, r.x1, H1, r.z1, { solid: true, tile: [4, 4] });
  }
  // 吹き抜けの手すり
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.bx(frame, Math.min(x0, x1) - 0.04, H1 + 1.05, Math.min(z0, z1) - 0.04, Math.max(x0, x1) + 0.04, H1 + 1.12, Math.max(z0, z1) + 0.04, { solid: false });
    glassB.bx(glassMat(), Math.min(x0, x1) - 0.01, H1 + 0.1, Math.min(z0, z1) - 0.01, Math.max(x0, x1) + 0.01, H1 + 1.05, Math.max(z0, z1) + 0.01);
    b.col((x0 + x1) / 2, H1 + 0.55, (z0 + z1) / 2, Math.max(0.12, Math.abs(x1 - x0)), 1.1, Math.max(0.12, Math.abs(z1 - z0)));
    for (let i = 0; i <= len / 2; i++) {
      const t = i / Math.max(1, len / 2);
      b.cyl(frame, x0 + (x1 - x0) * t, H1, z0 + (z1 - z0) * t, 0.03, 0.03, 1.1, 6);
    }
  };
  const A = holes[0];
  rail(A.x0, A.z0, A.x1, A.z0);
  rail(A.x0, A.z1, A.x1, A.z1);
  rail(A.x0, A.z0, A.x0, A.z1);
  rail(A.x1, A.z0, A.x1, A.z1);
  for (const r of stairRects) {
    rail(r.x0, r.z0, r.x0, r.z1);
    rail(r.x1, r.z0, r.x1, r.z1);
    if (r.z0 < 0) rail(r.x0, r.z0, r.x1, r.z0);
    else rail(r.x0, r.z1, r.x1, r.z1);
  }

  // 屋根・梁・照明
  roofB.bx(solid(0x9ea4a8, 0.8, 0.2), X0 - T, H2, Z0 - T, X1 + T, H2 + 0.4, Z1 + T, {});
  w.addBox({ x0: X0 - T, y0: H2, z0: Z0 - T, x1: X1 + T, y1: H2 + 0.4, z1: Z1 + T });
  const beam = solid(0x4a5258, 0.5, 0.6);
  const lightM = solid(0xfffbe8, 0.4, 0, { emissive: new THREE.Color(0xfff6d8), emissiveIntensity: 1.1 });
  for (let x = X0 + 5; x < X1; x += 10) {
    b.bx(beam, x - 0.15, H2 - 1.2, Z0, x + 0.15, H2 - 0.9, Z1);
    for (let z = Z0 + 5; z < Z1; z += 10) {
      b.bx(lightM, x - 1.5, H2 - 0.45, z - 0.2, x + 1.5, H2 - 0.35, z + 0.2);
      b.bx(beam, x - 1.6, H2 - 0.4, z - 0.25, x + 1.6, H2 - 0.3, z + 0.25);
    }
  }
  for (let z = Z0 + 6; z < Z1; z += 12) b.bx(beam, X0, H2 - 2.2, z - 0.1, X1, H2 - 2.0, z + 0.1);
  // 天窓
  glassB.bx(glassMat(), A.x0, H2 - 0.2, A.z0, A.x1, H2 - 0.15, A.z1);
  // 照明 (ポイントライト風に見せるための柱)
  const columnM = solid(0xd8d8d0, 0.8);
  for (const cx of [-30, 30]) for (const cz of [-12, 12]) b.bx(columnM, cx - 0.4, 0, cz - 0.4, cx + 0.4, H1, cz + 0.4, { solid: true });

  // 棚
  const orient = rng.chance(0.5); // true: 行がX方向
  const typePick = () => rng.pick(['gondola', 'gondola', 'rack', 'rack', 'low'] as const);

  const spawnAt = (x: number, y: number, z: number) => w.spawns.push({ x, y, z, kind: 'shelf' });
  const mapp = (u: number, v: number): [number, number] => (orient ? [u, v] : [v, u]);
  const ubx = (m: THREE.Material, y0: number, u0: number, v0: number, u1: number, v1: number, y1: number, solidB = false) => {
    const [xa, za] = mapp(u0, v0),
      [xb, zb] = mapp(u1, v1);
    b.bx(m, Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), { solid: solidB });
  };

  function segment(level: number, u0: number, u1: number, v: number, type: 'gondola' | 'rack' | 'low', fill: number) {
    const y0 = level;
    const [bx0, bz0] = mapp(u0, v - 0.5);
    const [bx1, bz1] = mapp(u1, v + 0.5);
    const rect: Rect = { x0: Math.min(bx0, bx1), x1: Math.max(bx0, bx1), z0: Math.min(bz0, bz1), z1: Math.max(bz0, bz1) };
    if (level > 0) {
      if (holes.some((h) => overlap(rect, h, 1.2))) return;
      if (rect.x0 < X0 + 1 || rect.x1 > X1 - 1 || rect.z0 < Z0 + 1 || rect.z1 > Z1 - 1) return;
    } else if (stairRects.some((h) => overlap(rect, h, 1.0))) return;
    const hh = type === 'rack' ? 4.6 : type === 'gondola' ? 1.95 : 0.95;
    const levels = type === 'rack' ? [0.25, 1.15, 2.05] : type === 'gondola' ? [0.25, 0.75, 1.25, 1.75] : [0.2, 0.62];
    const post = type === 'rack' ? rackBlue : gondola;
    const beamM = type === 'rack' ? rackOrange : boardM;
    const len = u1 - u0;
    // 支柱
    for (let u = u0; u <= u1 + 0.01; u += len / Math.max(1, Math.round(len / 1.25))) {
      for (const dv of [-0.45, 0.45]) ubx(post, y0, u - 0.04, v + dv - 0.04, u + 0.04, v + dv + 0.04, y0 + hh);
    }
    // 当たり判定（棚全体）
    {
      const [xa, za] = mapp(u0, v - 0.5),
        [xb, zb] = mapp(u1, v + 0.5);
      w.addBox({ x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb), y0: y0, y1: y0 + hh });
    }
    if (type !== 'rack') ubx(boardM, y0, u0, v - 0.02, u1, v + 0.02, y0 + hh); // 背板
    const endc = solid(COLS[(Math.abs(Math.round(u0 + v)) + level) % COLS.length], 0.5);
    for (const lv of levels) {
      ubx(type === 'rack' ? woodDeck : beamM, y0 + lv - 0.04, u0, v - 0.48, u1, v + 0.48, y0 + lv + 0.0);
      if (type === 'rack') {
        ubx(beamM, y0 + lv - 0.14, u0, v - 0.46, u1, v - 0.42, y0 + lv - 0.04);
        ubx(beamM, y0 + lv - 0.14, u0, v + 0.42, u1, v + 0.46, y0 + lv - 0.04);
      } else ubx(endc, y0 + lv - 0.01, u0, v - 0.5, u1, v - 0.47, y0 + lv + 0.07);
      for (let u = u0 + 0.5; u < u1; u += 0.85) {
        for (const dv of [-0.22, 0.22]) {
          if (rng.chance(fill)) {
            const [sx, sz] = mapp(u + rng.range(-0.1, 0.1), v + dv);
            spawnAt(sx, y0 + lv, sz);
          } else if (rng.chance(0.18)) {
            const [sx, sz] = mapp(u, v + dv);
            cardboard(b, sx, y0 + lv, sz, 0.5, rng.range(0.2, 0.4), 0.4);
          }
        }
      }
    }
    if (type === 'rack') {
      // 上段は段ボール・荷物
      for (const lv of [2.95, 3.85]) {
        ubx(woodDeck, y0 + lv - 0.04, u0, v - 0.48, u1, v + 0.48, y0 + lv);
        for (let u = u0 + 0.5; u < u1; u += 0.9) {
          const [sx, sz] = mapp(u, v + (rng.chance(0.5) ? 0.2 : -0.2));
          cardboard(b, sx, y0 + lv, sz, 0.7, rng.range(0.5, 0.85), 0.6, orient ? 0 : Math.PI / 2);
        }
      }
    }
    // 棚番号の看板
    if (type !== 'low') {
      const [sx, sz] = mapp(u0 + len / 2, v - 0.52);
      const flip = orient ? 0 : -Math.PI / 2;
      b.box(signMat(`${(Math.abs(Math.round(u0 * 3 + v)) % 30) + 1}`, '#ffffff', '#1f5fb8'), sx, y0 + hh + 0.12, sz, 0.5, 0.3, 0.03, { ry: flip });
    }
  }

  function layer(level: number, rowStep: number, v0: number, v1: number, fill: number, gapP: number) {
    const uMin = level ? -40 : -41,
      uMax = level ? 40 : 41;
    // 行方向がX: u=x, v=z / 行方向がZ: u=z, v=x
    const vA = orient ? v0 : -42 + 3,
      vB = orient ? v1 : 42 - 3;
    const uLo = orient ? uMin : -26,
      uHi = orient ? uMax : 22;
    let rowIdx = 0;
    for (let v = vA; v <= vB; v += rowStep) {
      const type = typePick();
      let u = uLo;
      while (u < uHi - 3) {
        const len = rng.pick([3.75, 5, 5, 6.25]);
        const e = Math.min(uHi, u + len);
        if (e - u > 2.4 && !rng.chance(gapP)) segment(level, u, e, v, type, fill);
        u = e + (rng.chance(0.35) ? 3 : 0.0);
        if (rng.chance(0.3)) u += 0.01;
      }
      if (rowIdx % 2 === 0 && type !== 'low') {
        const [sx, sz] = mapp(uLo + 0.5, v);
        const txt = rng.pick(SIGNS);
        b.box(signMat(txt, '#1f5fb8', '#ffffff'), sx, level + 4.8 + (level ? 0 : 0.2), sz, orient ? 0.2 : 2.6, 0.7, orient ? 2.6 : 0.2, {});
        for (const o of [-1, 1]) {
          const [wx, wz] = mapp(uLo + 0.5, v + o * 1.1);
          b.rod(frame, new THREE.Vector3(wx, level + 5.1, wz), new THREE.Vector3(wx, level + 5.8, wz), 0.01, 4);
        }
      }
      rowIdx++;
    }
  }
  layer(0, 5.5, -24, 20, 0.55, 0.12);
  // 2F: 疎らな棚 + 家具コーナー
  layer(H1, 7.5, -24, 24, 0.55, 0.25);

  // 吹き抜け周辺の島陳列（1F）
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const ix = Math.cos(ang) * 10,
      iz = Math.sin(ang) * 5.5;
    pallet(b, ix, iz);
    cardboard(b, ix, 0.17, iz, 0.9, 0.7, 0.8, ang, true);
    for (let k = 0; k < 3; k++) spawnAt(ix + (k - 1) * 0.5, 0.9 + (k ? 0 : 0), iz + 0.0);
  }
  tree(b, 0, 0, 0, 1.6, 0, rng);
  plant(b, -8, 0, 0, 1.4);
  plant(b, 8, 0, 0, 1.4);
  // 家具コーナー(2F) ベッド・ソファ
  const fx = rng.pick([-30, 30]);
  for (let i = 0; i < 3; i++) {
    const bz = -20 + i * 6.5;
    b.bx(solid(0x6a4a2a, 0.6), fx - 1.0, H1, bz - 1.0, fx + 1.0, H1 + 0.35, bz + 1.0, { solid: true });
    b.bx(solid(0xe8e4dc, 0.9), fx - 0.95, H1 + 0.35, bz - 0.95, fx + 0.95, H1 + 0.6, bz + 0.95);
    b.bx(solid(0x6a8ac8, 0.9), fx - 0.95, H1 + 0.6, bz - 0.2, fx + 0.95, H1 + 0.66, bz + 0.95);
    b.bx(solid(0x6a4a2a, 0.6), fx - 1.0, H1, bz - 1.05, fx + 1.0, H1 + 1.1, bz - 0.95);
    spawnAt(fx, H1 + 0.7, bz + 0.5);
    spawnAt(fx + 0.4, H1 + 0.7, bz - 0.5);
  }
  // レジカウンター
  for (let i = 0; i < 4; i++) {
    const cx = -14 + i * 9.5 - (i > 1 ? 0 : 0);
    b.bx(solid(0xd8dcde, 0.4, 0.2), cx - 1.8, 0, 21.5, cx + 0.2, 1.0, 22.7, { solid: true });
    b.bx(solid(0x1a1a1c, 0.6), cx - 1.7, 1.0, 21.6, cx - 0.2, 1.04, 22.6);
    b.bx(solid(0x2a2a30, 0.4), cx - 1.3, 1.04, 22.2, cx - 0.7, 1.4, 22.6);
    b.bx(solid(0x58d8a8, 0.3, 0, { emissive: new THREE.Color(0x58d8a8), emissiveIntensity: 0.4 }), cx - 1.25, 1.2, 22.18, cx - 0.75, 1.36, 22.2);
    b.box(signMat(String(i + 1), '#e8702a', '#ffffff'), cx - 0.8, 4.0, 22, 1, 0.6, 0.1);
    b.rod(frame, new THREE.Vector3(cx - 0.8, 3.7, 22), new THREE.Vector3(cx - 0.8, 4.6, 22), 0.02, 4);
    b.rod(frame, new THREE.Vector3(cx - 0.8, 4.6, 22), new THREE.Vector3(cx - 0.8, H2 - 1, 22), 0.015, 4);
  }
  // 荷物の山
  for (let i = 0; i < 10; i++) {
    const x = rng.range(-42, 42),
      z = rng.pick([-28.2, 28.2]) * 1;
    if (Math.abs(z) > 28 && (z > 0 ? Math.abs(x) < 24 : false)) continue;
    cardboard(b, x, 0, z, 0.8, 0.8, 0.7, rng.range(0, 3), true);
    crate(b, x + 1.2, 0, z, 0.7, 0.5, 0.5, rng.pick(COLS));
  }

  // 入口〜レジ前のスペースに最大50人分のスタート地点（10列×5行）
  for (const z of [27.6, 26.5, 28.7, 25.4, 24.3]) for (let i = 0; i < 10; i++) w.starts.push({ x: -9 + i * 2, y: 0, z });
  w.group.add(b.build(true, true));
  const rg = roofB.build(false, true);
  w.group.add(rg);
  const gg = glassB.build(false, true);
  gg.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).renderOrder = 2) : null));
  w.group.add(gg);
  w.terrain = () => 0;
  flushProps(w.group);
  return w;
}
