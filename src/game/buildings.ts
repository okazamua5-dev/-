import * as THREE from 'three';
import { Builder, World } from './builder';
import { solid, facade, tmat, signMat, glassMat, labelMat, TW, TH } from './textures';
import { RNG } from './util';
import { acUnit, plant, vending, cardboard, trashBin, sign, tree } from './deco';

export const FH = TH; // 3.6
const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** ローカル座標(前面=+z)→ワールド変換付きビルダー */
export class Fr {
  yaw: number;
  constructor(
    public b: Builder,
    public glass: Builder,
    public w: World,
    public ox: number,
    public oz: number,
    public rot: number,
    public rng: RNG,
  ) {
    this.yaw = (rot * PI) / 2;
  }
  X(lx: number, lz: number) {
    return [this.ox + lx, this.ox + lz, this.ox - lx, this.ox - lz][this.rot];
  }
  Z(lx: number, lz: number) {
    return [this.oz + lz, this.oz - lx, this.oz - lz, this.oz + lx][this.rot];
  }
  bx(m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: { solid?: boolean; tile?: [number, number] } = {}, glass = false) {
    const ax = this.X(x0, z0),
      az = this.Z(x0, z0),
      bx = this.X(x1, z1),
      bz = this.Z(x1, z1);
    (glass ? this.glass : this.b).bx(m, ax, y0, az, bx, y1, bz, o);
  }
  box(m: THREE.Material, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, o: { solid?: boolean; tile?: [number, number] } = {}) {
    this.bx(m, cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, o);
  }
  col(lx: number, y: number, lz: number, sx: number, sy: number, sz: number) {
    const odd = this.rot % 2 === 1;
    this.b.col(this.X(lx, lz), y, this.Z(lx, lz), odd ? sz : sx, sy, odd ? sx : sz);
  }
  spawn(lx: number, y: number, lz: number, kind: 'shelf' | 'floor' | 'street' = 'floor') {
    this.w.spawns.push({ x: this.X(lx, lz), y, z: this.Z(lx, lz), kind });
  }
  coin(lx: number, y: number, lz: number) {
    this.w.coinSpots.push({ x: this.X(lx, lz), y, z: this.Z(lx, lz) });
  }
  rod(m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r: number) {
    this.b.rod(m, V(this.X(a.x, a.z), a.y, this.Z(a.x, a.z)), V(this.X(c.x, c.z), c.y, this.Z(c.x, c.z)), r, 5);
  }
}

const metal = () => solid(0x8c9298, 0.4, 0.8);
const dark = () => solid(0x23262a, 0.6, 0.3);
const rail = () => solid(0xc8ccd0, 0.35, 0.8);

/** 階段: z0→z1に向かい y0→y1 へ上る。薄い踏板 */
export function flight(fr: Fr, xc: number, z0: number, z1: number, y0: number, y1: number, width: number, steps: number, mat: THREE.Material, rails = true) {
  for (let i = 0; i < steps; i++) {
    const za = z0 + ((z1 - z0) * i) / steps,
      zb = z0 + ((z1 - z0) * (i + 1)) / steps;
    const top = y0 + ((y1 - y0) * (i + 1)) / steps;
    fr.bx(mat, xc - width / 2, top - 0.3, Math.min(za, zb), xc + width / 2, top, Math.max(za, zb), { solid: true });
    fr.bx(solid(0xe8e0c0, 0.7), xc - width / 2, top - 0.005, za, xc + width / 2, top + 0.003, za + Math.sign(zb - za) * 0.04);
  }
  if (rails) {
    for (const s of [-1, 1]) {
      fr.rod(rail(), V(xc + (s * width) / 2, y0 + 0.9, z0), V(xc + (s * width) / 2, y1 + 0.9, z1), 0.025);
      const n = Math.max(2, Math.floor(steps / 4));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        fr.rod(rail(), V(xc + (s * width) / 2, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t), V(xc + (s * width) / 2, y0 + (y1 - y0) * t + 0.9, z0 + (z1 - z0) * t), 0.015);
      }
    }
  }
}

export interface BOpt {
  style: string;
  ground?: string;
  door?: boolean;
  interior?: 'lobby' | 'shop' | 'konbini' | 'office' | 'none';
  signs?: { text: string; bg: string; fg: string }[];
  balconies?: boolean;
  fireEscape?: boolean;
  ac?: boolean;
  ledge?: boolean;
  rooftop?: boolean;
  awning?: number;
  wallTint?: number;
}

