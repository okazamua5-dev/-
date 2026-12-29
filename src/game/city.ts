// @ts-nocheck
import * as THREE from 'three';
import { G, rng, canvasTex, glowTexture, FONT, nuGeometry } from './gfx';
import { World } from './world';

const PI = Math.PI;
const FAC: Record<string, number[]> = { office: [2.4, 3.6], glass: [1.8, 3.6], apt: [2.0, 3.0], brick: [2.6, 3.8], shop: [4.0, 3.6] };

function prismGeo(w: number, d: number, rise: number) { // 棟がz方向の三角柱
  const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [0, rise, -d / 2], a2 = [-w / 2, 0, d / 2], b2 = [w / 2, 0, d / 2], c2 = [0, rise, d / 2];
  const tris = [a, c, b, a2, b2, c2, a, a2, c2, a, c2, c, b, c, c2, b, c2, b2, a, b, b2, a, b2, a2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  g.computeVertexNormals();
  return g;
}

function drawFacade(style: string) {
  const S = 512, cs = 64;
  const mk = (fn: any) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; fn(x); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const r = rng(style.length * 77 + 5);
  const lit: boolean[][] = []; for (let i = 0; i < 8; i++) { lit.push([]); for (let j = 0; j < 8; j++) lit[i].push(r() < ({ office: 0.4, glass: 0.3, apt: 0.45, brick: 0.55, shop: 0.92 } as any)[style]); }
  const warm = ['#ffe2a0', '#ffd48a', '#fff0c0', '#bfe3ff'];
  const cell = (x: any, row: number, col: number, emi: boolean) => {
    const X = col * cs, Y = row * cs; const L = lit[row][col];
    const wc = warm[(row * 3 + col * 5) % 7 === 0 ? 3 : (row + col) % 3];
    if (style === 'office') {
      if (emi) { if (L) { x.fillStyle = wc; x.fillRect(X + 10, Y + 12, 44, 34); } return; }
      x.fillStyle = '#d4d8dd'; x.fillRect(X, Y + 50, cs, 6);
      const g = x.createLinearGradient(0, Y + 12, 0, Y + 46); g.addColorStop(0, '#3a516a'); g.addColorStop(1, '#6f8ca8'); x.fillStyle = g; x.fillRect(X + 10, Y + 12, 44, 34);
      x.strokeStyle = '#bfc5cc'; x.lineWidth = 3; x.strokeRect(X + 10, Y + 12, 44, 34); x.beginPath(); x.moveTo(X + 32, Y + 12); x.lineTo(X + 32, Y + 46); x.stroke();
    } else if (style === 'glass') {
      if (emi) { if (L) { x.fillStyle = '#dff0ff'; x.fillRect(X + 3, Y + 3, 58, 58); } return; }
      const g = x.createLinearGradient(X, Y, X + cs, Y + cs); g.addColorStop(0, '#41627f'); g.addColorStop(1, '#86aacc'); x.fillStyle = g; x.fillRect(X + 2, Y + 2, 60, 60);
      x.strokeStyle = '#e8eef4'; x.lineWidth = 3; x.strokeRect(X + 1, Y + 1, 62, 62);
    } else if (style === 'apt') {
      if (emi) { if (L) { x.fillStyle = wc; x.fillRect(X + 14, Y + 14, 36, 28); } return; }
      x.fillStyle = '#40566e'; x.fillRect(X + 14, Y + 14, 36, 28); x.strokeStyle = '#f2f2f0'; x.lineWidth = 3; x.strokeRect(X + 14, Y + 14, 36, 28);
      x.fillStyle = '#bdb8ac'; x.fillRect(X + 4, Y + 44, 56, 16); x.strokeStyle = '#7e7c76'; x.lineWidth = 2; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(X + 8 + i * 8, Y + 44); x.lineTo(X + 8 + i * 8, Y + 60); x.stroke(); }
      if ((row + col) % 3 === 0) { x.fillStyle = '#f0f0ee'; x.fillRect(X + 40, Y + 47, 18, 11); }
    } else if (style === 'brick') {
      if (emi) { if (L) { x.fillStyle = wc; x.fillRect(X + 16, Y + 14, 32, 36); } return; }
      x.fillStyle = '#d9c4b8'; x.fillRect(X, Y, cs, cs);
      x.fillStyle = '#ffffff'; for (let by = 0; by < cs; by += 6) for (let bx = (by / 6) % 2 ? -8 : 0; bx < cs; bx += 16) { const sh = 0.86 + ((bx * 7 + by * 13 + row * 5 + col * 3) % 10) / 70; x.fillStyle = `rgba(255,255,255,${sh})`; x.fillRect(X + bx + 1, Y + by + 1, 14, 4); }
      x.fillStyle = '#f6f1e6'; x.fillRect(X + 10, Y + 6, 44, 52); x.fillStyle = '#2f3d4c'; x.fillRect(X + 16, Y + 14, 32, 36); x.beginPath(); x.arc(X + 32, Y + 14, 16, PI, 0); x.fill();
      x.strokeStyle = '#f6f1e6'; x.lineWidth = 3; x.beginPath(); x.moveTo(X + 32, Y + 4); x.lineTo(X + 32, Y + 50); x.moveTo(X + 16, Y + 32); x.lineTo(X + 48, Y + 32); x.stroke();
      x.fillStyle = '#f6f1e6'; x.fillRect(X, Y + 58, cs, 6);
    } else { // shop
      const hue = ['#e04a4a', '#3a7bd5', '#2ab85a', '#f2b82a', '#d05ac0', '#f0f0f0', '#ff8a3a'][(col * 3 + 1) % 7];
      if (emi) { x.fillStyle = hue; x.fillRect(X + 2, Y + 2, 60, 12); if (L) { x.fillStyle = wc; x.fillRect(X + 4, Y + 18, 56, 40); } return; }
      x.fillStyle = hue; x.fillRect(X + 2, Y + 2, 60, 12);
      const g = x.createLinearGradient(0, Y + 18, 0, Y + 58); g.addColorStop(0, '#4a6a82'); g.addColorStop(1, '#7ea0b8'); x.fillStyle = g; x.fillRect(X + 4, Y + 18, 56, 40);
      x.strokeStyle = '#d8d8d8'; x.lineWidth = 3; x.strokeRect(X + 4, Y + 18, 56, 40); x.beginPath(); x.moveTo(X + 32, Y + 18); x.lineTo(X + 32, Y + 58); x.stroke();
    }
  };
  const map = mk((x: any) => {
    const bg: any = { office: '#eceef0', glass: '#d5dde6', apt: '#ebe7df', brick: '#e8d8cc', shop: '#efefef' };
    x.fillStyle = bg[style]; x.fillRect(0, 0, S, S);
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      if (style === 'shop') { const rr = 0; cell(x, rr, col, false); x.save(); x.translate(0, row * cs); cell(x, 0, col, false); x.restore(); }
      else cell(x, row, col, false);
    }
  });
  const emi = mk((x: any) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      if (style === 'shop') { x.save(); x.translate(0, row * cs); cell(x, 0, col, true); x.restore(); } else cell(x, row, col, true);
    }
  });
  return { map, emi };
}

export function signTex(text: string, bg: string, fg: string, vertical = false, border = '#fff') {
  const W = vertical ? 128 : 512, H = vertical ? 512 : 128;
  return canvasTex(W, H, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = border; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = [...text];
    if (vertical) { const fs = Math.min(100, (h - 30) / chars.length); x.font = `900 ${fs}px ${FONT}`; chars.forEach((c, i) => x.fillText(c, w / 2, 20 + fs * (i + 0.5))); }
    else { let fs = 96; x.font = `900 ${fs}px ${FONT}`; const tw = x.measureText(text).width; if (tw > w - 30) { fs = fs * (w - 30) / tw; x.font = `900 ${fs}px ${FONT}`; } x.fillText(text, w / 2, h / 2 + 4); }
  });
}

export interface City {
  world: World; group: THREE.Group; shops: any[]; nuSpots: number[][]; spawns: number[][]; steams: number[][];
  update(night: number, t: number): void; districts: any[];
}

