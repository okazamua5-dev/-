// @ts-nocheck
import * as THREE from 'three';

export interface Box { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; sl?: number; hA?: number; hB?: number; tag?: string }

/** 当たり判定ワールド（AABB + 斜面付き箱） */
export class World {
  boxes: Box[] = [];
  cell = 8;
  grid = new Map<number, Box[]>();
  stamp = 0;
  mark = new WeakMap<Box, number>();
  half = 150;
  add(b: Box) {
    this.boxes.push(b);
    const c = this.cell;
    for (let ix = Math.floor(b.x0 / c); ix <= Math.floor(b.x1 / c); ix++)
      for (let iz = Math.floor(b.z0 / c); iz <= Math.floor(b.z1 / c); iz++) {
        const k = ix * 4096 + iz; let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(b);
      }
    return b;
  }
  near(x0: number, z0: number, x1: number, z1: number) {
    const c = this.cell, out: Box[] = []; const st = ++this.stamp;
    for (let ix = Math.floor(x0 / c); ix <= Math.floor(x1 / c); ix++)
      for (let iz = Math.floor(z0 / c); iz <= Math.floor(z1 / c); iz++) {
        const a = this.grid.get(ix * 4096 + iz); if (!a) continue;
        for (const b of a) if (this.mark.get(b) !== st) { this.mark.set(b, st); out.push(b); }
      }
    return out;
  }
  top(b: Box, x: number, z: number) {
    if (!b.sl) return b.y1;
    const t = b.sl === 1 ? (x - b.x0) / (b.x1 - b.x0) : (z - b.z0) / (b.z1 - b.z0);
    return b.hA + (b.hB - b.hA) * Math.max(0, Math.min(1, t));
  }
  /** 立っている地面の高さ */
  ground(x: number, z: number, y: number, step: number) {
    let g = 0;
    for (const b of this.near(x - 0.1, z - 0.1, x + 0.1, z + 0.1)) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      const t = this.top(b, x, z);
      if (t <= y + step && t > g) g = t;
    }
    return g;
  }
  /** 円柱 vs 箱の押し出し。pos は直接更新される。ぶつかったら true */
  collide(pos: THREE.Vector3, r: number, h: number, step: number) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.near(pos.x - r, pos.z - r, pos.x + r, pos.z + r)) {
        if (pos.y + h <= b.y0 + 0.05) continue;
        const cx = Math.max(b.x0, Math.min(pos.x, b.x1)), cz = Math.max(b.z0, Math.min(pos.z, b.z1));
        const dx = pos.x - cx, dz = pos.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        const t = this.top(b, cx, cz);
        if (t <= pos.y + step) continue;
        hit = true;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d); }
        else {
          const l = pos.x - b.x0, rr = b.x1 - pos.x, f = pos.z - b.z0, bk = b.z1 - pos.z; const m = Math.min(l, rr, f, bk);
          if (m === l) pos.x = b.x0 - r; else if (m === rr) pos.x = b.x1 + r; else if (m === f) pos.z = b.z0 - r; else pos.z = b.z1 + r;
        }
      }
    }
    const H = this.half;
    if (pos.x < -H) { pos.x = -H; hit = true; } if (pos.x > H) { pos.x = H; hit = true; }
    if (pos.z < -H) { pos.z = -H; hit = true; } if (pos.z > H) { pos.z = H; hit = true; }
    return hit;
  }
  solidAt(x: number, y: number, z: number) {
    for (const b of this.near(x, z, x, z)) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (y >= b.y0 && y <= this.top(b, x, z)) return true;
    }
    return false;
  }
  /** 2点間の見通し（遮蔽されていれば true） */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz);
    const n = Math.max(2, Math.ceil(len / 1.2));
    for (let i = 1; i < n; i++) { const t = i / n; if (this.solidAt(ax + dx * t, ay + dy * t, az + dz * t)) return true; }
    return false;
  }
  free(x: number, z: number, r = 1.2) {
    for (const b of this.near(x - r, z - r, x + r, z + r)) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 > 0.5) return false;
    return Math.abs(x) < this.half - 2 && Math.abs(z) < this.half - 2;
  }
}