interface Hole {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export function building(fr: Fr, w: number, d: number, n: number, o: BOpt) {
  const rng = fr.rng;
  const t = 0.4;
  const hw = w / 2,
    hd = d / 2;
  const st = facade(o.style);
  const gst = facade(o.ground || (o.door ? 'store' : 'shutter'));
  const tile: [number, number] = [TW, TH];
  const H = n * FH;
  const dw = Math.min(4.0, w - 3);
  const door = !!o.door;
  // === 外壁 ===
  // 前面
  if (door) {
    fr.bx(gst, -hw, 0, hd - t, -dw / 2, FH, hd, { solid: true, tile });
    fr.bx(gst, dw / 2, 0, hd - t, hw, FH, hd, { solid: true, tile });
    fr.bx(gst, -dw / 2, 2.9, hd - t, dw / 2, FH, hd, { solid: true, tile });
    // 自動ドア枠・ガラス
    fr.bx(rail(), -dw / 2 - 0.08, 0, hd - 0.3, -dw / 2, 2.95, hd + 0.02);
    fr.bx(rail(), dw / 2, 0, hd - 0.3, dw / 2 + 0.08, 2.95, hd + 0.02);
    fr.bx(rail(), -dw / 2, 2.75, hd - 0.3, dw / 2, 2.95, hd + 0.02);
    fr.bx(glassMat(), -dw / 2 - 0.01, 0.05, hd - 0.12, -0.05, 2.75, hd - 0.1, {}, true); // 片側ガラス(引き戸)
    fr.bx(rail(), -0.05, 0, hd - 0.14, 0.05, 2.75, hd - 0.08);
    fr.bx(glassMat(), 0.05, 0.05, hd - 0.2, dw / 2 - 0.01, 2.75, hd - 0.18, {}, true);
    fr.bx(solid(0x1a1a1a, 0.5), -dw / 2, 2.75, hd + 0.0, dw / 2, 2.95, hd + 0.12);
    fr.bx(solid(0x3a8a4a, 0.4, 0, { emissive: new THREE.Color(0x3a8a4a), emissiveIntensity: 0.5 }), -0.3, 2.78, hd + 0.121, 0.3, 2.92, hd + 0.13);
    // マット
    fr.bx(solid(0x2a2a2e, 0.95), -dw / 2 + 0.2, 0.0, hd - 1.2, dw / 2 - 0.2, 0.02, hd + 0.9);
  } else fr.bx(gst, -hw, 0, hd - t, hw, FH, hd, { solid: true, tile });
  if (n > 1) fr.bx(st, -hw, FH, hd - t, hw, H, hd, { solid: true, tile });
  // 背面・側面
  fr.bx(o.door ? st : gst, -hw, 0, -hd, hw, FH, -hd + t, { solid: true, tile });
  if (n > 1) fr.bx(st, -hw, FH, -hd, hw, H, -hd + t, { solid: true, tile });
  fr.bx(st, -hw, 0, -hd + t, -hw + t, H, hd - t, { solid: true, tile });
  fr.bx(st, hw - t, 0, -hd + t, hw, H, hd - t, { solid: true, tile });
  // 床
  const interior = o.interior || 'none';
  const floorM = interior === 'lobby' ? tmat('floor', 0.25, 0.1, 0xe8e4dc) : interior === 'konbini' ? tmat('floor', 0.3, 0.05, 0xf0f0ee) : interior === 'office' ? tmat('carpet', 0.95) : tmat('woodfloor', 0.6);
  fr.bx(floorM, -hw + t, 0, -hd + t, hw - t, 0.04, hd - t, { solid: true, tile: [4, 4] });
  // 外装ディテール
  if (o.ledge !== false) {
    for (let f = 1; f < n; f++) {
      fr.bx(solid(0xc8c4b8, 0.8), -hw - 0.12, f * FH - 0.12, hd - 0.1, hw + 0.12, f * FH + 0.06, hd + 0.14);
      if (f % 2 === 0) fr.bx(solid(0xc8c4b8, 0.8), -hw - 0.12, f * FH - 0.12, -hd - 0.14, hw + 0.12, f * FH + 0.06, -hd + 0.1);
    }
    for (const sx of [-hw, hw - 0.2]) fr.bx(solid(0xbdb8ac, 0.85), sx - 0.1, 0, hd - 0.1, sx + 0.3, H, hd + 0.18); // 角の柱型
  }
  // 屋根
  const roofM = tmat('concrete', 0.95, 0, 0x9a9a96);
  fr.bx(roofM, -hw - 0.1, H, -hd - 0.1, hw + 0.1, H + 0.4, hd + 0.1, { solid: true, tile: [4, 4] });
  fr.bx(solid(0xb8b4aa, 0.85), -hw - 0.15, H + 0.4, -hd - 0.15, hw + 0.15, H + 1.1, -hd + 0.05);
  fr.bx(solid(0xb8b4aa, 0.85), -hw - 0.15, H + 0.4, hd - 0.05, hw + 0.15, H + 1.1, hd + 0.15);
  fr.bx(solid(0xb8b4aa, 0.85), -hw - 0.15, H + 0.4, -hd, -hw + 0.05, H + 1.1, hd);
  fr.bx(solid(0xb8b4aa, 0.85), hw - 0.05, H + 0.4, -hd, hw + 0.15, H + 1.1, hd);
  if (n > 2) fr.bx(roofM, -hw + t, 2 * FH - 0.3, -hd + t, hw - t, 2 * FH, hd - t, { tile: [4, 4] });
  // 屋上設備
  if (o.rooftop !== false) {
    const k = Math.min(4, Math.floor(w / 3));
    for (let i = 0; i < k; i++) acUnit(fr.b, fr.X(-hw + 1.5 + i * 2.2, -hd + 1.5), H + 0.4, fr.Z(-hw + 1.5 + i * 2.2, -hd + 1.5), fr.yaw, 1.7);
    if (w > 6 && d > 6) {
      // 給水タンク
      const tx = hw - 2,
        tz = hd - 2.2;
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fr.rod(metal(), V(tx + a * 0.8, H + 0.4, tz + c * 0.8), V(tx + a * 0.8, H + 2.0, tz + c * 0.8), 0.06);
      fr.b.cyl(solid(0xb8bcc0, 0.4, 0.7), fr.X(tx, tz), H + 2.0, fr.Z(tx, tz), 1.1, 1.1, 1.6, 14);
      fr.b.cyl(solid(0xa8acb0, 0.4, 0.7), fr.X(tx, tz), H + 3.6, fr.Z(tx, tz), 0.2, 1.1, 0.3, 14);
      // アンテナ
      const ax = -hw + 0.8;
      fr.rod(metal(), V(ax, H + 0.4, hd - 1), V(ax, H + 6, hd - 1), 0.04);
      for (let i = 0; i < 4; i++) fr.rod(metal(), V(ax - 0.8 + i * 0.01, H + 2.5 + i * 0.9, hd - 1), V(ax + 0.8, H + 2.5 + i * 0.9, hd - 1), 0.02);
    }
    fr.bx(solid(0x9a9a92, 0.85), hw - 3.5, H + 0.4, -hd + 1, hw - 1.2, H + 2.6, -hd + 3.2); // 塔屋
    fr.bx(solid(0x4a4e52, 0.5, 0.5), hw - 3.1, H + 0.4, -hd + 3.15, hw - 1.6, H + 2.2, -hd + 3.25);
  }
  // 窓ごとの室外機・看板・バルコニー
  if (o.ac) {
    for (let f = 1; f < Math.min(n, 6); f++)
      for (const sx of [-1, 1]) {
        if (rng.chance(0.55)) acUnit(fr.b, fr.X(sx * (hw + 0.3), -hd + 2 + rng.range(0, d - 4)), f * FH + 0.3, fr.Z(sx * (hw + 0.3), -hd + 2 + rng.range(0, d - 4)), fr.yaw + sx * (PI / 2), 1);
      }
  }
  if (o.balconies) {
    for (let f = 1; f < n; f++) {
      const cnt = Math.floor(w / 3.6);
      for (let i = 0; i < cnt; i++) {
        const bx = -hw + 1.8 + i * 3.6;
        fr.bx(solid(0xd0ccc0, 0.85), bx - 1.5, f * FH + 0.05, hd, bx + 1.5, f * FH + 0.25, hd + 1.1, { solid: f < 3 });
        fr.bx(solid(0xe8eef0, 0.4, 0.6), bx - 1.5, f * FH + 0.25, hd + 1.06, bx + 1.5, f * FH + 1.2, hd + 1.1, {});
        fr.bx(rail(), bx - 1.5, f * FH + 1.15, hd, bx + 1.5, f * FH + 1.2, hd + 1.1);
        if (rng.chance(0.5)) acUnit(fr.b, fr.X(bx + 1, hd + 0.6), f * FH + 0.25, fr.Z(bx + 1, hd + 0.6), fr.yaw, 0.9);
        if (rng.chance(0.4)) fr.bx(solid(rng.pick([0xe8e4dc, 0x6a8ac8, 0xd86a6a]), 0.9), bx - 1.2, f * FH + 0.8, hd + 0.9, bx - 0.4, f * FH + 1.5, hd + 1.0); // 洗濯物・布団
      }
    }
  }
  if (o.fireEscape && n > 2) {
    const fx = hw + 0.05;
    for (let f = 1; f < Math.min(n, 5); f++) {
      fr.bx(solid(0x4a5258, 0.5, 0.7), fx, f * FH - 0.06, -hd + 1, fx + 1.4, f * FH, -hd + 3.2, {});
      fr.bx(rail(), fx + 1.35, f * FH, -hd + 1, fx + 1.4, f * FH + 1.0, -hd + 3.2);
      // ジグザグ階段
      for (let i = 0; i < 10; i++) {
        const y = (f - 1) * FH + ((i + 1) * FH) / 10;
        const zz = f % 2 ? -hd + 3.2 + i * 0.28 : -hd + 1 - i * 0.28;
        fr.bx(solid(0x4a5258, 0.5, 0.7), fx + 0.1, y - 0.04, zz, fx + 1.3, y, zz + (f % 2 ? 0.26 : -0.26));
      }
      fr.rod(rail(), V(fx + 1.35, (f - 1) * FH + 1, f % 2 ? -hd + 3.2 : -hd + 1), V(fx + 1.35, f * FH + 1, f % 2 ? -hd + 6 : -hd - 1.8), 0.025);
    }
  }
  // 看板
  if (o.signs) {
    const sgn = o.signs;
    // 袖看板（縦）
    sgn.forEach((s, i) => {
      if (i === 0) {
        fr.box(signMat(s.text, s.bg, s.fg, false), 0, FH + 0.35, hd + 0.2, Math.min(w - 1, 7), 0.9, 0.2);
      } else {
        const fl = Math.min(n - 1, 1 + i);
        const vx = i % 2 ? hw + 0.55 : -hw - 0.55;
        fr.box(signMat(s.text, s.bg, s.fg, true), vx, FH * fl + 1.4, hd - 0.4, 0.9, 3.0, 0.4);
        fr.bx(metal(), vx - 0.05, FH * fl, hd - 0.7, vx + 0.05, FH * fl + 0.1, hd - 0.1);
      }
    });
  }
  if (o.awning && door) {
    const aw = solid(o.awning, 0.8, 0, { side: THREE.DoubleSide });
    fr.bx(aw, -dw / 2 - 1, 3.1, hd, dw / 2 + 1, 3.18, hd + 1.4);
    for (let i = 0; i < 6; i++) fr.bx(solid(0xf0f0ea, 0.8), -dw / 2 - 1 + i * ((dw + 2) / 6), 3.181, hd, -dw / 2 - 1 + (i + 0.5) * ((dw + 2) / 6), 3.19, hd + 1.4);
  }

