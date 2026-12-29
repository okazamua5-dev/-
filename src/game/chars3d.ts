// @ts-nocheck
import * as THREE from 'three';
import { G, latheGeo, taperTube, toonMat, outlineMat, canvasTex, clamp, lerp } from './gfx';
import { buildWeapon } from './weapons';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sp = (th: number, ph: number, r: number) => V(r * Math.sin(th) * Math.sin(ph), r * Math.cos(th), r * Math.sin(th) * Math.cos(ph));

// 0.5〜: 武器ごとの「構え」（1で武器の先端が前を向く）
const AIM: Record<string, number> = { pen: 0.55, umbrella: 0.5, tongs: 0.55, bat: 0.5, ladle: 0.55, wok: 0.7, cone: 0.55, hanger: 0.4, cattoy: 0.45, chair: 0.3 };

// ---------------- 顔テクスチャ ----------------
function faceTex(L: any, kid: boolean) {
  return canvasTex(320, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.lineCap = 'round'; x.lineJoin = 'round';
    const E = L.eye, ink = '#2a1822';
    const k = E.k;
    const size: any = { round: [34, 40], sharp: [34, 28], tare: [35, 36], small: [17, 18], dot: [8, 9], wide: [38, 46], star: [37, 44] }[k];
    const ey = kid ? 132 : 124, exs = kid ? 84 : 92;
    for (const side of [-1, 1]) {
      const cx = 160 + side * (160 - exs) * 0.92 * 1.0;
      const [ew, eh] = size;
      const tilt = (k === 'sharp' ? 0.22 : k === 'tare' ? -0.2 : 0.04) * -side;
      x.save(); x.translate(cx, ey); x.rotate(tilt);
      if (k === 'dot') {
        x.fillStyle = ink; x.beginPath(); x.ellipse(0, 0, ew, eh, 0, 0, PI * 2); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-3, -4, 3, 0, PI * 2); x.fill();
      } else if (k === 'small') {
        x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, ew * 1.1, eh * 0.8, 0, 0, PI * 2); x.fill();
        x.fillStyle = '#' + E.c.toString(16).padStart(6, '0'); x.beginPath(); x.ellipse(side * 1, 1, ew * 0.62, eh * 0.78, 0, 0, PI * 2); x.fill();
        x.fillStyle = ink; x.beginPath(); x.arc(side, 1, ew * 0.33, 0, PI * 2); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-3, -4, 3, 0, PI * 2); x.fill();
        x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.ellipse(0, 0, ew * 1.1, eh * 0.8, 0, PI * 1.05, PI * 1.95); x.stroke();
      } else {
        x.save(); x.beginPath(); x.ellipse(0, 0, ew, eh, 0, 0, PI * 2); x.clip();
        x.fillStyle = '#fffaf8'; x.fillRect(-ew, -eh, ew * 2, eh * 2);
        const ir = ew * 0.74, iy = eh * 0.96;
        const gr = x.createLinearGradient(0, -iy, 0, iy);
        const base = new THREE.Color(E.c);
        gr.addColorStop(0, '#' + base.clone().multiplyScalar(0.35).getHexString());
        gr.addColorStop(0.55, '#' + base.getHexString());
        gr.addColorStop(1, '#' + base.clone().lerp(new THREE.Color(0xffffff), 0.45).getHexString());
        x.fillStyle = gr; x.beginPath(); x.ellipse(side * -1, 2, ir, iy, 0, 0, PI * 2); x.fill();
        x.fillStyle = ink; x.beginPath(); x.ellipse(side * -1, 3, ir * 0.42, iy * 0.52, 0, 0, PI * 2); x.fill();
        x.fillStyle = '#fff';
        if (k === 'star') {
          x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 11; const a = -PI / 2 + (i * PI) / 5; x.lineTo(-ir * 0.28 + Math.cos(a) * r, -iy * 0.38 + Math.sin(a) * r); } x.fill();
        } else { x.beginPath(); x.ellipse(-ir * 0.32, -iy * 0.36, ir * 0.3, ir * 0.34, 0, 0, PI * 2); x.fill(); }
        x.beginPath(); x.arc(ir * 0.34, iy * 0.42, ir * 0.13, 0, PI * 2); x.fill();
        x.restore();
        // 上まぶた
        x.strokeStyle = ink; x.lineWidth = k === 'sharp' ? 7 : 6;
        x.beginPath(); x.ellipse(0, 0, ew, eh, 0, PI * 1.02, PI * 1.98); x.stroke();
        if (E.lash) { // まつげ（外側の跳ね）
          x.lineWidth = 5; const ox = -side * 0; void ox;
          x.beginPath(); x.moveTo(side * -ew, -eh * 0.1); x.quadraticCurveTo(side * -ew * 1.2, -eh * 0.35, side * -ew * 1.38, -eh * 0.62); x.stroke();
          x.lineWidth = 3.5; x.beginPath(); x.moveTo(side * -ew * 0.8, -eh * 0.62); x.quadraticCurveTo(side * -ew * 0.98, -eh * 0.8, side * -ew * 1.1, -eh * 0.94); x.stroke();
        }
        x.lineWidth = 2.5; x.beginPath(); x.ellipse(0, 0, ew, eh, 0, PI * 0.15, PI * 0.85); x.stroke();
      }
      x.restore();
      // まゆ
      const by = ey - size[1] - (k === 'dot' ? 22 : 20), inX = 160 + side * 26, outX = 160 + side * (160 - exs) * 0.92 + side * size[0] * 0.95;
      let yi = by, yo = by;
      if (L.brow === 'angry') { yi = by + 9; yo = by - 7; } else if (L.brow === 'sad') { yi = by - 9; yo = by + 5; } else if (L.brow === 'thick') { yi = by + 2; yo = by - 3; } else { yi = by + 1; yo = by - 2; }
      x.strokeStyle = '#' + new THREE.Color(L.hair.c).multiplyScalar(0.55).getHexString();
      x.lineWidth = L.brow === 'thick' ? 10 : L.brow === 'angry' ? 7 : 4.5;
      x.beginPath(); x.moveTo(inX, yi); x.quadraticCurveTo((inX + outX) / 2, Math.min(yi, yo) - 5, outX, yo); x.stroke();
      if (L.blush) {
        x.fillStyle = 'rgba(255,105,125,0.42)'; x.beginPath(); x.ellipse(160 + side * 100, ey + size[1] + 14, 27, 11, 0, 0, PI * 2); x.fill();
        x.strokeStyle = 'rgba(235,70,95,0.55)'; x.lineWidth = 2.5;
        for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(160 + side * 100 - 12 + i * 11, ey + size[1] + 22); x.lineTo(160 + side * 100 - 6 + i * 11, ey + size[1] + 8); x.stroke(); }
      }
    }
    // 鼻
    x.strokeStyle = 'rgba(140,70,55,0.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(157, ey + 36); x.quadraticCurveTo(160, ey + 42, 164, ey + 37); x.stroke();
    // 口
    const my = kid ? 204 : 196; x.strokeStyle = '#6a2a30'; x.lineWidth = 4.5; x.fillStyle = '#7a2230';
    const lip = L.lip ? '#' + L.lip.toString(16).padStart(6, '0') : null;
    const mo = L.mouth;
    x.beginPath();
    if (mo === 'smile') { x.moveTo(138, my - 4); x.quadraticCurveTo(160, my + 20, 182, my - 4); x.stroke(); if (lip) { x.strokeStyle = lip; x.lineWidth = 8; x.stroke(); } }
    else if (mo === 'flat') { x.moveTo(142, my + 2); x.lineTo(178, my + 2); x.stroke(); }
    else if (mo === 'small') { x.moveTo(150, my); x.quadraticCurveTo(160, my + 7, 170, my); x.stroke(); }
    else if (mo === 'frown') { x.moveTo(140, my + 8); x.quadraticCurveTo(160, my - 8, 180, my + 8); x.stroke(); }
    else if (mo === 'smirk') { x.moveTo(138, my + 4); x.quadraticCurveTo(162, my + 10, 184, my - 8); x.stroke(); x.beginPath(); x.moveTo(176, my - 2); x.lineTo(184, my - 8); x.stroke(); }
    else if (mo === 'cat') { x.moveTo(136, my - 2); x.quadraticCurveTo(148, my + 14, 160, my); x.quadraticCurveTo(172, my + 14, 184, my - 2); x.stroke(); }
    else if (mo === 'oh') { x.ellipse(160, my + 3, 10, 12, 0, 0, PI * 2); x.fill(); }
    else if (mo === 'open' || mo === 'grin' || mo === 'tongue') {
      x.moveTo(132, my - 6); x.quadraticCurveTo(160, my + (mo === 'grin' ? 6 : 0), 188, my - 6); x.quadraticCurveTo(176, my + 36, 160, my + 36); x.quadraticCurveTo(144, my + 36, 132, my - 6); x.fill();
      x.save(); x.clip(); x.fillStyle = '#ff8a8a'; x.beginPath(); x.ellipse(160, my + 34, 22, 14, 0, 0, PI * 2); x.fill(); x.restore();
      if (mo === 'grin') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(136, my - 5); x.quadraticCurveTo(160, my + 3, 184, my - 5); x.lineTo(182, my + 6); x.quadraticCurveTo(160, my + 12, 138, my + 6); x.fill(); }
      if (mo === 'tongue') { x.fillStyle = '#ff7a8a'; x.beginPath(); x.ellipse(172, my + 26, 12, 17, 0.2, 0, PI * 2); x.fill(); }
    }
    if (mo === 'smirk' && L.fang !== 0) { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(170, my + 3); x.lineTo(176, my + 3); x.lineTo(173, my + 13); x.fill(); }
    // 眼帯
    if (L.patch) {
      const cx = 160 + (160 - exs) * 0.92;
      x.fillStyle = '#16121c'; x.beginPath(); x.ellipse(cx, ey, 46, 40, 0.15, 0, PI * 2); x.fill();
      x.strokeStyle = '#16121c'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - 40, ey - 18); x.lineTo(60, ey - 46); x.stroke(); x.beginPath(); x.moveTo(cx + 42, ey - 12); x.lineTo(310, ey - 40); x.stroke();
    }
  });
}