export function buildCity(): City {
  const world = new World();
  const R = rng(777);
  const pick = (a: any[]) => a[Math.floor(R() * a.length)];
  const rr = (a: number, b: number) => a + R() * (b - a);
  const group = new THREE.Group();
  const chunks = new Map<string, any>();
  const chunk = (x: number, z: number) => {
    const key = `${Math.floor((x + 170) / 110)}_${Math.floor((z + 170) / 110)}`;
    let c = chunks.get(key);
    if (!c) { c = { solid: new G(), p1: new G(), p2: new G(), glow: new G(), halo: new G(), pool: new G(true), fac: {}, signs: new Map() }; chunks.set(key, c); }
    return c;
  };
  const shops: any[] = [], steams: number[][] = [], screens: any[] = [], lamps: number[][] = [];
  const signTexCache = new Map<string, THREE.Texture>();
  const sTex = (text: string, bg: string, fg: string, vertical = false) => { const k = text + bg + fg + vertical; let t = signTexCache.get(k); if (!t) { t = signTex(text, bg, fg, vertical); signTexCache.set(k, t); } return { t, k }; };

  // ---- プリミティブ ----
  const B = (x: number, z: number, w: number, d: number, h: number, color: any, o: any = {}) => {
    const y = o.y || 0; const ch = chunk(x, z);
    (o.glow ? ch.glow : ch.solid).box(w, h, d, color, [x, y + h / 2, z]);
    if (o.c !== false && !o.glow) world.add({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h });
  };
  const CY = (x: number, z: number, r: number, h: number, color: any, o: any = {}) => {
    const y = o.y || 0; chunk(x, z).solid.cyl(o.rt ?? r, r, h, color, [x, y + h / 2, z], [0, 0, 0], o.seg || 10);
    if (o.c !== false) world.add({ x0: x - r * 0.8, x1: x + r * 0.8, z0: z - r * 0.8, z1: z + r * 0.8, y0: y, y1: y + h });
  };
  const SP = (x: number, y: number, z: number, r: number, color: any, s = [1, 1, 1], seg = 7) => chunk(x, z).solid.sph(r, color, [x, y, z], s, seg);
  const P1 = (x: number, z: number, w: number, d: number, color: any, rot = 0, y = 0.02) => chunk(x, z).p1.add(new THREE.PlaneGeometry(w, d), color, [x, y, z], [-PI / 2, rot, 0]);
  const P2 = (x: number, z: number, w: number, d: number, color: any, rot = 0, y = 0.035) => chunk(x, z).p2.add(new THREE.PlaneGeometry(w, d), color, [x, y, z], [-PI / 2, rot, 0]);
  const GL = (x: number, y: number, z: number, w: number, h: number, d: number, color: any) => chunk(x, z).glow.box(w, h, d, color, [x, y, z]);
  const halo = (x: number, y: number, z: number, r: number, color: any) => { chunk(x, z).halo.sph(r, color, [x, y, z], [1, 1, 1], 6); };
  const pool = (x: number, z: number, r: number, color: any) => chunk(x, z).pool.add(new THREE.CircleGeometry(r, 18), color, [x, 0.05, z], [-PI / 2, 0, 0]);
  const sign = (text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, rotY = 0, vertical = false) => {
    const { t, k } = sTex(text, bg, fg, vertical); const ch = chunk(x, z);
    let e = ch.signs.get(k); if (!e) { e = { t, g: new G(true) }; ch.signs.set(k, e); }
    e.g.add(new THREE.PlaneGeometry(w, h), 0xffffff, [x, y, z], [0, rotY, 0]);
    e.g.add(new THREE.PlaneGeometry(w, h), 0xffffff, [x, y, z], [0, rotY + PI, 0]);
  };
  const tile = (x: number, z: number, w: number, d: number, c1: number, c2: number, step = 3, rot = 0) => {
    P1(x, z, w, d, c1, rot, 0.022);
    for (let i = 0; i < w / step; i++) for (let j = 0; j < d / step; j++) if ((i + j) % 2 === 0) P1(x - w / 2 + (i + 0.5) * step, z - d / 2 + (j + 0.5) * step, step, step, c2, 0, 0.026);
  };
  const facadeBox = (x: number, y0: number, z: number, w: number, h: number, d: number, style: string, color: any) => {
    const [ww, fh] = FAC[style]; const g = new THREE.BoxGeometry(w, h, d);
    const nx = Math.max(1, Math.round(d / ww)), nz = Math.max(1, Math.round(w / ww)), nr = Math.max(1, Math.round(h / fh));
    const uv = g.attributes.uv; const off = Math.floor(R() * 8) / 8;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i; const u = uv.getX(k), v = uv.getY(k);
      if (f === 2 || f === 3) uv.setXY(k, 0.004, 0.004);
      else uv.setXY(k, off + u * ((f < 2 ? nx : nz) / 8), v * nr / 8);
    }
    const ch = chunk(x, z);
    if (!ch.fac[style]) ch.fac[style] = new G(true);
    ch.fac[style].add(g, color, [x, y0 + h / 2, z]);
  };
  const PAL = [0xe8e2d4, 0xd6d9dd, 0xc9c2b4, 0xe0d0c0, 0xb8c0c8, 0xd9d3c8, 0xcfd4c4, 0xe6dcc8];
  const roofStuff = (x: number, z: number, y: number, w: number, d: number) => {
    const n = 1 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const px = x + rr(-w / 2 + 1.5, w / 2 - 1.5), pz = z + rr(-d / 2 + 1.5, d / 2 - 1.5), k = R();
      const ch = chunk(x, z);
      if (k < 0.4) ch.solid.box(1.8, 1.1, 1.2, 0xb8bcc0, [px, y + 0.55, pz]);
      else if (k < 0.7) { ch.solid.cyl(0.9, 0.9, 1.8, 0x8a8a90, [px, y + 2.0, pz]); ch.solid.box(0.12, 1.2, 0.12, 0x555, [px - 0.6, y + 0.6, pz - 0.6]); ch.solid.box(0.12, 1.2, 0.12, 0x555, [px + 0.6, y + 0.6, pz + 0.6]); }
      else { ch.solid.cyl(0.06, 0.06, 5, 0xaaaaaa, [px, y + 2.5, pz]); ch.glow.sph(0.18, 0xff3030, [px, y + 5.1, pz], [1, 1, 1], 5); }
    }
  };
  const bld = (x: number, z: number, w: number, d: number, h: number, o: any = {}) => {
    const y0 = o.y ?? 0, style = o.style ?? pick(['office', 'apt', 'glass', 'apt']), col = o.color ?? pick(PAL);
    facadeBox(x, y0, z, w, h, d, style, col);
    if (h > 8 && o.shop !== false && !y0 && w > 5) facadeBox(x, 0, z, w + 0.4, 3.8, d + 0.4, 'shop', o.shopColor ?? 0xe8e4dc);
    chunk(x, z).solid.box(w + 0.3, 0.45, d + 0.3, o.roofColor ?? 0x8c8c8a, [x, y0 + h + 0.22, z]);
    if (o.roofStuff !== false && h > 6) roofStuff(x, z, y0 + h, w, d);
    world.add({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1: y0 + h });
  };
  const roofGable = (x: number, z: number, w: number, d: number, rise: number, y: number, color: any, alongX = false, over = 0.8) => {
    const ch = chunk(x, z);
    if (alongX) ch.solid.add(prismGeo(d + over * 2, w + over * 2, rise), color, [x, y, z], [0, PI / 2, 0]); else ch.solid.add(prismGeo(w + over * 2, d + over * 2, rise), color, [x, y, z]);
  };
  const hip = (x: number, z: number, w: number, d: number, rise: number, y: number, color: any) => chunk(x, z).solid.add(new THREE.ConeGeometry(0.7071, rise, 4), color, [x, y + rise / 2, z], [0, PI / 4, 0], [w, 1, d]);
  const stairs = (x0: number, z0: number, x1: number, z1: number, h0: number, h1: number, width: number, color = 0xb8b4aa, rail = true) => {
    // 斜面の当たり判定 + 見た目は段々
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0); const L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0); const n = Math.max(3, Math.round(Math.abs(h1 - h0) / 0.28));
    const dir = alongX ? Math.sign(x1 - x0) : Math.sign(z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n; const hh = h0 + (h1 - h0) * t1;
      const p = (alongX ? x0 : z0) + dir * L * (t0 + t1) / 2;
      const top = Math.max(h0, h1), bot = Math.min(h0, h1); void top;
      if (alongX) chunk(p, cz).solid.box(L / n + 0.02, hh, width, color, [p, hh / 2, cz]); else chunk(cx, p).solid.box(width, hh, L / n + 0.02, color, [cx, hh / 2, p]);
      void bot;
    }
    const lo = alongX ? Math.min(x0, x1) : Math.min(z0, z1), hi = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const up = (alongX ? x1 > x0 : z1 > z0) === (h1 > h0);
    world.add({ x0: alongX ? lo : cx - width / 2, x1: alongX ? hi : cx + width / 2, z0: alongX ? cz - width / 2 : lo, z1: alongX ? cz + width / 2 : hi, y0: 0, y1: Math.max(h0, h1), sl: alongX ? 1 : 2, hA: (alongX ? x1 > x0 : z1 > z0) ? h0 : h1, hB: (alongX ? x1 > x0 : z1 > z0) ? h1 : h0 });
    void up;
    if (rail) for (const s of [-1, 1]) {
      const px = alongX ? cx : cx + s * (width / 2 + 0.06), pz = alongX ? cz + s * (width / 2 + 0.06) : cz;
      const a = alongX ? [x0, Math.max(0, h0) + 1, pz] : [px, Math.max(0, h0) + 1, z0], b = alongX ? [x1, h1 + 1, pz] : [px, h1 + 1, z1];
      chunk(cx, cz).solid.beam(a, b, 0.07, 0x555a60, 0.07);
    }
  };
  const tree = (x: number, z: number, s = 1, kind = 0) => {
    const ch = chunk(x, z); ch.solid.cyl(0.14 * s, 0.2 * s, 2.6 * s, 0x6a4a30, [x, 1.3 * s, z], [0, 0, 0], 6);
    const cols = kind === 1 ? [0xffb6c8, 0xffa0b8, 0xffc8d8] : kind === 2 ? [0xd9892a, 0xe8a030, 0xc06a20] : [0x3f8a3a, 0x4fa045, 0x2f7a35];
    SP(x, 3.4 * s, z, 1.7 * s, cols[0], [1, 0.9, 1]); SP(x + 0.9 * s, 2.9 * s, z + 0.4 * s, 1.2 * s, cols[1]); SP(x - 0.8 * s, 3.0 * s, z - 0.5 * s, 1.3 * s, cols[2]);
    world.add({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, y0: 0, y1: 3 });
  };
  const lamp = (x: number, z: number, rot = 0) => {
    const ch = chunk(x, z); const dx = Math.cos(rot) * 1.1, dz = Math.sin(rot) * 1.1;
    ch.solid.cyl(0.07, 0.1, 7, 0x4a4d52, [x, 3.5, z], [0, 0, 0], 6); ch.solid.box(Math.abs(dx) + 0.1, 0.1, Math.abs(dz) + 0.1, 0x4a4d52, [x + dx / 2, 7.0, z + dz / 2]);
    ch.glow.box(0.5, 0.12, 0.3, 0xfff0c0, [x + dx, 6.92, z + dz]); halo(x + dx, 6.8, z + dz, 0.8, 0xffcc88); pool(x + dx, z + dz, 6.5, 0xffd9a0);
    world.add({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15, y0: 0, y1: 7 }); lamps.push([x + dx, 6.8, z + dz]);
  };
  const bench = (x: number, z: number, alongX = true) => {
    const w = alongX ? 1.8 : 0.5, d = alongX ? 0.5 : 1.8; B(x, z, w, d, 0.45, 0x8a5a30, { y: 0.0 }); chunk(x, z).solid.box(alongX ? 1.8 : 0.08, 0.5, alongX ? 0.08 : 1.8, 0x8a5a30, [x + (alongX ? 0 : -0.25), 0.8, z + (alongX ? -0.25 : 0)]);
  };
  const vend = (x: number, z: number, alongX = true, color = 0xe03030) => {
    const w = alongX ? 0.9 : 0.75, d = alongX ? 0.75 : 0.9; B(x, z, w, d, 1.85, color); GL(x + (alongX ? 0 : 0.4), 1.1, z + (alongX ? 0.4 : 0), alongX ? 0.7 : 0.05, 1.0, alongX ? 0.05 : 0.7, 0xdff0ff);
  };
  const bin = (x: number, z: number) => B(x, z, 0.6, 0.6, 0.9, 0x3a5a4a);
  const signal = (x: number, z: number) => { const ch = chunk(x, z); ch.solid.cyl(0.07, 0.07, 5.5, 0x44484c, [x, 2.75, z], [0, 0, 0], 6); ch.solid.box(0.35, 1.0, 0.3, 0x2a2a2e, [x, 5.2, z]); ch.glow.sph(0.11, 0x40e070, [x, 5.5, z + 0.17], [1, 1, 0.4], 5); ch.glow.sph(0.11, 0xff4030, [x, 4.9, z + 0.17], [1, 1, 0.4], 5); world.add({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15, y0: 0, y1: 5.5 }); };
  const pole = (x: number, z: number) => { const ch = chunk(x, z); ch.solid.cyl(0.13, 0.17, 9, 0x8a8a84, [x, 4.5, z], [0, 0, 0], 6); ch.solid.box(2.4, 0.12, 0.12, 0x6a5a40, [x, 8.4, z]); ch.solid.box(2.0, 0.12, 0.12, 0x6a5a40, [x, 7.7, z]); ch.solid.cyl(0.25, 0.25, 0.8, 0x55575a, [x, 7.0, z + 0.3]); world.add({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, y0: 0, y1: 9 }); };
  const wire = (a: number[], b: number[], sag = 0.5) => { const ch = chunk(a[0], a[2]); const mid = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - sag, (a[2] + b[2]) / 2]; ch.solid.beam(a, mid, 0.03, 0x222226, 0.03); ch.solid.beam(mid, b, 0.03, 0x222226, 0.03); };
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.2));
    for (let i = 0; i <= n; i++) chunk(x0, z0).solid.cyl(0.04, 0.04, 0.9, 0xd8d8d8, [x0 + (x1 - x0) * i / n, 0.45, z0 + (z1 - z0) * i / n], [0, 0, 0], 5);
    chunk(x0, z0).solid.beam([x0, 0.85, z0], [x1, 0.85, z1], 0.07, 0xe8e8e8, 0.07);
    world.add({ x0: Math.min(x0, x1) - 0.12, x1: Math.max(x0, x1) + 0.12, z0: Math.min(z0, z1) - 0.12, z1: Math.max(z0, z1) + 0.12, y0: 0, y1: 0.95 });
  };
  const car = (x: number, z: number, vert: boolean, color: number, kind = 0) => {
    const L = kind === 2 ? 10.5 : 4.3, W = kind === 2 ? 2.5 : 1.8, H = kind === 2 ? 3.1 : 1.45;
    const ch = chunk(x, z); const ax = vert ? 1 : 0;
    const dims = (l: number, w: number) => (vert ? [w, l] : [l, w]);
    const [bw, bd] = dims(L, W); ch.solid.box(bw, H * 0.5, bd, color, [x, 0.3 + H * 0.25, z]);
    if (kind === 2) { const [cw, cd] = dims(L - 0.1, W - 0.05); ch.solid.box(cw, 1.4, cd, color, [x, 0.3 + H * 0.5 + 0.7, z]); const [gw, gd] = dims(L - 0.5, W + 0.04); ch.solid.box(gw, 0.8, gd, 0x28323c, [x, 2.1, z]); }
    else { const [cw, cd] = dims(L * 0.5, W - 0.15); ch.solid.box(cw, H * 0.42, cd, color, [x, 0.3 + H * 0.5 + H * 0.21, z]); const [gw, gd] = dims(L * 0.5 + 0.05, W - 0.1); ch.solid.box(gw, H * 0.3, gd, 0x28323c, [x, 0.3 + H * 0.5 + H * 0.22, z]); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + (vert ? sz * W / 2 : sx * L * 0.33), pz = z + (vert ? sx * L * 0.33 : sz * W / 2); ch.solid.cyl(0.34, 0.34, 0.25, 0x15151a, [px, 0.34, pz], vert ? [PI / 2, 0, PI / 2] : [PI / 2, 0, 0], 8); }
    const hx = vert ? 0 : L / 2, hz = vert ? L / 2 : 0;
    for (const s of [-1, 1]) { ch.glow.box(vert ? 0.3 : 0.1, 0.18, vert ? 0.1 : 0.3, 0xfff6d0, [x + hx + (vert ? s * 0.6 : 0), 0.75, z + hz + (vert ? 0 : s * 0.6)]); ch.glow.box(vert ? 0.3 : 0.1, 0.18, vert ? 0.1 : 0.3, 0xff3030, [x - hx + (vert ? s * 0.6 : 0), 0.8, z - hz + (vert ? 0 : s * 0.6)]); }
    void ax;
    world.add({ x0: x - bw / 2, x1: x + bw / 2, z0: z - bd / 2, z1: z + bd / 2, y0: 0, y1: 1.9 + (kind === 2 ? 1.2 : 0) });
  };
  const cone = (x: number, z: number) => { chunk(x, z).solid.cone(0.22, 0.7, 0xff6a1a, [x, 0.35, z], [0, 0, 0], 8); chunk(x, z).solid.box(0.1, 0.1, 0.1, 0xffffff, [x, 0.36, z]); world.add({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, y0: 0, y1: 0.6 }); };
  const lantern = (x: number, y: number, z: number, s = 1, color = 0xe02020) => { const ch = chunk(x, z); ch.glow.sph(0.5 * s, color, [x, y, z], [0.8, 1.1, 0.8], 8); ch.solid.cyl(0.38 * s, 0.38 * s, 0.06, 0x15151a, [x, y + 0.55 * s, z], [0, 0, 0], 8); ch.solid.cyl(0.38 * s, 0.38 * s, 0.06, 0x15151a, [x, y - 0.55 * s, z], [0, 0, 0], 8); halo(x, y, z, 1.4 * s, 0xff6040); };
  const crosswalk = (x: number, z: number, len: number, alongX: boolean) => { for (let i = 0; i < len / 1.0; i++) { const o = -len / 2 + i * 1.0 + 0.5; if (alongX) P2(x + o, z, 0.55, 5, 0xf2f2f2); else P2(x, z + o, 5, 0.55, 0xf2f2f2); } };
  const garbage = (x: number, z: number, n = 5) => { for (let i = 0; i < n; i++) { const c = pick([0xf2f2ee, 0x2a2a2e, 0xe8e0a0, 0x3a6a4a]); SP(x + rr(-0.7, 0.7), 0.35 + (i > 2 ? 0.45 : 0), z + rr(-0.5, 0.5), rr(0.32, 0.45), c, [1, 0.9, 1], 6); } world.add({ x0: x - 1, x1: x + 1, z0: z - 0.8, z1: z + 0.8, y0: 0, y1: 1.0 }); };
  const nshop = (x: number, z: number, faceZ = 1) => {
    bld(x, z, 12, 9, 5.6, { style: 'shop', color: 0xffffff, shop: false, roofStuff: false });
    const fz = z + faceZ * 4.7;
    B(x, fz + faceZ * 0.9, 12.6, 1.8, 0.35, 0x20a060, { y: 3.3, c: false }); B(x, fz + faceZ * 0.9, 12.6, 1.8, 0.2, 0xffffff, { y: 3.0, c: false });
    for (let i = 0; i < 5; i++) B(x - 5 + i * 2.5, fz + faceZ * 1.0, 1.0, 1.2, 0.01, 0xffffff, { y: 3.37, c: false, glow: true });
    GL(x, 2.0, z + faceZ * 4.55, 6, 2.3, 0.06, 0xffe9b0);
    sign('N', '#1aa05a', '#ffffff', 4.6, 3.2, x, 7.6, z + faceZ * 3.6, 0, false); chunk(x, z).solid.box(0.3, 2.4, 0.3, 0x555, [x, 6.4, z + faceZ * 3.6]);
    sign('Nショップ', '#ffffff', '#1aa05a', 8, 1.6, x, 4.4, fz + faceZ * 1.8, 0);
    halo(x, 7.6, z + faceZ * 3.8, 3.2, 0x80ffb0); pool(x, fz + faceZ * 3, 9, 0xbfffd8);
    shops.push({ x, z: fz + faceZ * 3 });
  };
  const nuDecor: any[] = [];
  void nuDecor;

  // ---------- 道路・地面 ----------
  const roadC = 0x3b3d42;
  const GROUND_SIZE = 640;
  const grd = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), new THREE.MeshStandardMaterial({ color: 0xa6a49c, roughness: 1 }));
  grd.rotation.x = -PI / 2; grd.receiveShadow = true; group.add(grd);
  for (const c of [-55, 55]) {
    P1(c, 0, 20, 330, roadC, 0, 0.02); P1(0, c, 330, 20, roadC, 0, 0.021);
  }
  for (const c of [-55, 55]) {
    for (let i = -7; i <= 7; i++) { if (Math.abs(i * 10) < 10) continue; P2(c, i * 20 + 5, 0.3, 6, 0xf0e4a0); P2(i * 20 + 5, c, 6, 0.3, 0xf0e4a0); }
    P2(c - 10 + 0.3, 0, 0.2, 320, 0xf2f2f2); P2(c + 10 - 0.3, 0, 0.2, 320, 0xf2f2f2); P2(0, c - 10 + 0.3, 320, 0.2, 0xf2f2f2); P2(0, c + 10 - 0.3, 320, 0.2, 0xf2f2f2);
  }
  // 各区画の歩道（縁石）とセンターの信号・横断歩道
  const cellC = [-110, 0, 110];
  for (const cx of cellC) for (const cz of cellC) {
    for (const s of [-1, 1]) {
      B(cx, cz + s * 43.5, 90, 3, 0.16, 0xb5b2a8, { c: true }); B(cx + s * 43.5, cz, 3, 90, 0.16, 0xb5b2a8, { c: true });
    }
  }
  for (const rx of [-55, 55]) for (const rz of [-55, 55]) {
    crosswalk(rx, rz - 12, 20, true); crosswalk(rx, rz + 12, 20, true); crosswalk(rx - 12, rz, 20, false); crosswalk(rx + 12, rz, 20, false);
    signal(rx - 11, rz - 11); signal(rx + 11, rz + 11);
  }
  for (const c of [-55, 55]) for (const o of [-110, 0, 110]) { crosswalk(c, o + 38, 20, true); crosswalk(o + 38, c, 20, false); lamp(c - 10.5, o + 20, 0); lamp(c + 10.5, o - 20, PI); lamp(o + 20, c - 10.5, PI / 2); lamp(o - 20, c + 10.5, -PI / 2); }

  // ======== 渋谷スクランブル (0,0) ========
  const screensList: any[] = [];
  const bigScreen = (x: number, y: number, z: number, w: number, h: number, rotY: number, kind: number) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const cx = cv.getContext('2d')!;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = rotY; group.add(m);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.4), new THREE.MeshStandardMaterial({ color: 0x222228 })); fr.position.set(x, y, z); fr.rotation.y = rotY; fr.translateZ(-0.25); group.add(fr);
    screensList.push({ cx, tex, kind, mat: m.material, t: 13 });
  };
  {
    const cx = 0, cz = 0;
    // 交差点の路面（十字）
    P1(cx, cz, 30, 90, roadC, 0, 0.022); P1(cx, cz, 90, 30, roadC, 0, 0.022);
    tile(cx + 29, cz + 29, 30, 30, 0xb9b3a5, 0xaaa496, 3); tile(cx - 29, cz + 29, 30, 30, 0xb9b3a5, 0xaaa496, 3); tile(cx + 29, cz - 29, 30, 30, 0xb9b3a5, 0xaaa496, 3); tile(cx - 29, cz - 29, 30, 30, 0xb9b3a5, 0xaaa496, 3);
    // スクランブル横断歩道
    for (const s of [-1, 1]) { for (let i = 0; i < 28; i++) { P2(cx - 13.5 + i * 1.0, cz + s * 17, 0.6, 5, 0xf4f4f4); P2(cx + s * 17, cz - 13.5 + i * 1.0, 5, 0.6, 0xf4f4f4); } }
    for (const s of [-1, 1]) for (let i = 0; i < 36; i++) { const o = -17 + i * 0.95; P2(o * 0.7071, o * 0.7071 * s, 0.6, 4, 0xf4f4f4, s > 0 ? 3 * PI / 4 : PI / 4, 0.036); }
    // 四隅のビル
    const corner = (sx: number, sz: number, kind: number) => {
      const x = sx * 30, z = sz * 30;
      if (kind === 0) { // 109風 円筒
        const ch = chunk(x, z); ch.solid.cyl(12.5, 12.5, 38, 0xe6dfd2, [x, 19, z], [0, 0, 0], 28); ch.solid.cyl(13, 13, 1, 0xb03a3a, [x, 38.5, z], [0, 0, 0], 28);
        for (let i = 0; i < 6; i++) ch.glow.box(24, 0.6, 24, 0xffe9b0, [x, 5 + i * 5.5, z]);
        ch.solid.cyl(11, 11, 0.4, 0x8a8a88, [x, 39.2, z], [0, 0, 0], 28);
        world.add({ x0: x - 10, x1: x + 10, z0: z - 10, z1: z + 10, y0: 0, y1: 39 });
        world.add({ x0: x - 12.4, x1: x + 12.4, z0: z - 5, z1: z + 5, y0: 0, y1: 38 }); world.add({ x0: x - 5, x1: x + 5, z0: z - 12.4, z1: z + 12.4, y0: 0, y1: 38 });
        sign('109', '#d02030', '#ffffff', 9, 4.5, x - sx * 12.7, 36, z, -sx * PI / 2 + PI, false);
        sign('109', '#d02030', '#ffffff', 9, 4.5, x, 36, z - sz * 12.7, sz > 0 ? PI : 0, false);
      } else {
        bld(x, z, 29, 29, kind === 1 ? 52 : kind === 2 ? 44 : 60, { style: kind === 2 ? 'glass' : 'office', color: kind === 1 ? 0xcfd2d8 : kind === 2 ? 0xbcc8d4 : 0xe0d6c8 });
      }
      bigScreen(sx * (kind === 0 ? 17.1 : 14.7), 15 + (kind % 2) * 2, sz * 30, 16, 9, sx > 0 ? -PI / 2 : PI / 2, kind);
      bigScreen(sx * 30, 12, sz * (kind === 0 ? 17.1 : 14.7), 14, 7.9, sz > 0 ? PI : 0, kind + 1);
    };
    corner(1, 1, 0); corner(-1, 1, 1); corner(1, -1, 2); corner(-1, -1, 3);
    nshop(0, 40.5, -1);
    // ハチ公像
    { const x = -17, z = 17; B(x, z, 2.2, 2.2, 0.9, 0x7a6a5a); const ch = chunk(x, z); ch.solid.sph(0.5, 0x8a6a40, [x, 1.4, z], [1.2, 0.8, 0.7], 8); ch.solid.sph(0.26, 0x8a6a40, [x + 0.4, 1.8, z], [1, 1, 1], 8); ch.solid.cone(0.08, 0.2, 0x6a4a28, [x + 0.35, 2.1, z - 0.1]); ch.solid.cone(0.08, 0.2, 0x6a4a28, [x + 0.35, 2.1, z + 0.1]); ch.solid.cyl(0.1, 0.1, 0.7, 0x8a6a40, [x + 0.3, 1.0, z - 0.2]); }
    for (const [x, z] of [[-17, 25], [-25, 17], [17, -25], [25, -17], [17, 25], [-17, -25]]) tree(x, z, 0.9);
    for (const [x, z] of [[-20, 20], [20, -20], [24, 20]]) bench(x, z, true);
    vend(-16.5, -32, false, 0x2a7ad8); vend(-16.5, -30.5, false, 0xe03030);
    lamp(-15, -15, 0); lamp(15, 15, PI); lamp(-15, 15, PI / 2); lamp(15, -15, -PI / 2);
    for (const [x, z, v] of [[-8, -58, 1], [14, 52, 0], [-40, 58, 1], [38, -57, 0]]) car(x, z, !!v, pick([0xe8e8ec, 0x2a2a30, 0xd02a2a, 0xe8c030, 0x2a5ac0]), 0);
    // 歩道橋（東西）: 渋谷 → 下町
    const bridge = (x0: number, x1: number, z: number, h = 5) => {
      B((x0 + x1) / 2, z, x1 - x0, 3.4, 0.5, 0x8a8e94, { y: h - 0.5 });
      for (const s of [-1, 1]) { chunk(x0, z).solid.box(x1 - x0, 0.95, 0.12, 0x9aa0a6, [(x0 + x1) / 2, h + 0.45, z + s * 1.65]); world.add({ x0, x1, z0: z + s * 1.65 - 0.1, z1: z + s * 1.65 + 0.1, y0: h, y1: h + 1 }); }
      for (const px of [x0 + 5, x1 - 5]) for (const s of [-1, 1]) B(px, z + s * 1.4, 0.5, 0.5, h - 0.5, 0x7a7e84);
    };
    void bridge;
  }

  // ======== 共通: 区画内の街路樹と自販機 ========
  // ======== 新宿 (-110,-110) 都庁 ========
  {
    const cx = -110, cz = -110;
    tile(cx, cz + 2, 60, 50, 0xc4beb2, 0xb4aea2, 4);
    // 都庁第一本庁舎（2本の塔）
    bld(cx - 4, cz - 14, 40, 22, 56, { style: 'office', color: 0x9ba1a8, roofColor: 0x70767c });
    for (const s of [-1, 1]) {
      const x = cx - 4 + s * 11;
      bld(x, cz - 14, 15, 18, 40, { style: 'office', color: 0x9ba1a8, y: 56, shop: false, roofStuff: false, roofColor: 0x70767c });
      bld(x, cz - 14, 11, 14, 8, { style: 'office', color: 0x949aa2, y: 96, shop: false, roofStuff: false });
      bld(x, cz - 14, 7, 10, 6, { style: 'office', color: 0x8c9298, y: 104, shop: false, roofStuff: false });
      chunk(x, cz).glow.sph(0.5, 0xff3030, [x, 111.5, cz - 14], [1, 1, 1], 6); chunk(x, cz).solid.cyl(0.08, 0.08, 6, 0x888, [x, 113, cz - 14]);
    }
    bld(cx + 27, cz - 33, 22, 12, 17, { style: 'office', color: 0xa4a8ae });
    bld(cx + 26, cz + 22, 18, 18, 86, { style: 'glass', color: 0xaebdca });
    bld(cx - 30, cz + 22, 14, 14, 74, { style: 'glass', color: 0x9fb0c2 }); chunk(cx, cz).solid.cone(5, 22, 0xb8c0c8, [cx - 30, 74 + 11, cz + 22], [0, PI / 4, 0], 4);
    bld(cx - 34, cz - 22, 12, 14, 38, { style: 'office' }); bld(cx + 33, cz - 8, 10, 12, 32, { style: 'apt' }); bld(cx - 8, cz + 30, 14, 10, 24, { style: 'apt' });
    for (let i = 0; i < 6; i++) { tree(cx - 24 + i * 9, cz + 4, 0.9); }
    bench(cx - 10, cz + 12); bench(cx + 10, cz + 12); vend(cx + 16, cz + 6); vend(cx + 17.3, cz + 6, true, 0x2a7ad8);
    nshop(cx + 4, cz + 38, -1);
    stairs(cx - 20, cz - 33, cx - 20, cz - 40, 0, 0.01, 0.1, 0, false);
  }
  // ======== 東京駅 (0,-110) ========
  {
    const cx = 0, cz = -110, brick = 0xa8473b;
    tile(cx, cz + 18, 84, 40, 0xcfc8ba, 0xc2bbad, 4);
    // 駅舎（中央を通り抜けできる）
    const zs = cz - 6, dd = 14;
    for (const [x0, x1] of [[cx - 37, cx - 4], [cx + 4, cx + 37]]) {
      const w = x1 - x0, x = (x0 + x1) / 2;
      facadeBox(x, 0, zs, w, 15, dd, 'brick', brick); world.add({ x0, x1, z0: zs - dd / 2, z1: zs + dd / 2, y0: 0, y1: 15 });
      for (let f = 1; f <= 3; f++) chunk(x, zs).solid.box(w + 0.3, 0.35, dd + 0.3, 0xf2eee4, [x, f * 4.6, zs]);
      roofGable(x, zs, 11, w, 3.4, 15, 0x3e4750, true, 1.0);
    }
    facadeBox(cx, 7.5 + 0.0, zs, 8.4, 7.5, dd, 'brick', brick); chunk(cx, zs).solid.box(8.8, 0.5, dd + 0.6, 0xf2eee4, [cx, 7.4, zs]);
    world.add({ x0: cx - 4.2, x1: cx + 4.2, z0: zs - dd / 2, z1: zs + dd / 2, y0: 5.5, y1: 15 });
    for (const s of [-1, 1]) { chunk(cx, zs).solid.box(0.9, 5.5, 0.9, 0xf2eee4, [cx + s * 4.2, 2.75, zs + dd / 2 + 0.2]); }
    roofGable(cx, zs, 8.4, dd, 3, 15, 0x3e4750, false, 0.8);
    // 左右のドーム
    for (const s of [-1, 1]) {
      const x = cx + s * 33, ch = chunk(x, zs);
      bld(x, zs, 10.5, 12, 6, { style: 'brick', color: brick, y: 15, shop: false, roofStuff: false });
      ch.solid.add(new THREE.SphereGeometry(5.6, 18, 10, 0, PI * 2, 0, PI / 2), 0x4f6a60, [x, 21, zs], [0, 0, 0], [1, 1.05, 1.1]);
      ch.solid.cyl(0.9, 1.4, 1.8, 0xd8d8d0, [x, 27.6, zs]); ch.solid.cone(0.9, 2.2, 0x4f6a60, [x, 29.5, zs]);
    }
    // 車寄せ・ロータリー
    for (const [x, z] of [[-30, cz + 16], [30, cz + 16], [-15, cz + 30], [15, cz + 30]]) tree(x, z, 1);
    for (let i = 0; i < 5; i++) car(-24 + i * 12, cz + 24, false, pick([0xf2c230, 0x15151a, 0xf2c230]), 0);
    lamp(-8, cz + 6, 0); lamp(8, cz + 6, PI);
    // 線路とホーム・新幹線
    P1(cx, cz - 31, 100, 26, 0x6a645c, 0, 0.022);
    for (let i = 0; i < 4; i++) for (const s of [-0.75, 0.75]) P2(cx, cz - 38 + i * 4.5 + s, 98, 0.14, 0x9a9aa0);
    for (const z of [-41, -32.5]) B(cx, cz + z + 0.5 + 0, 90, 5.5, 1.0, 0xc8c4b8, { c: true });
    B(cx, cz - 36.5, 60, 2.9, 3.6, 0xf4f6fa, { c: true }); B(cx, cz - 36.5, 60, 2.95, 0.5, 0x2a5ab8, { y: 1.0, c: false }); B(cx, cz - 36.5, 59.5, 3.0, 0.3, 0x2a5ab8, { y: 3.2, c: false });
    for (const s of [-1, 1]) { chunk(cx + s * 32, cz).solid.add(new THREE.ConeGeometry(1.5, 8, 6), 0xf4f6fa, [cx + s * 34, 1.8, cz - 36.5], [0, 0, s * PI / 2], [1, 1, 0.95]); }
    for (let i = 0; i < 28; i++) GL(cx - 28 + i * 2, 2.5, cz - 34.97, 1.0, 0.6, 0.02, 0xd8ecff);
    bld(cx - 34, cz + 34, 18, 14, 58, { style: 'glass', color: 0xaebccc }); bld(cx + 36, cz + 32, 16, 16, 64, { style: 'glass', color: 0xb8c4d0 });
    nshop(cx + 18, cz + 38, -1);
  }
  // ======== 東京タワー (110,-110) ========
  {
    const cx = 110, cz = -108;
    P1(cx, cz + 4, 80, 70, 0x6aa85a, 0, 0.022); tile(cx, cz + 4, 22, 22, 0xcfc8b8, 0xc2bbad, 4);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; tree(cx + Math.cos(a) * 33, cz + 4 + Math.sin(a) * 28, 1.1, i % 3 === 0 ? 1 : 0); }
    const lv = [[0, 14], [7, 11.8], [14, 9.8], [21, 8.2], [28, 7.0], [32, 6.2], [38, 5.0], [46, 4.0], [54, 3.2], [60, 2.7]];
    const ch = chunk(cx, cz);
    for (let i = 0; i < lv.length - 1; i++) {
      const [y1, h1] = lv[i], [y2, h2] = lv[i + 1]; const col = i % 2 === 0 ? 0xe8410f : 0xf6f1e6; const th = 1.0 - i * 0.07;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) ch.solid.beam([cx + sx * h1, y1, cz + sz * h1], [cx + sx * h2, y2, cz + sz * h2], th, col, th);
      for (const [ax, az, bx, bz] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
        ch.solid.beam([cx + ax * h1, y1, cz + az * h1], [cx + bx * h2, y2, cz + bz * h2], th * 0.5, col, th * 0.5);
        ch.solid.beam([cx + bx * h1, y1, cz + bz * h1], [cx + ax * h2, y2, cz + az * h2], th * 0.5, col, th * 0.5);
        ch.solid.beam([cx + ax * h2, y2, cz + az * h2], [cx + bx * h2, y2, cz + bz * h2], th * 0.6, col, th * 0.6);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) world.add({ x0: cx + sx * 14 - 1.3, x1: cx + sx * 14 + 1.3, z0: cz + sz * 14 - 1.3, z1: cz + sz * 14 + 1.3, y0: 0, y1: 9 });
    ch.solid.box(18, 3.4, 18, 0xe8410f, [cx, 30.5, cz]); ch.solid.box(18.4, 0.8, 18.4, 0xf6f1e6, [cx, 29.2, cz]); ch.solid.box(18.4, 0.8, 18.4, 0xf6f1e6, [cx, 31.8, cz]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; ch.glow.box(1.2, 1.4, 0.1, 0xfff0c0, [cx + Math.cos(a) * 9.15 * (Math.abs(Math.cos(a)) > 0.7 ? 1 : 0) + (Math.abs(Math.cos(a)) > 0.7 ? 0 : Math.cos(a) * 9), 30.7, cz + Math.sin(a) * 9.1]); }
    ch.solid.box(7, 2.6, 7, 0xe8410f, [cx, 56.5, cz]); ch.solid.box(7.3, 0.5, 7.3, 0xf6f1e6, [cx, 55.5, cz]);
    ch.solid.cone(0.9, 38, 0xe8410f, [cx, 78, cz], [0, 0, 0], 8); ch.solid.cyl(0.3, 0.9, 12, 0xf6f1e6, [cx, 66, cz], [0, 0, 0], 8);
    ch.glow.sph(0.5, 0xff3030, [cx, 97.5, cz], [1, 1, 1], 6); halo(cx, 97.5, cz, 2.2, 0xff4030); halo(cx, 30.5, cz, 14, 0xffa860);
    bld(cx, cz + 34, 24, 12, 9, { style: 'office', color: 0xd8d2c4 });
    // 増上寺風の門
    { const x = cx - 30, z = cz + 28; for (const s of [-1, 1]) for (const t of [-1, 1]) B(x + s * 4, z + t * 2.2, 0.8, 0.8, 6, 0xc42a1e); B(x, z, 10.6, 5.6, 1.0, 0xc42a1e, { y: 5.5, c: false }); roofGable(x, z, 10.6, 5.6, 2.6, 6.5, 0x3a4048, true, 1.2); B(x, z, 7, 4, 3, 0xd8a838, { y: 5.9, c: false }); }
    bld(cx - 38, cz - 30, 16, 14, 40, { style: 'office' }); bld(cx + 36, cz - 30, 14, 14, 52, { style: 'glass', color: 0xaebccc }); bld(cx + 38, cz + 28, 14, 16, 30, { style: 'apt' });
    bench(cx + 14, cz + 18); bench(cx - 14, cz + 18); vend(cx + 20, cz + 14); nshop(cx - 14, cz + 40, -1);
    for (const [x, z] of [[cx + 45 - 6, cz - 10]]) lamp(x, z, PI);
  }
  // ======== 秋葉原 (-110,0) ========
  {
    const cx = -110, cz = 0;
    P1(cx, cz, 14, 90, 0x45474c, 0, 0.022);
    for (let i = 0; i < 12; i++) { P2(cx, cz - 40 + i * 7.5, 0.25, 3, 0xf0f0f0); }
    const neon = ['#ff2a8a', '#ffd400', '#00c8ff', '#ff7a1a', '#8cff2a', '#b04aff', '#ff3030'];
    const texts = ['アニメ', '電気', 'ゲーム', 'メイド喫茶', 'フィギュア', 'ジャンク', 'ガチャ', 'PC', 'ラジオ', '中古', 'カード', 'アキバ'];
    const strip = (xc: number, side: number) => {
      let z = cz - 41;
      while (z < cz + 38) {
        const w = rr(6, 10), d = rr(11, 15), h = pick([22, 28, 34, 40, 46]);
        if (Math.abs(z + w / 2 - (cz + 2)) < 1.6 + w / 2 && w < 8) { z += 2.0; continue; }
        const x = xc + side * d / 2;
        const colr = pick([0xff9ec0, 0xffe066, 0x9edcff, 0xffb070, 0xb8f08a, 0xd0a8ff, 0xf0f0f0, 0xff8a80]);
        bld(x, z + w / 2, d, w, h, { style: pick(['apt', 'office', 'apt']), color: colr, shopColor: pick(PAL) });
        const fx = x - side * (d / 2 + 0.06);
        const nS = 1 + Math.floor(R() * 3);
        for (let i = 0; i < nS; i++) {
          const t = pick(texts), c = pick(neon);
          sign(t, c, i % 2 ? '#101018' : '#ffffff', 1.6, Math.min(h - 6, 3 + t.length * 1.9), fx - side * 0.7, 4 + h * 0.3 + i * 3.5 + (i % 2) * 5, z + w / 2 - w * 0.3 + i * (w * 0.3), PI / 2, true);
        }
        sign(pick(texts), pick(neon), '#101018', w * 0.9, 1.6, fx - side * 0.1, 4.8, z + w / 2, side > 0 ? PI / 2 : -PI / 2 + PI);
        if (R() < 0.5) sign(pick(texts), pick(neon), '#ffffff', w * 0.9, 2, fx - side * 0.1, h * 0.55, z + w / 2, side > 0 ? PI / 2 : -PI / 2 + PI);
        z += w + (R() < 0.45 ? 1.9 : 0.15);
      }
    };
    strip(cx - 8, -1); strip(cx + 8, 1);
    bld(cx - 28, cz + 2, 8, 10, 56, { style: 'office', color: 0xf0f0f0 }); sign('ラジオ会館', '#e0202a', '#ffffff', 9, 3, cx - 23.8, 52, cz + 2, PI / 2);
    for (let i = 0; i < 4; i++) { vend(cx - 6.3 + (i % 2) * 12.6, cz - 30 + i * 18, false, pick([0xe03030, 0x2a7ad8, 0xffc020])); }
    lamp(cx - 6.5, cz - 20, 0); lamp(cx + 6.5, cz + 20, PI); lamp(cx - 6.5, cz + 30, 0); lamp(cx + 6.5, cz - 32, PI);
    car(cx + 2, cz - 12, true, 0xe8e8ec); car(cx - 3, cz + 24, true, 0x2a5ac0);
    nshop(cx - 5, cz + 41, -1);
  }
  // ======== 下町・住宅 (110,0) ========
  {
    const cx = 110, cz = 0;
    P1(cx, cz, 90, 5, 0x6a6c70, 0, 0.022); P1(cx - 14, cz + 2, 2.2, 90, 0x6a6c70, 0, 0.022); P1(cx + 16, cz, 2.2, 90, 0x6a6c70, 0, 0.022);
    for (const gx of [-30, -10, 10, 30]) for (const gz of [-30, -12, 12, 30]) {
      const x = cx + gx + rr(-1, 1), z = cz + gz + (gz < 0 ? -3 : 3);
      if (gx === 30 && gz === -30) continue;
      const w = rr(8, 11), d = rr(8, 10), h = pick([6.5, 7.5, 9]);
      bld(x, z, w, d, h, { style: 'apt', color: pick([0xe8dcc8, 0xd8d0c0, 0xcfc8b8, 0xe0d0c8, 0xb8c8d0]), shop: false, roofStuff: R() < 0.5, roofColor: 0x6a5a50 });
      if (h < 8) { roofGable(x, z, w, d, 2.6, h + 0.45, pick([0x5a5a64, 0x6a4a3e, 0x3e5a66]), R() < 0.5); }
      if (R() < 0.5) car(x + w / 2 + 1.6, z + d / 2 - 2, true, pick([0xe8e8ec, 0x2a2a30, 0xc03030, 0x3a6ab0]), 0);
    }
    // 屋上にのぼれる外階段付きのマンション
    bld(cx + 32, cz - 36, 12, 10, 6.5, { style: 'apt', color: 0xd8c8b8, roofColor: 0x8a8a84, roofStuff: false });
    stairs(cx + 25.2, cz - 40, cx + 25.2, cz - 32, 0, 6.5, 1.6, 0x8a8e94);
    // 神社（鳥居）
    { const x = cx - 28, z = cz - 38; B(x, z + 6, 6, 5, 0.3, 0xcfc8b8, { c: false }); tile(x, z + 14, 8, 16, 0xcfc8b8, 0xbbb4a4, 2);
      for (const s of [-1, 1]) B(x + s * 2.3, z + 18, 0.5, 0.5, 4.6, 0xd22a1a); B(x, z + 18, 7, 0.45, 0.45, 0x15151a, { y: 4.7, c: false }); B(x, z + 18, 6, 0.35, 0.35, 0xd22a1a, { y: 3.8, c: false });
      bld(x, z, 7, 6, 4.5, { style: 'apt', color: 0xe8e0d0, shop: false, roofStuff: false }); hip(x, z, 9, 8, 3, 4.5, 0x3e4750); for (const s of [-1, 1]) { B(x + s * 4, z + 14, 0.8, 0.8, 2, 0x9a9a94); lantern(x + s * 4, 2.6, z + 14, 0.5, 0xffb050); }
      tree(x - 8, z + 4, 1.2); tree(x + 8, z + 3, 1.2, 1); }
    // 公園
    { const x = cx - 26, z = cz + 28; P1(x, z, 24, 22, 0x73b060, 0, 0.022); for (let i = 0; i < 4; i++) tree(x - 9 + i * 6, z - 8, 1, 1); bench(x - 6, z + 4); bench(x + 6, z + 4);
      B(x + 7, z - 3, 0.3, 3.2, 0.1, 0x2a7ad8, { y: 1.6, c: false }); chunk(x, z).solid.box(0.25, 2.2, 1.6, 0xe03030, [x + 7, 1.2, z - 3], [0, 0, 0]); B(x + 7, z + 1.4, 0.3, 0.3, 2.2, 0xe0c030); B(x + 7, z - 6.8, 0.3, 0.3, 2.2, 0xe0c030); }
    for (const [x, z] of [[-35, 0], [-12, -10], [14, 6], [30, -6], [4, 40]]) pole(cx + x, cz + z);
    wire([cx - 35, 8.4, cz], [cx - 12, 8.4, cz - 10], 0.9); wire([cx - 12, 8.4, cz - 10], [cx + 14, 8.4, cz + 6], 0.9); wire([cx + 14, 8.4, cz + 6], [cx + 30, 8.4, cz - 6], 0.9);
    for (let i = 0; i < 5; i++) vend(cx - 16 + i * 8, cz + 2.2, true, pick([0xe03030, 0x2a7ad8, 0x30a060, 0xffc020]));
    nshop(cx + 36, cz + 36, -1);
    // 歩道橋（東西）
    { const x0 = 40, x1 = 72, z = 0, h = 5; B((x0 + x1) / 2, z, x1 - x0, 3.4, 0.5, 0x8a8e94, { y: h - 0.5 });
      for (const s of [-1, 1]) { chunk(x0, z).solid.box(x1 - x0, 0.95, 0.12, 0x9aa0a6, [(x0 + x1) / 2, h + 0.5, z + s * 1.65]); world.add({ x0, x1, z0: z + s * 1.65 - 0.1, z1: z + s * 1.65 + 0.1, y0: h, y1: h + 1 }); }
      for (const px of [46, 66]) for (const s of [-1, 1]) B(px, z + s * 1.4, 0.55, 0.55, h - 0.5, 0x7a7e84);
      stairs(x0 - 10, z, x0, z, 0, h, 3.0, 0x8a8e94); stairs(x1 + 10, z, x1, z, 0, h, 3.0, 0x8a8e94); }
  }
  // ======== 工事現場＆ゴミ捨て場 (-110,110) ========
  {
    const cx = -110, cz = 110;
    P1(cx - 22, cz, 40, 88, 0x9a8f78, 0, 0.022);
    // 仮囲い
    for (let i = 0; i < 9; i++) { const x = cx - 41 + i * 4.5; if (i === 4) continue; B(x, cz + 42, 4.4, 0.3, 2.6, 0xdde2e6); }
    for (let i = 0; i < 20; i++) { const z = cz - 42 + i * 4.4; B(cx - 41.5, z, 0.3, 4.3, 2.6, 0xdde2e6); }
    for (let i = 0; i < 9; i++) B(cx - 41 + i * 4.5, cz - 42, 4.4, 0.3, 2.6, 0xdde2e6);
    for (let i = 0; i < 20; i++) { const z = cz - 42 + i * 4.4; if (i > 7 && i < 11) continue; B(cx - 1.5, z, 0.3, 4.3, 2.6, 0xdde2e6); }
    // 建設中のRC造フレーム（3階まで）
    for (let lv = 0; lv < 3; lv++) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B(cx - 32 + i * 8, cz - 22 + j * 8, 0.9, 0.9, 4, 0x9a9a98, { y: lv * 4 });
      if (lv < 2) B(cx - 20, cz - 14, 24, 16, 0.4, 0xb4b4b0, { y: lv * 4 + 3.6 });
    }
    B(cx - 20, cz - 14, 24, 16, 0.4, 0xb4b4b0, { y: 8 });
    stairs(cx - 36, cz - 4, cx - 36, cz - 20, 0, 4, 2.0, 0x8a8a86); stairs(cx - 6, cz - 22, cx - 6, cz - 6, 0, 4, 2.0, 0x8a8a86);
    // 足場とメッシュ
    for (let lv = 0; lv < 8; lv++) { chunk(cx, cz).solid.box(26, 0.12, 0.12, 0x8a8e94, [cx - 20, 1.5 + lv * 1.9, cz - 22.5]); }
    for (let i = 0; i < 13; i++) chunk(cx, cz).solid.box(0.12, 15, 0.12, 0x8a8e94, [cx - 33 + i * 2, 7.5, cz - 22.5]);
    chunk(cx, cz).solid.box(26, 12, 0.08, 0x2f8a5a, [cx - 20, 7.5, cz - 22.7]);
    // タワークレーン
    { const x = cx - 8, z = cz + 24, ch = chunk(x, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) ch.solid.box(0.3, 40, 0.3, 0xe8b820, [x + sx * 1.1, 20, z + sz * 1.1]);
      for (let i = 0; i < 12; i++) { const y = i * 3.4; ch.solid.beam([x - 1.1, y, z - 1.1], [x + 1.1, y + 3.4, z - 1.1], 0.18, 0xe8b820, 0.18); ch.solid.beam([x + 1.1, y, z + 1.1], [x - 1.1, y + 3.4, z + 1.1], 0.18, 0xe8b820, 0.18); }
      world.add({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6, y0: 0, y1: 40 });
      ch.solid.box(34, 0.8, 1.4, 0xe8b820, [x - 8, 41, z]); ch.solid.box(10, 0.8, 1.4, 0xe8b820, [x + 12, 41, z]); ch.solid.box(5, 3, 4, 0x6a6a70, [x + 15, 40, z]); ch.solid.box(2.6, 2.4, 2.4, 0xdddddd, [x + 1, 42.6, z + 1.8]);
      ch.solid.beam([x, 46, z], [x - 24, 41, z], 0.12, 0x555, 0.12); ch.solid.beam([x, 46, z], [x + 12, 41, z], 0.12, 0x555, 0.12); ch.solid.box(0.4, 6, 0.4, 0xe8b820, [x, 44, z]);
      ch.glow.sph(0.35, 0xff3030, [x, 47.2, z], [1, 1, 1], 5); ch.solid.beam([x - 20, 41, z], [x - 20, 30, z], 0.04, 0x222, 0.04); ch.solid.box(2.2, 0.5, 1.6, 0x888, [x - 20, 29.6, z]); }
    // 重機・コンテナ・資材
    B(cx - 36, cz + 32, 5, 2.4, 2.6, 0x3a7bd5); B(cx - 36, cz + 32, 5, 2.4, 2.6, 0xe8e8ee, { y: 2.6 }); B(cx - 30, cz + 32, 5, 2.4, 2.6, 0x2a9a60);
    { const x = cx - 20, z = cz + 34; B(x, z, 4.2, 2.6, 1.1, 0xf2b820); B(x + 3, z, 2, 2.2, 2.3, 0xf2b820); chunk(x, z).solid.beam([x - 2, 1.4, z], [x - 6, 3.4, z], 0.35, 0xf2b820); chunk(x, z).solid.beam([x - 6, 3.4, z], [x - 8, 1.0, z], 0.28, 0xf2b820); }
    for (let i = 0; i < 6; i++) { chunk(cx, cz).solid.cyl(0.22, 0.22, 7, 0x9a9ea4, [cx - 35, 0.22 + (i % 3) * 0.4 + (i > 2 ? 0.35 : 0), cz + 6 + (i % 3) * 0.5], [0, 0, PI / 2], 8); }
    world.add({ x0: cx - 39, x1: cx - 31, z0: cz + 5, z1: cz + 8, y0: 0, y1: 1.4 });
    for (let i = 0; i < 4; i++) B(cx - 14 + i * 1.3, cz + 10, 0.4, 5, 0.4, 0x8a5a3a, { y: 0 }); B(cx - 12, cz + 10, 4.2, 5, 0.3, 0xc8a870, { y: 0.4 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; cone(cx - 10 + Math.cos(a) * 6, cz - 38 + 6 + Math.sin(a) * 2); }
    for (let i = 0; i < 4; i++) { B(cx - 38 + i * 2.2, cz + 14, 1.8, 0.2, 1.0, 0xe03030, { c: true }); }
    chunk(cx, cz).solid.cone(3.2, 2.6, 0xd8c8a0, [cx - 30, 1.3, cz - 38], [0, 0, 0], 12);
    // 裏路地とゴミ捨て場（東半分）
    P1(cx + 22, cz, 40, 88, 0x58585c, 0, 0.022);
    const rows = [[-34, -30], [-14, -30], [10, -30], [30, -30], [-34, -4], [-14, -4], [10, -4], [30, -4], [-34, 20], [-14, 20], [10, 20], [30, 20]];
    for (const [gx, gz] of rows) {
      if (gx < -20) continue;
      const w = 9.2 + rr(0, 2), d = 12.5; const x = cx + 6 + (gx + 34) * 0.55 + 0, z = cz + gz * 1.0 + 6 + 0;
      bld(x + 12 - 12, z, w, d, pick([10, 14, 18]), { style: pick(['apt', 'office']), color: pick([0xd8d4c8, 0xc8c8c0, 0xb8bcc0, 0xdcd0b8]) });
    }
    for (const [x, z] of [[cx + 4, cz - 15], [cx + 18, cz - 8], [cx + 26, cz + 6], [cx + 6, cz + 14], [cx + 20, cz + 24], [cx + 8, cz + 36], [cx + 30, cz - 26], [cx + 12, cz - 33]]) garbage(x, z, 6);
    for (const [x, z] of [[cx + 12, cz + 3], [cx + 28, cz + 36], [cx + 33, cz - 14]]) { B(x, z, 2.2, 1.2, 1.2, 0x2a6a4a); B(x, z, 2.3, 1.3, 0.1, 0x1a4a30, { y: 1.2, c: false }); }
    for (let i = 0; i < 6; i++) B(cx + 14 + (i % 3) * 1.2, cz - 22 + Math.floor(i / 3) * 1.2, 1.0, 1.0, 0.9, 0xc8a060);
    bld(cx + 30, cz - 12.5, 8, 8, 6, { style: 'apt', color: 0xc8c4b8, shop: false, roofStuff: false, roofColor: 0x6a6a68 });
    stairs(cx + 25.2, cz - 17.4, cx + 25.2, cz - 9.6, 0, 6, 1.6, 0x7a7e84);
    nshop(cx + 14, cz + 40, -1);
  }
  // ======== 銭湯・温泉街 (0,110) ========
  {
    const cx = 0, cz = 110;
    tile(cx, cz, 70, 70, 0xb8b0a0, 0xa89f8e, 3);
    // 銭湯
    { const x = cx - 2, z = cz - 8; bld(x, z, 26, 16, 8.5, { style: 'apt', color: 0xf0ebe0, shop: false, roofStuff: false });
      roofGable(x, z, 26, 16, 4.2, 8.9, 0x3a5662, true, 1.6); chunk(x, z).solid.box(26, 0.35, 0.5, 0x2a3e48, [x, 13.1, z]);
      // 唐破風の玄関
      B(x, z + 9.8, 9, 3.8, 0.5, 0x6a4a30, { y: 3.8, c: false }); for (const s of [-1, 1]) B(x + s * 3.6, z + 9.5, 0.45, 0.45, 3.8, 0x6a4a30);
      chunk(x, z).solid.add(prismGeo(10.5, 4.6, 2.2), 0x3a5662, [x, 4.3, z + 9.8], [0, 0, 0]);
      sign('ゆ', '#ffffff', '#1a6aa8', 3.4, 3.4, x, 11.5, z + 8.15, 0); halo(x, 11.5, z + 8.4, 3, 0xaee0ff);
      for (const s of [-1, 1]) { sign('ゆ', '#1a3a78', '#ffffff', 1.9, 2.6, x + s * 1.1, 2.1, z + 11.1, 0, true); }
      B(x + 11, z + 13.8, 0.12, 0.12, 0.12, 0x333, { y: 0, c: false });
      // 煙突
      const cxm = x + 14, czm = z - 3; B(cxm, czm, 2.4, 2.4, 32, 0xb86a4a); B(cxm, czm, 2.8, 2.8, 1.2, 0xf0f0e8, { y: 24, c: false }); B(cxm, czm, 2.8, 2.8, 0.7, 0xf0f0e8, { y: 31.5, c: false }); steams.push([cxm, 33, czm]);
      // 露天風呂
      const bx = x, bz = z - 24; for (let i = 0; i < 6; i++) { B(bx - 10 + i * 4, bz - 9.5, 4, 0.3, 2.4, 0xc8a060); B(bx - 10 + i * 4, bz + 9.5, 4, 0.3, 2.4, 0xc8a060); } for (let i = 0; i < 5; i++) { B(bx - 12, bz - 8 + i * 4, 0.3, 4, 2.4, 0xc8a060); B(bx + 12, bz - 8 + i * 4, 0.3, 4, 2.4, 0xc8a060); }
      P1(bx, bz, 22, 18, 0x9a8f78, 0, 0.022); B(bx, bz, 12, 8, 0.7, 0x8a8a90); chunk(bx, bz).glow.box(11, 0.05, 7, 0x9fe0ff, [bx, 0.72, bz]);
      for (let i = 0; i < 8; i++) SP(bx - 6 + i * 1.7, 0.8, bz - 4.2, 0.55, 0x7a7a80, [1, 0.8, 1]); steams.push([bx, 1.0, bz], [bx - 3, 1.0, bz + 1], [bx + 3, 1.0, bz - 1]);
      for (let i = 0; i < 3; i++) B(bx - 7 + i * 2.2, bz + 7, 1.2, 0.6, 0.4, 0xc8a060);
      for (let i = 0; i < 4; i++) { chunk(bx, bz).solid.cyl(0.12, 0.12, 1.0, 0xc8a060, [bx - 15 - i * 0.4, 0.5, bz + 14 + i], [0, 0, 0], 6); }
    }
    // 旅館と提灯
    for (const [dx, dz, w, d, rot] of [[-27, 0, 12, 16, 0], [26, -2, 11, 15, 0], [-27, 25, 12, 12, 0], [27, 24, 12, 12, 0]]) {
      const x = cx + dx, z = cz + dz; bld(x, z, w, d, 8, { style: 'apt', color: 0xe9dfca, shop: false, roofStuff: false });
      B(x, z, w + 0.3, d + 0.3, 0.8, 0x4a3426, { y: 3.9, c: false }); B(x, z, w + 0.3, d + 0.3, 0.8, 0x4a3426, { y: 0, c: false });
      roofGable(x, z, w, d, 3.2, 8.4, 0x3a4a52, true, 1.3);
      for (let i = 0; i < 3; i++) lantern(x + (dx > 0 ? -1 : 1) * (w / 2 + 0.6), 3.0, z - 4 + i * 4, 0.45, 0xff9a3a);
    }
    for (let i = -3; i <= 3; i++) { lantern(cx + i * 6, 5, cz + 22, 0.5, 0xff9a3a); } chunk(cx, cz).solid.beam([cx - 18, 5.6, cz + 22], [cx + 18, 5.6, cz + 22], 0.04, 0x222, 0.04);
    for (const [x, z] of [[-14, 22], [14, 22], [-8, 6], [18, 8]]) { const X = cx + x, Z = cz + z; B(X, Z, 0.6, 0.6, 0.5, 0x8a8a84); B(X, Z, 0.45, 0.45, 0.7, 0x9a9a94, { y: 0.5 }); GL(X, 1.25, Z, 0.34, 0.34, 0.34, 0xffd890); B(X, Z, 0.8, 0.8, 0.25, 0x8a8a84, { y: 1.4, c: false }); halo(X, 1.25, Z, 0.9, 0xffc070); }
    for (let i = 0; i < 6; i++) tree(cx - 32 + i * 12.4, cz - 40, 1.1, i % 2 ? 2 : 0);
    steams.push([cx - 15, 0.4, cz + 14], [cx + 12, 0.4, cz + 18], [cx - 30, 0.4, cz + 36]);
    bench(cx - 12, cz + 14); bench(cx + 10, cz + 14); vend(cx + 22, cz + 40, true, 0x2a7ad8); vend(cx + 23.4, cz + 40, true, 0xffc020);
    for (let i = 0; i < 4; i++) B(cx - 18 + i * 1.2, cz + 12, 0.15, 1.6, 0.9, 0x555, { c: true });
    nshop(cx - 32, cz + 41, -1);
  }
  // ======== 浅草 (110,110) ========
  {
    const cx = 110, cz = 110;
    tile(cx, cz, 90, 90, 0xbab2a2, 0xaaa292, 3);
    P1(cx, cz + 4, 8, 56, 0xc2b8a4, 0, 0.026);
    // 雷門
    { const x = cx, z = cz - 36; const red = 0xd22a1a;
      for (const s of [-1, 1]) for (const t of [-1, 1]) B(x + s * 5.5, z + t * 3, 1.1, 1.1, 7.5, red);
      for (const s of [-1, 1]) B(x + s * 7.7, z, 1.0, 7.2, 4, red); B(x - 7.6, z, 4.2, 5, 4.4, red, { c: true });
      B(x, z, 15.5, 7.5, 3.6, red, { y: 7.5 }); world.add({ x0: x - 8.5, x1: x + 8.5, z0: z - 4, z1: z + 4, y0: 3.8, y1: 11 });
      B(x, z, 17, 8.8, 0.5, 0x15151a, { y: 7.2, c: false }); roofGable(x, z, 16, 8, 3.6, 11.1, 0x3a4048, true, 2.4); B(x, z, 17.5, 0.4, 0.5, 0x15151a, { y: 14.5, c: false });
      B(x, z, 19, 9.6, 0.7, 0x2a2e34, { y: 11, c: false }); roofGable(x, z, 17, 8, 3.2, 3.6 + 0.2, 0x2a3036, true, 2.2);
      // 大提灯
      const ch = chunk(x, z); ch.glow.sph(1.5, 0xdd2a1a, [x, 3.7, z], [0.8, 1.3, 0.8], 12); ch.solid.cyl(0.9, 0.9, 0.3, 0x15151a, [x, 5.35, z]); ch.solid.cyl(0.9, 0.9, 0.3, 0x15151a, [x, 2.0, z]);
      sign('雷門', '#dd2a1a', '#101010', 1.9, 3.2, x, 3.7, z + 1.1, 0, true); sign('雷門', '#dd2a1a', '#101010', 1.9, 3.2, x, 3.7, z - 1.1, PI, true);
      halo(x, 3.8, z, 3.4, 0xff4a30); }
    // 仲見世通り
    for (const s of [-1, 1]) {
      let z = cz - 29;
      for (let i = 0; i < 8; i++) {
        const x = cx + s * 8.0, w = 7.5, d = 7.5; const colr = pick([0xf0e8d8, 0xe8d8b8, 0xf2f2ee, 0xd8c8a8]);
        B(x, z + w / 2, d, w, 4.2, colr); facadeBox(x, 0, z + w / 2, d + 0.05, 4.2, w + 0.05, 'shop', colr);
        const fx = x - s * (d / 2 + 0.05);
        const colA = pick([0xd22a1a, 0x1a3a78, 0xe8a020, 0x2a7a50]);
        B(fx - s * 0.9, z + w / 2, 1.9, w - 0.3, 0.25, colA, { y: 3.2, c: false });
        chunk(x, z).solid.box(2.0, 0.4, w - 0.2, 0x15151a, [fx - s * 1.0, 3.45, z + w / 2]); world.add({ x0: Math.min(fx - s * 0.1, fx - s * 1.9), x1: Math.max(fx - s * 0.1, fx - s * 1.9), z0: z + 0.2, z1: z + w - 0.2, y0: 3.0, y1: 3.6 });
        sign(pick(['人形焼', 'せんべい', 'お土産', '雷おこし', 'きびだんご', '名物', 'お茶']), '#f6efe0', '#7a1010', 5.4, 1.3, fx - s * 0.12, 4.9, z + w / 2, s > 0 ? PI / 2 : -PI / 2);
        for (let k = 0; k < 2; k++) lantern(fx - s * 0.8, 3.0, z + 1.8 + k * 3.8, 0.4, 0xe02a1a);
        // のぼり
        chunk(x, z).solid.box(0.06, 4, 0.06, 0x555, [fx - s * 2.1, 2, z + 0.4]); sign('名物', pick(['#d22a1a', '#1a3a78']), '#ffffff', 0.8, 2.6, fx - s * 2.1, 2.7, z + 0.7, PI / 2, true);
        z += w;
      }
      roofGable(cx + s * 8.0 + 0, cz - 29 + 30, 7.5, 60, 2.2, 4.2, 0x4a5058, false, 0.3);
    }
    for (let i = 0; i < 6; i++) { const z = cz - 26 + i * 8; chunk(cx, z).solid.beam([cx - 4.2, 5.0, z], [cx + 4.2, 5.0, z], 0.03, 0x222, 0.03); lantern(cx - 2, 4.4, z, 0.45); lantern(cx + 2, 4.4, z, 0.45); }
    // 宝蔵門
    { const x = cx, z = cz + 8; const red = 0xd22a1a; for (const s of [-1, 1]) for (const t of [-1, 1]) B(x + s * 5.5, z + t * 2.5, 1.0, 1.0, 5.5, red); B(x, z, 15, 6.5, 3.4, 0xe8ddc8, { y: 5.5 }); world.add({ x0: x - 8, x1: x + 8, z0: z - 3.5, z1: z + 3.5, y0: 4, y1: 8.9 });
      roofGable(x, z, 15, 6.5, 2.8, 8.9, 0x3a4048, true, 2.0); roofGable(x, z, 15, 6.5, 2.4, 5.6, 0x3a4048, true, 2.4); for (const s of [-1, 1]) B(x + s * 8, z, 1.8, 2.4, 3.2, 0x2a3a78); }
    // 五重塔
    { const x = cx - 28, z = cz + 28; B(x, z, 7, 7, 1.0, 0x9a9a94); let y = 1.0; for (let i = 0; i < 5; i++) { const s = 5.2 - i * 0.55; B(x, z, s, s, 2.8, i % 2 ? 0xe8ddc8 : 0xd22a1a, { y }); hip(x, z, s + 3.6 - i * 0.4, s + 3.6 - i * 0.4, 1.1, y + 2.8, 0x3a4048); y += 3.7; } chunk(x, z).solid.cyl(0.14, 0.14, 7, 0xd8a838, [x, y + 3, z], [0, 0, 0], 6); for (let i = 0; i < 5; i++) chunk(x, z).solid.torus(0.5 - i * 0.07, 0.06, 0xd8a838, [x, y + 1.2 + i * 0.9, z], [PI / 2, 0, 0], 10); halo(x, 4, z, 6, 0xffb860); }
    // 本堂
    { const x = cx + 2, z = cz + 36; B(x, z, 30, 14, 1.4, 0x9a9a94, { c: true }); stairs(x, z + 14, x, z + 7.2, 0, 1.4, 8, 0x9a9a94, false);
      B(x, z, 26, 11, 7, 0xe8ddc8, { y: 1.4 }); for (let i = 0; i < 9; i++) B(x - 12 + i * 3, z + 5.8, 0.7, 0.7, 7, 0xd22a1a); B(x, z + 5.6, 26, 0.5, 0.6, 0xd22a1a, { y: 7.8, c: false });
      B(x, z, 28, 13, 0.6, 0x15151a, { y: 8.4, c: false }); roofGable(x, z, 26, 11, 5.8, 9.0, 0x3a4048, true, 2.6); lantern(x, 6, z + 7.2, 0.9); }
    // 常香炉と屋台
    { const x = cx, z = cz + 22; B(x, z, 2.4, 2.4, 1.4, 0x3a3a3e); B(x, z, 2.8, 2.8, 0.3, 0x2a2a2e, { y: 1.4, c: false }); steams.push([x, 1.8, z]); }
    for (const [x, z] of [[-14, 14], [14, 18], [-16, -2], [16, 0], [30, 26], [30, -8]]) tree(cx + x, cz + z, 1, 1);
    for (const [x, z] of [[-22, 14], [20, 22], [-30, -8], [30, 8]]) { B(cx + x, cz + z, 3.2, 2.2, 2.4, 0xf0e4c8); hip(cx + x, cz + z, 4.2, 3.2, 1.2, 2.4, pick([0xd22a1a, 0x1a3a78])); lantern(cx + x, 2.0, cz + z + 1.3, 0.35); }
    bld(cx + 35, cz - 10, 14, 16, 28, { style: 'apt', color: 0xd8d0c0 }); bld(cx - 36, cz - 8, 12, 14, 22, { style: 'apt', color: 0xe0d0b8 });
    nshop(cx + 28, cz - 36, 1);
  }

  // ======== 外周の壁（大きなビル群） ========
  for (let side = 0; side < 4; side++) {
    let t = -176;
    while (t < 176) {
      const w = rr(14, 26), h = rr(46, 110), d = 18; const c = t + w / 2;
      const x = side === 0 ? c : side === 1 ? c : side === 2 ? -167 : 167, z = side === 0 ? -167 : side === 1 ? 167 : c;
      if (side < 2) bld(x, z, w, d, h, { style: pick(['glass', 'office', 'glass']), color: pick([0xbac4cf, 0xa8b4c0, 0xd0d4d8]), shop: false, roofStuff: false });
      else if (c > -158 && c < 158) bld(x, z, d, w, h, { style: pick(['glass', 'office']), color: pick([0xbac4cf, 0xa8b4c0, 0xd0d4d8]), shop: false, roofStuff: false });
      t += w + 0.4;
    }
  }
  // 遠景のスカイライン
  for (let i = 0; i < 70; i++) {
    const a = R() * PI * 2, dist = rr(210, 340), x = Math.cos(a) * dist, z = Math.sin(a) * dist, w = rr(14, 34), h = rr(50, 200);
    facadeBox(x, 0, z, w, h, rr(14, 30), pick(['glass', 'office']), pick([0x8d9aa8, 0xa0aab4, 0x7e8c9c]));
  }

  // ======== 並べた街灯・自販機・ベンチ（大通り沿い） ========
  for (const cx of cellC) for (const cz of cellC) {
    for (let i = -3; i <= 3; i++) { if (Math.abs(i) < 1) continue; if (R() < 0.7) tree(cx + i * 12, cz + 40.2, 0.9); if (R() < 0.7) tree(cx - 40.2, cz + i * 12 + 6, 0.9); }
    if (R() < 0.8) bin(cx + 12, cz - 41); if (R() < 0.8) vend(cx - 22, cz + 41, true, pick([0xe03030, 0x2a7ad8]));
  }
  // 通りの車
  for (let i = 0; i < 16; i++) {
    const vert = R() < 0.5; const lane = pick([-55, 55, 0]); const along = rr(-140, 140);
    const x = vert ? lane + pick([-3.5, 3.5]) : along, z = vert ? along : lane + pick([-3.5, 3.5]);
    if (Math.abs(x) < 14 && Math.abs(z) < 50 && lane === 0) continue;
    car(x, z, vert, pick([0xe8e8ec, 0x2a2a30, 0xd02a2a, 0xe8c030, 0x2a5ac0, 0x3a8a5a, 0xf0f0e0]), R() < 0.12 ? 2 : 0);
  }

  // ===== マテリアル作成とメッシュ化 =====
  const facMats: Record<string, THREE.MeshStandardMaterial> = {};
  for (const s of Object.keys(FAC)) { const { map, emi } = drawFacade(s); facMats[s] = new THREE.MeshStandardMaterial({ map, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.85, metalness: 0.05 }); }
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 });
  const p1Mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const p2Mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const haloMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const signMats: THREE.MeshBasicMaterial[] = [];
  for (const [, ch] of chunks) {
    const add = (m: THREE.Mesh | null, cast = true) => { if (m) { m.castShadow = cast; group.add(m); } };
    add(ch.solid.mesh(solidMat, true, true)); add(ch.p1.mesh(p1Mat, false, true)); add(ch.p2.mesh(p2Mat, false, true));
    add(ch.glow.mesh(glowMat, false, false)); add(ch.halo.mesh(haloMat, false, false)); add(ch.pool.mesh(poolMat, false, false));
    for (const s of Object.keys(ch.fac)) add(ch.fac[s].mesh(facMats[s], true, true));
    for (const [, e] of ch.signs) {
      let mat = (e.t as any).__mat; if (!mat) { mat = new THREE.MeshBasicMaterial({ map: e.t, toneMapped: false, side: THREE.DoubleSide }); e.t.__mat = mat; signMats.push(mat); }
      add(e.g.mesh(mat, false, false), false);
    }
  }
  // 湯気は engine 側のパーティクルで再現

  // 遠景の富士山
  {
    const g = new G(); g.add(new THREE.ConeGeometry(240, 190, 24, 1, true), 0x4a5f86, [-520, 80, -90]); g.add(new THREE.ConeGeometry(70, 58, 24, 1, true), 0xf2f4fa, [-520, 144, -90]);
    const m = g.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), false, false); if (m) group.add(m);
  }

  // ===== 「ぬ」の配置候補と開始位置 =====
  const nuSpots: number[][] = [];
  let tries = 0;
  while (nuSpots.length < 96 && tries++ < 5000) {
    const x = rr(-146, 146), z = rr(-146, 146);
    if (!world.free(x, z, 1.8)) continue;
    if (nuSpots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 14)) continue;
    nuSpots.push([x, z]);
  }
  const spawns: number[][] = [];
  tries = 0;
  while (spawns.length < 17 && tries++ < 8000) {
    const x = rr(-140, 140), z = rr(-140, 140);
    if (!world.free(x, z, 2.5)) continue;
    if (spawns.some((p) => Math.hypot(p[0] - x, p[1] - z) < 46)) continue;
    spawns.push([x, z]);
  }
  while (spawns.length < 17) spawns.push([rr(-100, 100), rr(-100, 100)]);

  const update = (night: number, t: number) => {
    for (const k of Object.keys(facMats)) facMats[k].emissiveIntensity = night * 1.5;
    haloMat.opacity = night * 0.9; poolMat.opacity = night * 0.8;
    for (const m of signMats) m.color.setScalar(0.78 + night * 0.35);
    glowMat.color.setScalar(0.82 + night * 0.3);
    for (const s of screensList) {
      s.t += 1;
      if (s.t % 14 !== 0) continue;
      const x = s.cx, w = 512, h = 288; const tt = t * 0.6 + s.kind * 1.7;
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, `hsl(${(tt * 40) % 360},85%,55%)`); g.addColorStop(1, `hsl(${(tt * 40 + 120) % 360},85%,35%)`);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.font = `900 ${96}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const msgs = ['ぬ', 'Nショップ', '新東京', 'バトル', '夜は休戦', 'N POINT'];
      x.fillText(msgs[Math.floor(tt / 2.2 + s.kind) % msgs.length], w / 2, h / 2);
      for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + 0.2 * Math.sin(tt * 3 + i)})`; x.fillRect(20 + i * 80, h - 36 - 24 * Math.abs(Math.sin(tt * 2 + i)), 56, 30); }
      s.tex.needsUpdate = true; s.mat.color.setScalar(0.85 + night * 0.25);
    }
  };
  const districts = [
    { name: '新宿・都庁', x: -110, z: -110 }, { name: '東京駅', x: 0, z: -110 }, { name: '東京タワー', x: 110, z: -110 },
    { name: '秋葉原', x: -110, z: 0 }, { name: '渋谷スクランブル', x: 0, z: 0 }, { name: '下町・歩道橋', x: 110, z: 0 },
    { name: '工事現場・ゴミ捨て場', x: -110, z: 110 }, { name: '銭湯・温泉街', x: 0, z: 110 }, { name: '浅草・雷門', x: 110, z: 110 },
  ];
  return { world, group, shops, nuSpots, spawns, steams, update, districts };
}

export { nuGeometry };