  // === 内部 ===
  if (door && interior !== 'none') {
    const stairHoles: Hole[] = [];
    const sw = 1.5;
    if (n > 1 && interior !== 'konbini') {
      // 階段: 左壁に沿って奥へ上る
      const xs = -hw + t + sw / 2 + 0.1;
      const zA = hd - 3.0,
        zB = zA - 20 * 0.27;
      if (zB > -hd + 1.5) {
        flight(fr, xs, zA, zB, 0.04, FH, sw, 20, tmat('concrete', 0.9, 0, 0xc8c4b8));
        stairHoles.push({ x0: xs - sw / 2 - 0.05, z0: zB - 0.05, x1: xs + sw / 2 + 0.05, z1: zA + 0.1 });
      }
    }
    // 2Fスラブ
    if (n > 1) {
      const slabM = tmat('carpet', 0.95, 0, 0xb0b8c0);
      const parts: Hole[] = [{ x0: -hw + t, z0: -hd + t, x1: hw - t, z1: hd - t }];
      let cur = parts;
      for (const h of stairHoles) {
        cur = cur.flatMap((r) => {
          if (h.x0 >= r.x1 || h.x1 <= r.x0 || h.z0 >= r.z1 || h.z1 <= r.z0) return [r];
          const out: Hole[] = [];
          if (h.x0 > r.x0) out.push({ x0: r.x0, z0: r.z0, x1: h.x0, z1: r.z1 });
          if (h.x1 < r.x1) out.push({ x0: h.x1, z0: r.z0, x1: r.x1, z1: r.z1 });
          const a = Math.max(r.x0, h.x0),
            c = Math.min(r.x1, h.x1);
          if (h.z0 > r.z0) out.push({ x0: a, z0: r.z0, x1: c, z1: h.z0 });
          if (h.z1 < r.z1) out.push({ x0: a, z0: h.z1, x1: c, z1: r.z1 });
          return out;
        });
      }
      for (const r of cur) fr.bx(slabM, r.x0, FH - 0.3, r.z0, r.x1, FH, r.z1, { solid: true, tile: [4, 4] });
      for (const h of stairHoles) {
        fr.bx(rail(), h.x1, FH, h.z0, h.x1 + 0.04, FH + 1.0, h.z1, { solid: true });
        fr.bx(rail(), h.x0, FH, h.z0 - 0.04, h.x1, FH + 1.0, h.z0, { solid: false });
      }
      // 2Fの内装: デスク・パーティション
      const rows = Math.max(1, Math.floor((d - 5) / 3.2));
      for (let r = 0; r < rows; r++) {
        const z = -hd + 2.2 + r * 3.2;
        for (let c = 0; c < Math.floor((w - 6) / 2.4); c++) {
          const x = -hw + 4.5 + c * 2.4;
          if (stairHoles.some((h) => x > h.x0 - 1.5 && x < h.x1 + 1.5 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
          fr.bx(tmat('wood', 0.5, 0, 0xe0c8a0), x - 0.8, FH + 0.7, z - 0.4, x + 0.8, FH + 0.75, z + 0.4, { solid: true });
          fr.bx(dark(), x - 0.8, FH, z - 0.4, x - 0.74, FH + 0.7, z + 0.4);
          fr.bx(dark(), x + 0.74, FH, z - 0.4, x + 0.8, FH + 0.7, z + 0.4);
          fr.bx(solid(0x15181c, 0.3, 0.2), x - 0.25, FH + 0.75, z - 0.2, x + 0.25, FH + 1.1, z - 0.15); // モニター
          fr.bx(solid(0x4a8ac8, 0.2, 0, { emissive: new THREE.Color(0x4a8ac8), emissiveIntensity: 0.4 }), x - 0.23, FH + 0.78, z - 0.14, x + 0.23, FH + 1.08, z - 0.13);
          fr.bx(solid(0x2a2a30, 0.7), x - 0.25, FH, z + 0.5, x + 0.25, FH + 0.5, z + 0.95); // 椅子
          if (rng.chance(0.5)) fr.spawn(x + rng.range(-0.4, 0.4), FH + 0.75, z + 0.1, 'floor');
        }
        if (r % 2 === 0) fr.bx(solid(0x8a9aa8, 0.9), -hw + 3.5, FH, z + 1.5, hw - 1, FH + 1.2, z + 1.56);
      }
      plant(fr.b, fr.X(hw - 1, -hd + 1), FH, fr.Z(hw - 1, -hd + 1), 1.2);
      fr.spawn(hw - 1.5, FH, 0, 'floor');
      fr.spawn(0, FH, hd - 1.5, 'floor');
    }
    // 1Fの内装
    if (interior === 'lobby' || interior === 'office') {
      // 受付カウンター(L字)
      fr.bx(tmat('wood', 0.4, 0, 0xc8a070), -1.5, 0.04, -hd + 3, 3.5, 1.1, -hd + 3.9, { solid: true });
      fr.bx(solid(0xe8e8e4, 0.3), -1.5, 1.1, -hd + 2.9, 3.5, 1.15, -hd + 4.0);
      fr.bx(solid(0x3a4048, 0.4), 3.5, 0.04, -hd + 3, 4.4, 1.1, -hd + 6.5, { solid: true });
      fr.bx(solid(0x15181c, 0.3), 0, 1.15, -hd + 3.3, 0.6, 1.5, -hd + 3.35);
      fr.box(signMat('受付', '#1f3a6a', '#ffffff'), 1, 2.4, -hd + 0.6, 2.4, 0.7, 0.1);
      // ソファ・観葉植物
      fr.bx(solid(0x3a4a5a, 0.9), hw - 2.6, 0.04, 1, hw - 0.6, 0.5, 4, { solid: true });
      fr.bx(solid(0x3a4a5a, 0.9), hw - 0.9, 0.5, 1, hw - 0.6, 1.0, 4);
      fr.bx(tmat('wood', 0.4), hw - 3.6, 0.04, 2, hw - 3.0, 0.4, 3, { solid: true });
      plant(fr.b, fr.X(hw - 1, hd - 1.5), 0.04, fr.Z(hw - 1, hd - 1.5), 1.5);
      plant(fr.b, fr.X(-hw + 3.2, -hd + 1.2), 0.04, fr.Z(-hw + 3.2, -hd + 1.2), 1.4);
      // エレベーター
      fr.bx(solid(0xc8ccd0, 0.3, 0.9), hw - 4, 0.04, -hd + t, hw - 1.5, 2.6, -hd + t + 0.15, { solid: true });
      fr.bx(solid(0x15181c, 0.2, 0.8), hw - 3.8, 0.04, -hd + t + 0.15, hw - 2.7, 2.3, -hd + t + 0.17);
      fr.bx(solid(0x15181c, 0.2, 0.8), hw - 2.6, 0.04, -hd + t + 0.15, hw - 1.7, 2.3, -hd + t + 0.17);
      fr.spawn(1, 1.15, -hd + 3.5, 'floor');
      fr.spawn(hw - 3.3, 0.4, 2.5, 'floor');
      fr.spawn(-1, 0.04, 0, 'floor');
      fr.coin(0, 0.5, 2);
      fr.coin(-2, 0.5, -1);
    } else if (interior === 'shop') {
      const rowsN = Math.max(2, Math.floor((d - 5) / 3));
      for (let r = 0; r < rowsN; r++) {
        const z = -hd + 2.5 + r * 3;
        if (z > hd - 4 || (n > 1 && z > hd - 6.5 && false)) continue;
        const x0 = -hw + 3.5,
          x1 = hw - 1.5;
        fr.bx(solid(0xcfd3d6, 0.5, 0.4), x0, 0.04, z - 0.4, x1, 1.8, z + 0.4, { solid: true });
        for (const lv of [0.3, 0.8, 1.3]) {
          fr.bx(solid(0x7a8288, 0.5, 0.4), x0, lv, z - 0.45, x1, lv + 0.04, z + 0.45);
          for (let x = x0 + 0.6; x < x1; x += 0.9) {
            if (rng.chance(0.5)) fr.spawn(x, lv + 0.04, z + rng.pick([-0.2, 0.2]), 'shelf');
            else if (rng.chance(0.4)) cardboard(fr.b, fr.X(x, z), lv + 0.04, fr.Z(x, z), 0.5, 0.3, 0.4, fr.yaw);
          }
        }
      }
      fr.bx(tmat('wood', 0.5), hw - 3.5, 0.04, hd - 2.5, hw - 0.5, 1.05, hd - 1.7, { solid: true });
      fr.bx(solid(0x15181c, 0.4), hw - 2.5, 1.05, hd - 2.3, hw - 1.7, 1.4, hd - 2.0);
      fr.coin(hw - 3, 0.5, 0);
    }
    plant(fr.b, fr.X(-hw + 0.9, hd - 1), 0.04, fr.Z(-hw + 0.9, hd - 1), 1.2);
  }
}

/** コンビニエンスストア */
export function konbini(fr: Fr, w = 14, d = 11) {
  const rng = fr.rng;
  const hw = w / 2,
    hd = d / 2;
  building(fr, w, d, 1, { style: 'store', ground: 'store', door: true, interior: 'konbini', rooftop: true, ledge: false });
  // 外: ブルー/グリーンの看板
  fr.box(signMat('ナインマート 24', '#1f8a5a', '#ffffff'), 0, 4.2, hd + 0.2, w - 1, 1.1, 0.4);
  fr.bx(solid(0xf0f0ee, 0.4), -hw, 3.4, hd, hw, 3.7, hd + 0.8);
  fr.bx(solid(0x1f8a5a, 0.4), -hw, 3.55, hd, hw, 3.62, hd + 0.8);
  // 看板ポール
  fr.b.cyl(solid(0xc8ccd0, 0.4, 0.8), fr.X(hw + 2, hd + 3), 0, fr.Z(hw + 2, hd + 3), 0.12, 0.14, 6, 10, true);
  fr.box(signMat('24H', '#1f8a5a', '#ffffff'), hw + 2, 6.4, hd + 3, 2, 1.4, 0.3);
  // 内装: 商品棚3列
  for (let r = 0; r < 3; r++) {
    const z = -hd + 3.6 + r * 2.2;
    const x0 = -hw + 3,
      x1 = hw - 3;
    fr.bx(solid(0xe8e8e4, 0.5, 0.2), x0, 0.04, z - 0.3, x1, 1.6, z + 0.3, { solid: true });
    for (const lv of [0.3, 0.7, 1.1, 1.45]) {
      for (let x = x0 + 0.4; x < x1; x += 0.7) {
        if (rng.chance(0.6)) fr.spawn(x, lv, z + rng.pick([-0.15, 0.15]), 'shelf');
        const c = rng.pick([0xd8382c, 0x2f6fc8, 0xe8c020, 0x3aa860, 0xf0f0f0, 0xe8803a]);
        fr.bx(solid(c, 0.5), x - 0.2, lv, z - 0.25, x + 0.2, lv + 0.18, z - 0.1);
      }
    }
    fr.box(signMat(rng.pick(['お菓子', 'パン', '雑貨', '飲料', '日用品']), '#ffffff', '#1f8a5a'), (x0 + x1) / 2, 2.4, z, 1.2, 0.4, 0.05);
  }
  // 奥の冷蔵ケース
  fr.bx(solid(0xe8eaec, 0.4, 0.3), -hw + 0.6, 0.04, -hd + 0.5, hw - 0.6, 2.2, -hd + 1.4, { solid: true });
  for (let i = 0; i < 6; i++) {
    const x = -hw + 0.8 + i * ((w - 1.6) / 6);
    fr.bx(solid(0xbfe8f8, 0.05, 0.3, { emissive: new THREE.Color(0xc8f0ff), emissiveIntensity: 0.4 }), x, 0.2, -hd + 1.4, x + (w - 1.6) / 6 - 0.1, 2.0, -hd + 1.43, {});
    fr.spawn(x + 0.5, 0.9, -hd + 1.1, 'shelf');
  }
  // レジカウンター + おでん
  fr.bx(tmat('wood', 0.4, 0, 0xe8e0d0), hw - 5, 0.04, hd - 4.2, hw - 2, 1.05, hd - 3.2, { solid: true });
  fr.bx(solid(0x15181c, 0.3), hw - 3.6, 1.05, hd - 4.0, hw - 2.6, 1.4, hd - 3.8);
  fr.bx(solid(0xc8ccd0, 0.3, 0.9), hw - 5, 1.05, hd - 3.9, hw - 4.0, 1.25, hd - 3.4);
  fr.spawn(hw - 4.5, 1.25, hd - 3.7, 'shelf');
  fr.coin(hw - 3, 0.4, hd - 2.5);
  // ATM・雑誌ラック
  fr.bx(solid(0x2f6fc8, 0.4, 0.3), -hw + 0.7, 0.04, hd - 2.0, -hw + 1.7, 1.7, hd - 1.2, { solid: true });
  fr.bx(solid(0xe8c868, 0.4), -hw + 0.7, 1.2, hd - 1.4, -hw + 1.0, 1.5, hd - 1.2);
  // 外: 駐車スペース・自販機・ゴミ箱
  vending(fr.b, fr.X(-hw + 1.2, hd + 0.8), 0, fr.Z(-hw + 1.2, hd + 0.8), fr.yaw, 1);
  vending(fr.b, fr.X(-hw + 2.4, hd + 0.8), 0, fr.Z(-hw + 2.4, hd + 0.8), fr.yaw, 0);
  trashBin(fr.b, fr.X(hw - 1, hd + 0.7), 0, fr.Z(hw - 1, hd + 0.7));
  fr.spawn(-hw + 1.8, 0, hd + 1.8, 'street');
  fr.coin(0, 0.5, hd + 2);
}

/** 縦長ペンシルビル */
export function pencil(fr: Fr, w: number, d: number) {
  const rng = fr.rng;
  const n = rng.int(9, 14);
  const style = rng.pick(['glass', 'dark', 'glass', 'office']);
  building(fr, w, d, n, {
    style,
    ground: 'store',
    door: true,
    interior: 'lobby',
    ac: false,
    rooftop: true,
    signs: [
      { text: rng.pick(['新東京ビル', 'ミライタワー', 'さくらビル', 'アクアビル']), bg: '#1a2a4a', fg: '#ffffff' },
      { text: rng.pick(['カフェ', '美容室', '歯科', '英会話']), bg: '#e8e0d0', fg: '#2a2a2a' },
    ],
    awning: 0x2a3a5a,
  });
  // 屋上の赤色航空障害灯
  fr.b.cyl(solid(0xff2020, 0.3, 0, { emissive: new THREE.Color(0xff2020), emissiveIntensity: 1 }), fr.X(0, 0), n * FH + 1.1, fr.Z(0, 0), 0.2, 0.2, 0.4, 8);
}

/** 雑居ビル */
export function zakkyo(fr: Fr, w: number, d: number) {
  const rng = fr.rng;
  const n = rng.int(4, 6);
  const tenants = [
    ['居酒屋', '#8a1a1a', '#ffe8a0'], ['ラーメン', '#1a1a1a', '#ffd020'], ['カラオケ', '#6a1a8a', '#ffffff'], ['薬局', '#1a8a4a', '#ffffff'], ['麻雀', '#1a4a2a', '#f0e0a0'], ['整体院', '#e8e0d0', '#1a3a6a'], ['焼肉', '#c8281c', '#ffffff'], ['ネットカフェ', '#1a2a6a', '#80d0ff'],
  ];
  const signs = rng.shuffle([...tenants]).slice(0, 4).map((t) => ({ text: t[0], bg: t[1], fg: t[2] }));
  building(fr, w, d, n, { style: rng.pick(['tile', 'brick', 'plaster']), ground: 'store', door: true, interior: 'shop', signs, fireEscape: true, ac: true, ledge: true, awning: rng.pick([0xc8302a, 0x2a6ac8, 0x2aa860]) });
  vending(fr.b, fr.X(w / 2 - 1, d / 2 + 0.8), 0, fr.Z(w / 2 - 1, d / 2 + 0.8), fr.yaw, rng.int(0, 3));
  trashBin(fr.b, fr.X(-w / 2 + 0.8, d / 2 + 0.6), 0, fr.Z(-w / 2 + 0.8, d / 2 + 0.6));
  // 提灯と立て看板
  fr.box(solid(0xd02020, 0.6, 0, { emissive: new THREE.Color(0xd02020), emissiveIntensity: 0.5 }), -w / 4, 2.6, d / 2 + 0.5, 0.4, 0.5, 0.4);
  fr.box(signMat('営業中', '#f4f0e0', '#c82020'), -w / 2 + 2, 0.5, d / 2 + 1.0, 0.7, 1.0, 0.06);
}

/** L字ビル */
export function lshape(fr: Fr, w: number, d: number) {
  const rng = fr.rng;
  const n1 = rng.int(5, 7);
  const ww = w * 0.55;
  building(fr, ww, d, n1, { style: 'office', ground: 'store', door: true, interior: 'office', ac: true, signs: [{ text: rng.pick(['新東京商事', '大和ビル', '東都ビル']), bg: '#2a3a4a', fg: '#ffffff' }], awning: 0x2a2a30 });
  // 翼棟(別フレーム: 右側に連結)
  const wx = ww / 2 + (w - ww) / 2;
  const fr2 = new Fr(fr.b, fr.glass, fr.w, fr.X(wx, -d * 0.15), fr.Z(wx, -d * 0.15), fr.rot, rng);
  building(fr2, w - ww, d * 0.7, n1 - 2, { style: 'glass', ground: 'dark', door: false, interior: 'none', ac: false });
  // 中庭にベンチと木
  tree(fr.b, fr.X(wx, d * 0.38), 0, fr.Z(wx, d * 0.38), 1.0, 1, rng);
  fr.spawn(wx - 1, 0, d * 0.4, 'street');
  fr.coin(wx, 0.5, d * 0.35);
}

/** 団地(住棟): 外階段・外廊下 */
export function danchi(fr: Fr, w: number, d: number) {
  const rng = fr.rng;
  const n = 5;
  building(fr, w, d, n, { style: 'apt', ground: 'plaster', door: true, interior: 'lobby', balconies: true, ac: false, rooftop: true, ledge: false });
  const hw = w / 2,
    hd = d / 2;
  // 背面: 外廊下(2F,3F) + 外階段 (ホーム→3F)
  const sx = hw - 2.2;
  const bz = -hd - 0.1;
  const plat = solid(0xa8a8a0, 0.85);
  for (const f of [1, 2]) {
    fr.bx(plat, -hw + 1, f * FH - 0.25, bz - 1.6, hw - 0.2, f * FH, bz, { solid: true });
    fr.bx(solid(0xd8d4c8, 0.8), -hw + 1, f * FH, bz - 1.6, hw - 0.2, f * FH + 1.0, bz - 1.5, { solid: true });
    // 扉
    for (let x = -hw + 3; x < hw - 3; x += 4.5) fr.bx(solid(0x4a5a6a, 0.5, 0.3), x, f * FH, bz, x + 1.0, f * FH + 2.1, bz + 0.1);
    fr.spawn(-hw + 4, f * FH, bz - 0.8, 'floor');
  }
  // 階段 (地上→2F→3F) スイッチバック
  const zA = bz - 1.6;
  for (let f = 0; f < 2; f++) {
    const y0 = f * FH;
    flight(fr, sx - 0.65, zA - 0.0, zA - 4.5, y0, y0 + FH / 2, 1.2, 9, plat, true);
    fr.bx(plat, sx - 1.3, y0 + FH / 2 - 0.25, zA - 5.7, sx + 1.3, y0 + FH / 2, zA - 4.5, { solid: true });
    flight(fr, sx + 0.65, zA - 4.5, zA - 0.2, y0 + FH / 2, y0 + FH, 1.2, 9, plat, true);
  }
  // 中庭: 遊具(滑り台)と木
  const px = -hw + 6,
    pz = -hd - 7;
  fr.bx(solid(0xe8a020, 0.6), px, 0, pz, px + 1.4, 2.0, pz + 1.4, { solid: true });
  for (let i = 0; i < 12; i++) fr.bx(solid(0x4a8ac8, 0.4), px + 1.4 + i * 0.2, 2.0 - i * 0.16, pz + 0.2, px + 1.6 + i * 0.2, 2.02 - i * 0.16, pz + 1.2);
  tree(fr.b, fr.X(px + 6, pz + 1), 0, fr.Z(px + 6, pz + 1), 1.2, 1, rng);
  tree(fr.b, fr.X(px + 12, pz), 0, fr.Z(px + 12, pz), 1.1, 0, rng);
  fr.spawn(px + 3, 0, pz + 3, 'street');
  fr.coin(px + 4, 0.5, pz + 2);
  fr.coin(0, 0.5, -hd - 3);
}

/** 小規模な店舗 (アーケード用) */
export function shopSmall(fr: Fr, w: number, d: number, open: boolean, label: string, col: [string, string]) {
  const rng = fr.rng;
  const n = rng.int(2, 3);
  building(fr, w, d, n, { style: rng.pick(['plaster', 'tile', 'brick']), ground: open ? 'store' : 'shutter', door: open, interior: open ? 'shop' : 'none', signs: [{ text: label, bg: col[0], fg: col[1] }], ac: true, awning: open ? rng.pick([0xc8302a, 0xe8a020, 0x2a6ac8]) : 0, rooftop: false });
}

export { sign, tree, labelMat };