function deformHead(geo: THREE.BufferGeometry, R: number) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ny = y / R; x *= 0.94;
    if (ny < 0) { const t = Math.min(1, -ny); const k = Math.pow(t, 1.6); x *= 1 - 0.42 * k; z *= 1 - 0.17 * k; y *= 1 + 0.07 * k; }
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------- 髪 ----------------
function buildHair(h: any, R: number, beard: any) {
  const g = new G();
  const c = h.c, c2 = h.c2 ?? h.c;
  const cap = (tf: number, tb: number, grow = 1.07, col = c) => {
    const L = ((tf + tb) / 2) * PI, tilt = ((tb - tf) / 2) * PI;
    g.add(new THREE.SphereGeometry(R * grow, 30, 18, 0, PI * 2, 0, L), col, [0, 0, 0], [-tilt, 0, 0], [0.97, 1.0, 1.03]);
  };
  const lock = (pts: THREE.Vector3[], r0: number, r1: number, col = c) => g.add(taperTube(pts, r0, r1, col, 7, 8));
  const bangs = (n: number, len: number, spread = 1.0, th = 0.31, col = c, thick = 0.03) => {
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0 : i / (n - 1) * 2 - 1; const ph = f * spread;
      const root = sp(th * PI, ph, R * 1.06);
      const l = len * (0.8 + 0.4 * Math.abs(Math.sin(i * 2.3)));
      const side = f * 0.02 * (h.s === 'side' ? 0 : 1) + (h.s === 'side' || h.s === 'updo' ? 0.014 : 0);
      lock([root, root.clone().add(V(side * 0.5, -l * 0.45, 0.014)), root.clone().add(V(side, -l, 0.012 + 0.004 * Math.cos(f)))], thick, 0.002, col);
    }
  };
  const sideLocks = (len: number, th = 0.42, col = c) => {
    for (const s of [-1, 1]) lock([sp(th * PI, s * 1.28, R * 1.05), sp((th + 0.12) * PI, s * 1.4, R * 1.08), sp((th + 0.16) * PI, s * 1.42, R * 1.08).add(V(0, -len, 0.01))], 0.034, 0.006, col);
  };
  const backHair = (n: number, len: number, flare = 1, col2 = false) => {
    for (let i = 0; i < n; i++) {
      const ph = PI + (i / (n - 1) - 0.5) * PI * 1.25;
      const P0 = sp(0.3 * PI, ph, R * 1.05), P1 = sp(0.62 * PI, ph, R * 1.13);
      const col = col2 && i % 2 ? c2 : c;
      lock([P0, P1, V(P1.x * 1.08 * flare, P1.y - len * 0.5, P1.z * 1.04), V(P1.x * 1.1 * flare, P1.y - len, P1.z * (flare > 1 ? 1.08 : 0.95))], 0.045, 0.012, col);
    }
  };
  const bow = (p: THREE.Vector3, col: number, s = 1) => { g.cone(0.03 * s, 0.07 * s, col, [p.x + 0.03 * s, p.y, p.z], [0, 0, PI / 2]); g.cone(0.03 * s, 0.07 * s, col, [p.x - 0.03 * s, p.y, p.z], [0, 0, -PI / 2]); g.sph(0.015 * s, col, [p.x, p.y, p.z]); };
  const spike = (th: number, ph: number, len: number, rr = 0.042, col = c, up = 0.8) => {
    const base = sp(th * PI, ph, R * 1.0); const d = base.clone().normalize().add(V(0, up, 0)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    const pos = base.clone().add(d.clone().multiplyScalar(len * 0.42));
    g.add(new THREE.ConeGeometry(rr, len, 8), col, [pos.x, pos.y, pos.z], [e.x, e.y, e.z]);
  };
  switch (h.s) {
    case 'short': cap(0.33, 0.8); bangs(7, 0.075, 1.0); sideLocks(0.04, 0.45); break;
    case 'slick': cap(0.25, 0.78, 1.07); g.sph(R * 0.5, c, [0, R * 0.9, R * 0.45], [1.05, 0.6, 0.85], 12); sideLocks(0.04, 0.45); bangs(3, 0.05, 0.4, 0.22); break;
    case 'buzz': cap(0.3, 0.72, 1.035); break;
    case 'spiky': cap(0.34, 0.75, 1.06);
      for (let i = 0; i < 9; i++) spike(0.12 + 0.07 * (i % 3), (i / 9) * PI * 2 + 0.3, 0.15 + 0.05 * ((i * 7) % 3) / 2, 0.045, c);
      for (const f of [-0.55, 0, 0.55]) { const b = sp(0.31 * PI, f, R * 1.05); g.add(new THREE.ConeGeometry(0.036, 0.1, 7), c, [b.x, b.y - 0.035, b.z + 0.025], [0.5 - Math.abs(f) * 0.1, 0, -f * 0.5 + (f < 0 ? 0.2 : -0.2)]); }
      sideLocks(0.03, 0.45); break;
    case 'messy': cap(0.32, 0.8, 1.07);
      for (let i = 0; i < 11; i++) { const th = (0.12 + 0.34 * ((i * 37) % 10) / 10) * PI, ph = i * 2.4; const r0 = sp(th, ph, R * 1.05); const o = r0.clone().normalize(); lock([r0, r0.clone().add(o.clone().multiplyScalar(0.05)).add(V(0, 0.03, 0)), r0.clone().add(o.clone().multiplyScalar(0.1)).add(V(0.015 * Math.sin(i), 0.04 + 0.03 * (i % 3), 0))], 0.035, 0.003); }
      bangs(7, 0.085, 1.0); sideLocks(0.07, 0.45); break;
    case 'bob': cap(0.32, 0.82, 1.075); bangs(9, 0.07, 1.05, 0.3, c, 0.032); backHair(13, 0.11, 1.0); sideLocks(0.12, 0.45);
      if (h.ahoge) lock([sp(0.04 * PI, 0.0, R * 1.05), sp(0.04 * PI, 0.0, R * 1.05).add(V(0, 0.08, 0.02)), V(0.04, R * 1.05 + 0.15, 0.03), V(0.07, R * 1.05 + 0.13, 0.02)], 0.011, 0.003);
      break;
    case 'long': cap(0.29, 0.8, 1.075); bangs(9, 0.075, 1.05, 0.29, c, 0.032); backHair(13, 0.46, 1.04, !!h.c2); sideLocks(0.3, 0.45); break;
    case 'twin': cap(0.31, 0.8); bangs(9, 0.075, 1.0, 0.3, c, 0.032); sideLocks(0.09, 0.45);
      for (const s of [-1, 1]) { lock([V(s * R * 0.8, R * 0.62, -R * 0.1), V(s * R * 1.5, R * 0.1, -R * 0.15), V(s * R * 1.85, -R * 1.3, R * 0.0), V(s * R * 1.55, -R * 2.9, R * 0.25)], 0.058, 0.01); bow(V(s * R * 0.92, R * 0.52, -R * 0.1), 0xff3355, 0.9); }
      break;
    case 'pony': cap(0.31, 0.8); bangs(8, 0.07, 1.0); sideLocks(0.15, 0.45);
      lock([V(0, R * 0.6, -R * 0.9), V(0, R * 1.0, -R * 1.5), V(0, R * 0.0, -R * 2.1), V(0, -R * 1.8, -R * 1.9)], 0.06, 0.01);
      bow(V(0, R * 0.62, -R * 0.98), h.c2 ?? 0xff3355, 1.1); break;
    case 'lowpony': cap(0.3, 0.8); bangs(7, 0.08, 1.0, 0.28); sideLocks(0.2, 0.45);
      lock([V(0, -R * 0.2, -R * 1.0), V(0, -R * 0.9, -R * 1.25), V(0, -R * 2.4, -R * 1.25), V(0, -R * 3.5, -R * 1.1)], 0.05, 0.012); break;
    case 'side': cap(0.31, 0.8); bangs(7, 0.075, 1.0); sideLocks(0.06, 0.45);
      lock([V(R * 0.95, R * 0.4, -R * 0.15), V(R * 1.5, R * 0.1, -R * 0.25), V(R * 1.7, -R * 1.2, -R * 0.15), V(R * 1.5, -R * 2.3, R * 0.05)], 0.05, 0.01);
      g.torus(0.034, 0.012, 0xff3b5c, [R * 0.98, R * 0.38, -R * 0.15], [0, PI / 2 - 0.4, 0]); break;
    case 'odango': cap(0.31, 0.8); bangs(8, 0.075, 1.0); sideLocks(0.1, 0.45);
      for (const s of [-1, 1]) { g.sph(0.095, c, [s * 0.11, R * 0.96, -0.02], [1, 1, 1], 14); g.torus(0.06, 0.012, 0xd05a6a, [s * 0.11, R * 0.82, -0.02], [PI / 2, 0, 0]); }
      break;
    case 'updo': cap(0.28, 0.76, 1.07); bangs(6, 0.08, 0.9, 0.27); sideLocks(0.2, 0.45);
      g.sph(0.09 * (h.big ? 1.3 : 1), c, [0, R * 0.78, -R * 0.82], [1, 1, 1], 14);
      if (h.big) { g.sph(R * 0.9, c, [0, R * 0.55, -R * 0.1], [1.15, 0.8, 1.15], 14); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; g.sph(0.045, c, [Math.cos(a) * R * 0.95, R * 0.4, Math.sin(a) * R * 0.95 - R * 0.1], [1, 1, 1], 8); } }
      break;
    case 'longbang': cap(0.3, 0.8); bangs(11, 0.14, 1.1, 0.3, c, 0.034); backHair(9, 0.2, 1.0); sideLocks(0.2, 0.45); break;
    default: cap(0.32, 0.8); bangs(7, 0.07, 1.0);
  }
  if (beard) {
    const mk = (a: number, b: number, w: number, col: number, grow = 1.05) => {
      const geo = new THREE.SphereGeometry(R * grow, 24, 8, PI / 2 - w, w * 2, a * PI, (b - a) * PI);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ny = y / R; x *= 0.94; if (ny < 0) { const t = Math.min(1, -ny); const k = Math.pow(t, 1.6); x *= 1 - 0.42 * k; z *= 1 - 0.17 * k; y *= 1 + 0.07 * k; } p.setXYZ(i, x, y, z); }
      geo.computeVertexNormals();
      g.add(geo, col);
    };
    mk(0.725, 0.98, 1.85, beard, 1.05); mk(0.615, 0.66, 0.5, beard, 1.045);
  }
  return g;
}

// ---------------- 体 ----------------
const PM = [[0, -0.085], [0.105, -0.075], [0.15, -0.04], [0.158, 0.03], [0.145, 0.12], [0.135, 0.2], [0.146, 0.3], [0.168, 0.38], [0.178, 0.43], [0.16, 0.47], [0.085, 0.5], [0.058, 0.525], [0.052, 0.56], [0, 0.575]];
const PF = [[0, -0.085], [0.11, -0.075], [0.156, -0.035], [0.162, 0.03], [0.135, 0.14], [0.112, 0.21], [0.126, 0.3], [0.144, 0.37], [0.15, 0.42], [0.14, 0.465], [0.078, 0.5], [0.052, 0.525], [0.047, 0.56], [0, 0.575]];

function interp(pf: number[][], y: number) {
  for (let i = 0; i < pf.length - 1; i++) { const a = pf[i], b = pf[i + 1]; if (y >= a[1] && y <= b[1]) return lerp(a[0], b[0], (y - a[1]) / Math.max(1e-6, b[1] - a[1])); }
  return 0.05;
}
function triGeo(a: number[], b: number[], c: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  g.computeVertexNormals();
  return g;
}

function limbG(len: number, rTop: number, rBot: number, zones: any[][], cap = 1) {
  const colorAt = (t: number) => { let c = zones[0][1]; for (const z of zones) if (t >= z[0] - 1e-6) c = z[1]; return c; };
  const pts: any[] = [];
  const cb = colorAt(1);
  for (let k = 0; k <= 4; k++) { const a = (k / 4) * (PI / 2); pts.push([rBot * Math.sin(a), -len - rBot * Math.cos(a) * cap, cb]); }
  const ts: number[] = [];
  const N = 8;
  for (let i = N; i >= 0; i--) ts.push(i / N);
  for (const z of zones) if (z[0] > 0 && z[0] < 1) { ts.push(z[0] + 0.0005); ts.push(z[0] - 0.0005); }
  ts.sort((a, b) => b - a);
  for (const t of ts) pts.push([lerp(rTop, rBot, t) * (1 + 0.07 * Math.sin(PI * t)), -len * t, colorAt(t)]);
  const ct = colorAt(0);
  for (let k = 1; k <= 4; k++) { const a = PI / 2 - (k / 4) * (PI / 2); pts.push([rTop * Math.sin(a), rTop * Math.cos(a) * cap, ct]); }
  const g = new G();
  g.add(latheGeo(pts, 14), null);
  return g;
}

export interface CharModel {
  root: THREE.Group; rig: any; time: number; phase: number; faceMat: THREE.MeshBasicMaterial; weapon: THREE.Group; grip: THREE.Group;
  setTint(v: number): void; animate(dt: number, a: any): void; meshes: THREE.Mesh[]; setAlpha(a: number): void; height: number; weaponKey: string;
}

export function buildCharacter(def: any): CharModel {
  const L = def.look, o = L.o;
  const female = def.body !== 'm', kid = def.body === 'c';
  const bulk = L.bulk ?? 1, bw = Math.pow(bulk, 0.7), bl = Math.pow(bulk, 0.8);
  const hs = kid ? 1.16 : 1, skin = L.skin;
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.9; root.add(hips);
  const meshes: THREE.Mesh[] = [];
  const mk = (g: G, parent: THREE.Object3D, outline = true, mat: any = toonMat) => {
    const m = g.mesh(mat, true, true); if (!m) return null;
    parent.add(m); meshes.push(m);
    if (outline) { const ol = new THREE.Mesh(m.geometry, outlineMat); ol.userData.outline = 1; m.add(ol); }
    return m;
  };
  const topC = o.top, botC = o.bottom;
  const isDress = o.bt === 'long';
  const waistC = isDress ? topC : botC;

  // ----- 胴体 -----
  const prof = (female ? PF : PM).map(([r, y]) => [r * bw * (kid ? 0.86 : 1) * (L.hunch ? 0.98 : 1), y]);
  const sz = 0.62 * (bulk > 1 ? 1.05 : bulk < 0.9 ? 0.9 : 1);
  const rAt = (y: number) => interp(prof, y);
  const colAt = (y: number) => (y > 0.49 ? skin : y < 0.035 ? waistC : topC);
  const torsoPts: any[] = [];
  for (const [r, y] of prof) {
    if (y < 0.035 && prof.find((p) => p[1] > 0.035 && p[1] - y < 1) && y + 1e-6 < 0.035) torsoPts.push([r, y, colAt(y - 1e-4)]);
    else torsoPts.push([r, y, colAt(y)]);
  }
  // 境界リングの挿入（ウエスト・首）
  const withEdges: any[] = [];
  for (let i = 0; i < torsoPts.length; i++) {
    withEdges.push(torsoPts[i]);
    const a = prof[i], b = prof[i + 1];
    if (b) for (const ey of [0.035, 0.49]) if (a[1] < ey && b[1] > ey) { const r = rAt(ey); withEdges.push([r, ey - 1e-4, colAt(ey - 1e-4)]); withEdges.push([r, ey + 1e-4, colAt(ey + 1e-4)]); }
  }
  const tg = new G();
  tg.add(latheGeo(withEdges, 22, 1, sz), null);
  const spine = new THREE.Group(); hips.add(spine);
  const zfront = (y: number) => rAt(y) * sz + 0.004;
  if (o.inner) {
    tg.add(triGeo([-0.058, 0.485, zfront(0.485) + 0.004], [0, 0.26, zfront(0.26) + 0.004], [0.058, 0.485, zfront(0.485) + 0.004]), o.inner);
  }
  if (o.collar) tg.torus(0.062, 0.016, o.collar, [0, 0.49, 0], [PI / 2, 0, 0], 16);
  if (o.tie) { tg.add(triGeo([-0.016, 0.47, zfront(0.47) + 0.012], [0, 0.2, zfront(0.2) + 0.012], [0.016, 0.47, zfront(0.47) + 0.012]), o.tie); tg.sph(0.02, o.tie, [0, 0.465, zfront(0.465) + 0.012], [1, 0.8, 0.6], 8); }
  if (o.ribbon) { const z = zfront(0.46) + 0.012; tg.cone(0.034, 0.075, o.ribbon, [0.04, 0.455, z], [0, 0, PI / 2 + 0.2]); tg.cone(0.034, 0.075, o.ribbon, [-0.04, 0.455, z], [0, 0, -PI / 2 - 0.2]); tg.sph(0.018, o.ribbon, [0, 0.455, z]); tg.add(triGeo([-0.016, 0.45, z], [0, 0.35, z - 0.002], [0.016, 0.45, z]), o.ribbon); }
  if (o.vest) {
    const vc = o.vest; const reflect = def.id === 'yasuo';
    const vp: any[] = [];
    for (let y = 0.0; y <= 0.4001; y += 0.04) { const band = reflect && ((y > 0.1 && y < 0.17) || (y > 0.27 && y < 0.34)); vp.push([rAt(y) * 1.05 + 0.006, y, band ? 0xd8dde4 : vc]); }
    vp.push([rAt(0.4) * 1.0, 0.405, vc]);
    tg.add(latheGeo(vp, 22, 1, sz), null);
    for (const s of [-1, 1]) tg.beam([s * 0.125, 0.4, 0], [s * 0.085, 0.495, 0], 0.05, vc, 0.14);
  }
  if (o.hbelt) { // レッド兄の不完全な変身ベルト（設定どおり、壊れかけ）
    tg.add(latheGeo([[rAt(-0.01) * 1.05 + 0.01, -0.02, 0x2a2a30], [rAt(0.05) * 1.05 + 0.01, 0.075, 0x2a2a30]], 22, 1, sz), null);
    const z = zfront(0.03) + 0.028;
    tg.add(new RoundedBoxLike(0.11, 0.09, 0.05), 0xe2c24a, [0, 0.03, z]);
    tg.cyl(0.026, 0.026, 0.02, 0x2a2a30, [0, 0.03, z + 0.03], [PI / 2, 0, 0], 14);
    tg.sph(0.016, 0xff3030, [0.0, 0.03, z + 0.042], [1, 1, 0.5], 8);
    tg.box(0.12, 0.012, 0.052, 0x2a2a30, [0.012, 0.045, z], [0, 0, -0.55]);
    tg.add(taperTube([V(-0.05, 0.0, z), V(-0.07, -0.05, z + 0.01), V(-0.06, -0.12, z + 0.015)], 0.008, 0.006, 0xc03030, 5, 6, false));
  }
  if (o.obi) {
    const ob: any[] = []; for (let y = 0.012; y <= 0.121; y += 0.036) ob.push([rAt(y) * 1.07 + 0.008, y, o.obi]);
    tg.add(latheGeo(ob, 22, 1, sz), null);
    tg.add(new RoundedBoxLike(0.12, 0.1, 0.03), o.obi, [0, 0.065, -zfront(0.06) - 0.025]);
    tg.add(new RoundedBoxLike(0.03, 0.12, 0.02), o.obi, [-0.03, -0.02, -zfront(0.06) - 0.03], [0, 0, 0.15]);
    tg.add(new RoundedBoxLike(0.03, 0.12, 0.02), o.obi, [0.03, -0.02, -zfront(0.06) - 0.03], [0, 0, -0.15]);
  }
  if (o.hood) { tg.sph(0.1, o.hood, [0, 0.5, -0.085], [1.15, 0.75, 0.7], 12); }
  if (o.waist) { /* 予約 */ }
  mk(tg, spine);

  // スカート
  const bt = o.bt;
  if (bt === 'skirt' || bt === 'long' || o.coat) {
    const len = o.coat ? 0.52 : (o.skirtLen ?? 0.3);
    const wr = rAt(0.03) * 1.0 + 0.006;
    const flare = bt === 'long' ? 0.28 : o.coat ? 0.24 : 0.14 + len * 0.55;
    const pts: any[] = []; const col = o.coat ?? botC;
    const N = 6;
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([lerp(wr + flare * bw, wr + 0.012, Math.pow(t, 1.2)) * (1 + (bt === 'skirt' ? 0.035 * Math.sin(t * 9) : 0)), 0.035 - len * (1 - t) - 0.0, col]); }
    const sg = new G(); sg.add(latheGeo(pts, 28, 1, 0.92), null);
    const sk = mk(sg, hips, true, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonMat.gradientMap, side: THREE.DoubleSide }));
    sk.userData.skirt = 1; rigSkirt = sk;
  }
  var rigSkirt: any;

  // ----- 頭 -----
  const R = 0.145 * hs;
  const head = new THREE.Group(); head.position.set(0, 0.52, 0.005); spine.add(head);
  const hc = new THREE.Group(); hc.position.set(0, 0.12 * hs, 0.005); head.add(hc);
  const hg = new G();
  hg.add(deformHead(new THREE.SphereGeometry(R, 30, 22), R), skin);
  for (const s of [-1, 1]) hg.sph(0.03, skin, [s * R * 0.93, -0.005, -0.005], [0.45, 1.0, 0.8], 8);
  mk(hg, hc);
  const ftex = faceTex(L, kid);
  const faceMat = new THREE.MeshBasicMaterial({ map: ftex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const fgeo = deformHead(new THREE.SphereGeometry(R * 1.008, 34, 24, PI / 2 - 0.95, 1.9, 0.3 * PI, 0.5 * PI), R);
  const face = new THREE.Mesh(fgeo, faceMat); face.renderOrder = 2; hc.add(face);
  const hairG = buildHair(L.hair, R, L.beard);
  mk(hairG, hc);

  // ----- 腕 -----
  const armX = (female ? 0.158 : 0.182) * bw * (kid ? 0.88 : 1);
  const upLen = 0.27 * (kid ? 0.88 : 1), foLen = 0.25 * (kid ? 0.88 : 1);
  const sleeve = o.sleeve, sc = o.sleeveC ?? topC;
  const upZ = sleeve === 'long' ? [[0, sc]] : sleeve === 'short' ? [[0, sc], [0.62, skin]] : [[0, sc], [0.14, skin]];
  const foZ: any[] = sleeve === 'long' ? [[0, sc]] : [[0, skin]];
  if (o.gloves) foZ.push([0.76, o.gloves]); else if (sleeve === 'long') foZ.push([0.9, skin]);
  const arms: any = {};
  for (const side of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(side * armX, 0.43, 0); spine.add(sh);
    const ug = limbG(upLen, 0.05 * bl * (kid ? 0.85 : 1), 0.042 * bl * (kid ? 0.85 : 1), upZ);
    if (o.armband && side === -1) ug.cyl(0.05 * bl + 0.006, 0.047 * bl + 0.006, 0.055, o.armband, [0, -0.1, 0], [0, 0, 0], 14);
    mk(ug, sh);
    const el = new THREE.Group(); el.position.y = -upLen; sh.add(el);
    mk(limbG(foLen, 0.042 * bl * (kid ? 0.85 : 1), 0.031 * bl * (kid ? 0.85 : 1), foZ), el);
    const hand = new THREE.Group(); hand.position.y = -foLen; el.add(hand);
    const hg2 = new G(); const hcol = o.gloves ?? skin; const d = -side;
    hg2.sph(1, hcol, [0, -0.045, 0], [0.02 * bl, 0.043, 0.04 * bl], 10);
    for (let k = 0; k < 4; k++) {
      const z = -0.027 + k * 0.018, ln = 0.032 - (k === 3 ? 0.006 : 0);
      hg2.cyl(0.0098 * bl, 0.0098 * bl, ln, hcol, [d * 0.026, -0.074, z], [0, 0, 0], 7);
      hg2.sph(0.0098 * bl, hcol, [d * 0.026, -0.074 + ln / 2, z], [1, 1, 1], 6); hg2.sph(0.0098 * bl, hcol, [d * 0.026, -0.074 - ln / 2, z], [1, 1, 1], 6);
    }
    hg2.beam([d * 0.01, -0.02, -0.032], [d * 0.03, -0.055, -0.026], 0.019 * bl, hcol, 0.019 * bl);
    hg2.sph(0.0105 * bl, hcol, [d * 0.03, -0.057, -0.026], [1, 1, 1], 6);
    mk(hg2, hand, false);
    arms[side] = { sh, el, hand };
    sh.rotation.z = side * 0.08;
  }
  const rightArm = arms[-1], leftArm = arms[1];
  const grip = new THREE.Group(); grip.position.set(0.012, -0.058, 0.0); rightArm.hand.add(grip);
  const weapon = buildWeapon(def.weapon); grip.add(weapon);
  const sc2 = def.weapon === 'pencase' ? 1.2 : 1;
  weapon.scale.setScalar(sc2);
  grip.rotation.x = PI / 2 + (AIM[def.weapon] ?? 0) * (PI / 2);
  grip.rotation.y = 0;

  // ----- 脚 -----
  const legs: any = {};
  const thLen = 0.42, shLen = 0.38;
  const lt = o.bt === 'pants' || o.bt === 'long' ? [[0, botC]] : o.bt === 'shorts' ? [[0, botC], [0.5, skin]] : [[0, skin]];
  const longBoot = o.st === 'boot';
  const shZ: any[] = o.bt === 'pants' || o.bt === 'long' ? [[0, botC]] : [[0, skin]];
  if (o.socks && o.bt !== 'pants') shZ.push([0.05, o.socks]);
  if (longBoot) shZ.push([o.bt === 'pants' ? 0.58 : 0.5, o.shoes]);
  else if (o.st === 'sandal') shZ.push([0.9, skin]);
  for (const side of [1, -1]) {
    const hp = new THREE.Group(); hp.position.set(side * 0.088 * bw, -0.03, 0); hips.add(hp);
    mk(limbG(thLen, 0.088 * bl * (kid ? 0.85 : 1), 0.058 * bl * (kid ? 0.85 : 1), lt), hp);
    const kn = new THREE.Group(); kn.position.y = -thLen; hp.add(kn);
    mk(limbG(shLen, 0.058 * bl * (kid ? 0.85 : 1), 0.036 * bl * (kid ? 0.85 : 1), shZ, 0.4), kn);
    const an = new THREE.Group(); an.position.y = -shLen; kn.add(an);
    const fg = new G(); const shoe = o.shoes, sole = o.st === 'sneaker' ? 0xf4f4f4 : o.st === 'sandal' ? shoe : 0x2a2018;
    if (o.st === 'sandal') { fg.sph(0.05, skin, [0, -0.02, 0.04], [0.95, 0.5, 1.9], 10); fg.sph(0.05, shoe, [0, -0.052, 0.04], [1.0, 0.25, 2.0], 10); fg.box(0.07, 0.012, 0.012, shoe, [0, -0.015, 0.03]); }
    else { fg.sph(0.05, shoe, [0, -0.012, 0.04], [0.96 * bl, 0.8, 1.95], 12); fg.sph(0.05, sole, [0, -0.054, 0.045], [1.0 * bl, 0.3, 2.05], 12); }
    mk(fg, an, true);
    legs[side] = { hp, kn, an };
    hp.rotation.z = side * 0.02;
  }

  // 武器による一部の装身具（背中側・ウエスト側の追加）
  root.scale.setScalar(def.cm / 170);

  const outlineVisible = (v: boolean) => root.traverse((c) => { if (c.userData.outline) c.visible = v; });
  void outlineVisible;

  const model: CharModel = {
    root, time: Math.random() * 10, phase: 0, faceMat, weapon, grip, meshes, height: def.cm / 100, weaponKey: def.weapon,
    rig: { hips, spine, head, arms, legs, rightArm, leftArm, rigSkirt: typeof rigSkirt !== 'undefined' ? rigSkirt : null, lastRot: {} },
    setTint(v: number) { faceMat.color.setScalar(v); },
    setAlpha(a: number) {
      root.traverse((c: any) => { if (c.isMesh && c.material && !c.userData.outline) { /* 共有マテリアルなので表示切替のみ */ } });
      root.visible = a > 0.02;
    },
    animate(dt: number, a: any) { animateModel(model, def, dt, a); },
  };
  return model;
}

// 角丸ボックスの簡易版
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
function RoundedBoxLike(w: number, h: number, d: number) { return new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.25); }

// ---------------- アニメーション ----------------
const ease = (t: number) => t * t * (3 - 2 * t);
function sm(o: any, key: string, target: number, k: number) { o[key] += (target - o[key]) * k; }

export function animateModel(m: CharModel, def: any, dt: number, a: any) {
  const r = m.rig, t = (m.time += dt);
  const run = a.run || 0;
  if (run > 0.02) m.phase += dt * (5 + 8 * run);
  const ph = m.phase;
  const k = 1 - Math.exp(-dt * 16);
  const hunch = def.look.hunch ? 1 : 0;
  const seed = def.cm * 0.37;
  // 目標姿勢
  let rsx = -0.45, rsz = -0.32, rex = -1.0, lsx = 0.08, lsz = 0.16, lex = -0.35;
  let hr = -0.1 * (1 - run), hl = 0.09 * (1 - run), kr = 0.02, kl = 0.12 * (1 - run);
  let spX = 0.03 + hunch * 0.2 + 0.12 * run, spY = 0.08 * (1 - run), spZ = 0;
  let hdX = -hunch * 0.15, hdY = Math.sin(t * 0.6 + seed) * 0.12 * (1 - run), hdZ = Math.sin(t * 0.8 + seed) * 0.05 + 0.04 * (seed % 2 > 1 ? 1 : -1);
  let hipsY = 0.9 - 0.012 * (1 - run) * (0.5 + 0.5 * Math.sin(t * 2.1)) , hipsRotY = 0.1 * (1 - run), tilt = 0;
  let rootRX = 0, rootY = 0;
  const idleBreath = Math.sin(t * 2.1 + seed) * 0.018;
  spX += idleBreath;
  if (run > 0.02) {
    const s = Math.sin(ph), c = Math.cos(ph);
    hr += s * 0.95 * run; hl += -s * 0.95 * run;
    kr += Math.max(0, -c) * 1.25 * run; kl += Math.max(0, c) * 1.25 * run;
    lsx += s * 0.85 * run; lex += -0.5 * run - 0.2 * Math.max(0, -s) * run;
    rsx += -s * 0.3 * run; rex += -0.1 * run;
    spY += -s * 0.16 * run; hipsY += Math.abs(s) * 0.035 * run - 0.01; hipsRotY += s * 0.08 * run;
    hdY += s * 0.05 * run;
  }
  // 攻撃アニメ
  const style = a.style || def.anim, p = a.atk;
  let wTilt = AIM[def.weapon] ?? 0;
  if (p >= 0 && !a.cast) {
    const cmb = (a.combo || 0) % 2;
    if (style === 'swing') {
      if (p < 0.32) { const q = ease(p / 0.32); rsx = lerp(rsx, -2.7, q); rex = lerp(rex, -0.7, q); rsz = lerp(rsz, -0.35 - cmb * 0.2, q); spX = lerp(spX, -0.1, q); spY = lerp(spY, 0.5 * (cmb ? -1 : 1), q); }
      else if (p < 0.62) { const q = ease((p - 0.32) / 0.3); rsx = lerp(-2.7, -0.35, q); rex = lerp(-0.7, -0.25, q); rsz = lerp(-0.35 - cmb * 0.2, 0.1 + cmb * 0.15, q); spX = lerp(-0.1, 0.4, q); spY = lerp(0.5 * (cmb ? -1 : 1), -0.6 * (cmb ? -1 : 1), q); }
      else { const q = ease((p - 0.62) / 0.38); rsx = lerp(-0.35, rsx, q); rex = lerp(-0.25, rex, q); spX = lerp(0.4, spX, q); spY = lerp(-0.6 * (cmb ? -1 : 1), spY, q); rsz = lerp(0.1, rsz, q); }
    } else if (style === 'punch') {
      const q = p < 0.35 ? ease(p / 0.35) : 1 - ease((p - 0.35) / 0.65);
      if (cmb && def.weapon !== 'pompom' && def.weapon !== 'reflector') { lsx = lerp(lsx, -1.5, q); lex = lerp(lex, -0.1, q); lsz = lerp(lsz, 0.0, q); spY = lerp(spY, -0.5, q); }
      else { rsx = lerp(rsx, -1.55, q); rex = lerp(rex, -0.12, q); rsz = lerp(rsz, -0.05, q); spY = lerp(spY, 0.5, q); }
      spX = lerp(spX, 0.25, q);
      if (def.weapon === 'pompom') { rsx = lerp(rsx, -1.7, q); lsx = lerp(lsx, -1.2, q * (cmb ? 1 : 0.3)); }
    } else if (style === 'thrust') {
      const q = p < 0.3 ? ease(p / 0.3) : 1 - ease((p - 0.3) / 0.7);
      rsx = lerp(rsx, -1.5, q); rex = lerp(rex, -0.1, q); spX = lerp(spX, 0.3, q); wTilt = lerp(wTilt, 1, q); hr += 0.1 * q;
    } else if (style === 'throw') {
      const q = p < 0.3 ? ease(p / 0.3) : 1 - ease((p - 0.3) / 0.7);
      rsx = lerp(rsx, -1.45, q); rex = lerp(rex, -0.2, q); spX = lerp(spX, 0.15, q); lsx = lerp(lsx, -0.9, q); lex = lerp(lex, -0.6, q);
      if (def.weapon === 'pen' || def.weapon === 'binocs' || def.weapon === 'led') wTilt = lerp(wTilt, 1, q * 0.6);
    } else if (style === 'wave') {
      const q = Math.sin(p * PI);
      rsx = lerp(rsx, -1.3, q); rex = lerp(rex, -0.5, q); rsz = lerp(rsz, -0.5 + Math.sin(p * PI * 2.2) * 0.9, q); spY = lerp(spY, Math.sin(p * PI * 2.2) * 0.35, q);
    } else if (style === 'pose') {
      const q = Math.sin(p * PI);
      rsx = lerp(rsx, -1.9, q); rex = lerp(rex, -0.15, q); lsx = lerp(lsx, -0.8, q); lsz = lerp(lsz, 0.8, q); lex = lerp(lex, -0.2, q); spY = lerp(spY, 0.3, q); hdZ = 0.2 * q;
    }
  }
  // スキル詠唱ポーズ
  if (a.cast >= 0 && a.cast !== undefined && a.cast !== null) {
    const q = Math.sin(clamp(a.cast, 0, 1) * PI);
    rsx = lerp(rsx, -2.6, q); lsx = lerp(lsx, -2.4, q); rex = lerp(rex, -0.4, q); lex = lerp(lex, -0.4, q); rsz = lerp(rsz, -0.35, q); lsz = lerp(lsz, 0.35, q); spX = lerp(spX, -0.15, q);
  }
  if (a.spin) { spY += a.spin; rsx = -1.4; lsx = -1.4; rsz = -1.1; lsz = 1.1; rex = -0.2; lex = -0.2; spX = 0.25; }
  if (a.pose === 'guard') { rsx = -1.1; lsx = -1.15; rex = -1.9; lex = -1.9; rsz = 0.4; lsz = -0.4; spX = 0.1; }
  if (a.pose === 'reflect') { rsx = -1.45; rex = -0.35; rsz = -0.2; lsx = -0.5; lex = -1.2; spX = 0.12; }
  if (a.pose === 'hero') { rsx = -2.3; lsx = -0.3; rex = -0.3; lex = -1.5; rsz = -0.9; lsz = 0.7; spY = 0.3; spX = -0.1; hdZ = 0.15; }
  if (a.pose === 'dash') { spX = 0.55; rsx = -0.4; lsx = 0.5; hr = 0.9; hl = -0.6; kr = 0.2; kl = 1.2; }
  if (a.stun) { hdZ = Math.sin(t * 9) * 0.25; hdX = 0.3; spX = 0.3; rsx = 0.1; lsx = 0.1; rex = -0.3; lex = -0.3; rsz = -0.2; lsz = 0.2; hdY = Math.sin(t * 5) * 0.6; }
  if (a.hurt > 0) { spX = lerp(spX, -0.35, a.hurt); hdX = lerp(hdX, -0.3, a.hurt); }
  if (a.down > 0) {
    const d = a.down;
    rootRX = -1.5 * d; rootY = 0.12 * d;
    hr = lerp(hr, 0.35, d); hl = lerp(hl, -0.25, d); kr = lerp(kr, 0.25, d); kl = lerp(kl, 0.4, d);
    rsx = lerp(rsx, 0.6, d); lsx = lerp(lsx, 0.5, d); rsz = lerp(rsz, -0.7, d); lsz = lerp(lsz, 0.8, d); rex = lerp(rex, -0.3, d); lex = lerp(lex, -0.3, d);
    spX = lerp(spX, 0, d); hdX = lerp(hdX, 0, d);
  }
  const R = r.rightArm, Lf = r.leftArm, lg = r.legs;
  const set = (obj: any, ax: string, v: number) => { obj.rotation[ax] += (v - obj.rotation[ax]) * k; };
  const fast = p >= 0 ? 1 - Math.exp(-dt * 40) : k;
  const setF = (obj: any, ax: string, v: number) => { obj.rotation[ax] += (v - obj.rotation[ax]) * fast; };
  setF(R.sh, 'x', rsx); setF(R.sh, 'z', rsz); setF(R.el, 'x', rex);
  set(Lf.sh, 'x', lsx); set(Lf.sh, 'z', lsz); set(Lf.el, 'x', lex);
  set(lg[-1].hp, 'x', hr); set(lg[1].hp, 'x', hl); set(lg[-1].kn, 'x', kr); set(lg[1].kn, 'x', kl);
  set(lg[-1].an, 'x', -hr * 0.3 * 0 + 0.0); set(lg[1].an, 'x', 0);
  set(r.spine, 'x', spX); setF(r.spine, 'y', spY); set(r.spine, 'z', spZ + tilt);
  set(r.head, 'x', hdX); set(r.head, 'y', hdY); set(r.head, 'z', hdZ);
  r.hips.position.y += (hipsY - r.hips.position.y) * k; set(r.hips, 'y', hipsRotY);
  m.root.rotation.x += (rootRX - m.root.rotation.x) * (1 - Math.exp(-dt * 12));
  m.root.position.y += (rootY - m.root.position.y) * k;
  if (def.weapon === 'reflector') { const ty = a.pose === 'reflect' ? 0 : 1.45; m.weapon.rotation.y += (ty - m.weapon.rotation.y) * k; }
  const wt = PI / 2 + wTilt * (PI / 2);
  m.grip.rotation.x += (wt - m.grip.rotation.x) * fast;
  if (r.rigSkirt) { r.rigSkirt.scale.x = 1 + Math.abs(hr) * 0.08; r.rigSkirt.rotation.x = (hr + hl) * -0.05; }
}
