// @ts-nocheck
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { G, latheGeo, taperTube, toonMat, outlineMat } from './gfx';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const RB = (w: number, h: number, d: number, r = 0.01) => new RoundedBoxGeometry(w, h, d, 3, r);

const matToon = toonMat.clone(); matToon.side = THREE.DoubleSide;
const matMetal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
const matGlass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

class WB {
  m = new G(); t = new G(); g = new G(); e = new G();
  group = new THREE.Group();
  tube(g: G, pts: number[][], r: number, color: any, seg = 6) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])));
    g.add(new THREE.TubeGeometry(curve, 24, r, seg, false), color);
  }
  done() {
    const mk = (g: G, mat: any, outline = false, cast = true) => {
      const m = g.mesh(mat, cast, false);
      if (m) { if (outline) m.add(new THREE.Mesh(m.geometry, outlineMat)); this.group.add(m); }
    };
    mk(this.m, matToon, false); mk(this.t, matMetal); mk(this.g, matGlass, false, false); mk(this.e, matGlow, false, false);
    return this.group;
  }
}

export function buildWeapon(key: string): THREE.Group {
  const w = new WB(); const { m, t, g, e } = w;
  switch (key) {
    case 'book': case 'directory': {
      const dir = key === 'directory';
      const cc = dir ? 0xd9a21b : 0x7a2f3a, th = dir ? 0.06 : 0.035, H = dir ? 0.27 : 0.23, W = dir ? 0.19 : 0.15;
      m.add(RB(W, H, th, 0.006), cc, [W / 2 - 0.01, 0.08, 0]);
      m.box(W - 0.02, H - 0.02, th - 0.012, dir ? 0xf0dca0 : 0xf4efe0, [W / 2 + 0.005, 0.08, 0]);
      m.box(0.014, H + 0.004, th + 0.004, cc, [-0.005, 0.08, 0]);
      m.box(W * 0.6, 0.05, th + 0.002, dir ? 0x2a2a2a : 0xe8d9a8, [W / 2 - 0.01, 0.15, 0]);
      if (!dir) w.tube(m, [[0.02, -0.03, th / 2], [0.025, -0.08, th / 2 + 0.01], [0.03, -0.11, th / 2 + 0.006]], 0.003, 0xd08090);
      else { m.box(0.05, 0.012, th + 0.004, 0xb03030, [W - 0.04, 0.2, 0]); m.box(0.05, 0.03, th + 0.004, 0xc89010, [W - 0.05, -0.04, 0], [0, 0, 0.3]); }
      break;
    }
    case 'hanger': {
      const A = [0, 0.12, 0], B = [-0.22, -0.04, 0], C = [0.22, -0.04, 0];
      t.beam(A, B, 0.012, 0xcfd6dc, 0.012); t.beam(B, C, 0.012, 0xcfd6dc, 0.012); t.beam(C, A, 0.012, 0xcfd6dc, 0.012);
      t.sph(0.012, 0xcfd6dc, B); t.sph(0.012, 0xcfd6dc, C);
      w.tube(t, [[0, 0.12, 0], [0, 0.17, 0], [0.03, 0.215, 0], [0.01, 0.255, 0], [-0.025, 0.235, 0], [-0.02, 0.2, 0]], 0.006, 0xcfd6dc);
      m.cyl(0.016, 0.016, 0.1, 0x7a4a30, [0, -0.04, 0]);
      break;
    }
    case 'toaster': {
      t.add(RB(0.27, 0.17, 0.16, 0.04), 0xd6dce2, [0, 0.11, 0]);
      m.box(0.27, 0.03, 0.17, 0x2a2a30, [0, 0.025, 0]);
      for (const x of [-0.06, 0.06]) { m.box(0.1, 0.012, 0.012, 0x15151a, [x, 0.197, 0]); m.add(RB(0.085, 0.07, 0.01, 0.004), 0xe3a65a, [x, 0.215, 0]); }
      m.box(0.02, 0.04, 0.02, 0x15151a, [0.14, 0.12, 0.04]); m.cyl(0.018, 0.018, 0.02, 0xc02020, [0.13, 0.06, 0.085], [PI / 2, 0, 0]);
      m.cyl(0.04, 0.04, 0.12, 0x2a2a30, [0, 0.0, 0], [0, 0, 0], 8);
      break;
    }
    case 'cattoy': {
      m.cyl(0.011, 0.014, 0.5, 0xc9a06a, [0, 0.15, 0]);
      w.tube(m, [[0, 0.4, 0], [0.02, 0.5, 0.1], [0.0, 0.52, 0.22], [-0.04, 0.45, 0.3]], 0.0035, 0xf3f3f3, 4);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; m.cone(0.014, 0.1, i % 2 ? 0xff7aa8 : 0xffd0e0, [-0.04 + Math.cos(a) * 0.03, 0.45, 0.3 + Math.sin(a) * 0.03], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2]); }
      m.sph(0.022, 0xff7aa8, [-0.04, 0.45, 0.3]);
      break;
    }
    case 'chair': {
      const c = 0xc9ced6;
      for (const x of [-0.16, 0.16]) { t.cyl(0.011, 0.011, 0.5, c, [x, 0.0, 0.0]); t.cyl(0.011, 0.011, 0.4, c, [x, -0.2, 0.36], [0.07, 0, 0]); t.cyl(0.01, 0.01, 0.4, c, [x, -0.01, 0.18], [PI / 2, 0, 0]); }
      m.add(RB(0.4, 0.022, 0.38, 0.008), 0x3a3f4a, [0, -0.02, 0.19]);
      m.add(RB(0.38, 0.17, 0.02, 0.008), 0x3a3f4a, [0, 0.17, 0.0]);
      t.cyl(0.01, 0.01, 0.4, c, [0, -0.38, 0.35], [0, 0, PI / 2]);
      break;
    }
    case 'pencase': {
      m.add(RB(0.25, 0.06, 0.09, 0.025), 0x2a6fd0, [0, 0.0, 0]);
      m.box(0.24, 0.008, 0.012, 0xe8e8f0, [0, 0.032, 0]);
      m.sph(0.01, 0xe8e8f0, [0.115, 0.034, 0]);
      m.cyl(0.04, 0.04, 0.06, 0x2a6fd0, [0, 0, 0], [0, 0, PI / 2], 10, [1, 1, 1]);
      for (let i = 0; i < 3; i++) { const z = -0.02 + i * 0.02; m.cyl(0.0065, 0.0065, 0.14, [0xe85a5a, 0xf2d23a, 0x4ac06a][i], [0.2, 0.01, z], [0, 0, PI / 2], 6); m.cone(0.0065, 0.02, 0xe8c9a0, [0.28, 0.01, z], [0, 0, -PI / 2], 6); }
      m.box(0.06, 0.01, 0.08, 0xffd23d, [-0.05, 0.034, 0]);
      break;
    }
    case 'megaphone': case 'mic': {
      const mic = key === 'mic';
      const body = mic ? 0x1d1d22 : 0xff3b5c;
      m.add(new THREE.CylinderGeometry(mic ? 0.1 : 0.115, 0.036, 0.3, mic ? 4 : 20, 1, true), body, [0, 0.06, 0.16], [PI / 2, mic ? PI / 4 : 0, 0], [mic ? 1.1 : 1, 1, mic ? 0.8 : 1]);
      m.add(new THREE.TorusGeometry(0.113, 0.008, 6, mic ? 4 : 20), mic ? 0xffd23d : 0xffffff, [0, 0.06, 0.31], mic ? [0, 0, PI / 4] : [0, 0, 0], mic ? [1.0, 0.8, 1] : [1, 1, 1]);
      m.cyl(0.04, 0.04, 0.09, 0x2a2a30, [0, 0.06, 0.01], [PI / 2, 0, 0]);
      m.add(RB(0.036, 0.12, 0.04, 0.012), mic ? 0x2a2a30 : 0xffffff, [0, -0.02, 0.0]);
      m.box(0.016, 0.03, 0.012, 0x15151a, [0, 0.02, 0.025], [0.3, 0, 0]);
      if (mic) { // 空っぽの電池ボックスと外れた電池
        m.box(0.05, 0.03, 0.03, 0x55555a, [0.0, 0.14, -0.03]);
        m.cyl(0.011, 0.011, 0.05, 0xb8b8c0, [0.08, -0.08, 0.02], [0, 0, 0.6], 8);
        w.tube(m, [[0.03, 0.14, -0.03], [0.08, 0.05, -0.02], [0.08, -0.05, 0.02]], 0.0025, 0xc02020, 4);
      }
      break;
    }
    case 'pompom': {
      m.cyl(0.017, 0.015, 0.14, 0xf2f2f6, [0, 0.0, 0]);
      m.cyl(0.02, 0.02, 0.03, 0xff3b5c, [0, 0.06, 0]);
      const rr = Math.random;
      let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      void rr;
      for (let i = 0; i < 44; i++) {
        const th = Math.acos(1 - rnd() * 1.6), ph = rnd() * PI * 2; const L = 0.17 + rnd() * 0.05;
        const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
        t.beam([0, 0.07, 0], [dx * L, 0.07 + dy * L, dz * L], 0.012, i % 2 ? 0xffffff : 0xff3b5c, 0.0025);
      }
      break;
    }
    case 'ladle': {
      m.cyl(0.017, 0.02, 0.8, 0x9a6a3a, [0, 0.3, 0]);
      m.cyl(0.021, 0.021, 0.04, 0x6b4a2a, [0, -0.08, 0]);
      m.add(new THREE.SphereGeometry(0.13, 18, 10, 0, PI * 2, 0, PI * 0.52), 0xb98550, [0, 0.74, 0.07], [-PI / 2 - 0.35, 0, 0]);
      m.add(new THREE.CylinderGeometry(0.133, 0.133, 0.014, 18, 1, true), 0x7a5028, [0, 0.74, 0.07], [PI / 2 - 0.35, 0, 0]);
      m.cyl(0.014, 0.014, 0.12, 0x9a6a3a, [0, 0.69, 0.02], [0.8, 0, 0]);
      e.sph(0.1, 0xbfe6ff, [0, 0.76, 0.09], [1, 0.25, 1], 10);
      break;
    }
    case 'spray': {
      g.add(latheGeo([[0, 0], [0.045, 0.002], [0.05, 0.03], [0.05, 0.12], [0.04, 0.16], [0.022, 0.185], [0.02, 0.2], [0, 0.2]], 14), 0xa8e8e0);
      m.add(latheGeo([[0, 0.004], [0.044, 0.006], [0.046, 0.06], [0.044, 0.09], [0, 0.09]], 14), 0x7ad0f0);
      m.add(latheGeo([[0.02, 0.2], [0.024, 0.2], [0.024, 0.225], [0.02, 0.225]], 10), 0xf2f2f6);
      m.add(RB(0.03, 0.04, 0.1, 0.01), 0xf0f0f4, [0, 0.235, 0.03]);
      m.cyl(0.008, 0.01, 0.05, 0xf0f0f4, [0, 0.235, 0.1], [PI / 2, 0, 0]);
      m.box(0.014, 0.06, 0.012, 0xf0f0f4, [0, 0.19, 0.06], [0.35, 0, 0]);
      break;
    }
    case 'bat': {
      const pts: any[] = [[0, -0.14], [0.024, -0.14], [0.016, -0.12, 0x222226], [0.0145, 0.0, 0x222226], [0.0145, 0.2, 0x222226], [0.015, 0.22, 0xb8c4d0], [0.02, 0.35, 0xb8c4d0], [0.032, 0.55, 0xb8c4d0], [0.0385, 0.68, 0xb8c4d0], [0.039, 0.78, 0xb8c4d0], [0.032, 0.83, 0xb8c4d0], [0, 0.85, 0xb8c4d0]];
      t.add(latheGeo(pts, 14, 1, 1, 0xb8c4d0), null);
      t.cyl(0.0392, 0.0392, 0.04, 0xd02a2a, [0, 0.62, 0], [0, 0, 0], 14);
      break;
    }
    case 'tape': case 'tapeG': {
      const gr = key === 'tapeG', col = gr ? 0x2ab85a : 0xb8a888, wd = gr ? 0.075 : 0.055;
      m.add(new THREE.CylinderGeometry(0.085, 0.085, wd, 24, 1, true), col, [0, 0.1, 0], [0, 0, PI / 2]);
      m.add(new THREE.CylinderGeometry(0.052, 0.052, wd, 24, 1, true), 0x3a3a3e, [0, 0.1, 0], [0, 0, PI / 2]);
      for (const sx of [-1, 1]) m.add(new THREE.RingGeometry(0.052, 0.085, 24), 0x3a3a3e, [sx * wd / 2, 0.1, 0], [0, sx * PI / 2, 0]);
      m.add(new THREE.RingGeometry(0.052, 0.085, 24), col, [0, 0.1, 0], [0, PI / 2, 0]);
      m.cyl(0.02, 0.02, 0.08, 0x2a2a30, [0, 0.0, 0], [0, 0, 0], 8);
      w.tube(m, [[0.0, 0.17, 0.05], [0.03, 0.14, 0.14], [0.02, 0.07, 0.22]], 0.0035, col, 3);
      m.box(wd, 0.002, 0.12, col, [0, 0.07, 0.25], [0.4, 0, 0]);
      break;
    }
    case 'zip': {
      const R = 0.17;
      m.add(new THREE.TorusGeometry(R, 0.006, 5, 36), 0xf2f2f2, [0, 0.2, 0], [0, PI / 2, 0], [1, 1, 1.6]);
      m.add(RB(0.014, 0.05, 0.036, 0.004), 0xf2f2f2, [0, 0.2 - R, 0]);
      m.box(0.012, 0.0045, 0.3, 0xf2f2f2, [0, 0.2 - R - 0.02, 0.05]);
      m.box(0.013, 0.13, 0.004, 0xf2f2f2, [0, 0.0, 0]);
      for (let i = 0; i < 9; i++) m.box(0.015, 0.002, 0.006, 0xd0d0d0, [0, 0.2 - R - 0.02, -0.07 + i * 0.03]);
      break;
    }
    case 'binocs': {
      for (const x of [-0.045, 0.045]) {
        t.add(latheGeo([[0, 0], [0.03, 0], [0.032, 0.05], [0.035, 0.1], [0.044, 0.12], [0.046, 0.17], [0, 0.17]], 14), 0x2a2e38, [x, 0.0, 0.0], [PI / 2, 0, 0]);
        g.cyl(0.04, 0.04, 0.004, 0x6aa8ff, [x, 0, 0.169], [PI / 2, 0, 0], 12);
        m.cyl(0.026, 0.026, 0.05, 0x15151a, [x, 0, -0.04], [PI / 2, 0, 0], 10);
      }
      m.box(0.06, 0.03, 0.05, 0x2a2e38, [0, 0, 0.05]); m.cyl(0.012, 0.012, 0.09, 0x4a6aa8, [0, 0.0, 0.07], [0, 0, PI / 2], 8);
      m.cyl(0.012, 0.012, 0.09, 0x2a2e38, [0, -0.05, 0.0], [0, 0, 0], 8);
      break;
    }
    case 'banana': {
      w.tube(m, [[0, -0.04, 0], [0, 0.04, 0.01], [0.01, 0.11, 0.0]], 0.014, 0xe0c030, 6);
      m.sph(0.014, 0x5a4020, [0, -0.045, 0]);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * PI * 2 + 0.4; const dx = Math.cos(a), dz = Math.sin(a);
        const pts = [V(0.01, 0.11, 0), V(dx * 0.05, 0.16, dz * 0.05), V(dx * 0.11, 0.17, dz * 0.11), V(dx * 0.15, 0.1, dz * 0.15)];
        m.add(taperTube(pts, 0.03, 0.004, 0xf2d640, 8, 10), null, [0, 0, 0], [0, 0, 0], [1, 0.45, 1]);
        m.sph(0.012, 0x5a4020, [dx * 0.15, 0.1, dz * 0.15]);
      }
      break;
    }
    case 'pen': {
      t.add(latheGeo([[0, -0.2], [0.018, -0.2], [0.022, -0.17], [0.024, 0.1], [0.022, 0.2], [0.014, 0.28], [0.01, 0.3], [0, 0.3]], 14), 0x1a2a5a);
      t.add(latheGeo([[0.0245, 0.0], [0.0245, 0.015], [0.0235, 0.015]], 14), 0xe8c050);
      t.add(latheGeo([[0.0225, 0.18], [0.0225, 0.2], [0.0145, 0.28], [0.0145, 0.265]], 14), 0xe8c050);
      t.cone(0.0105, 0.12, 0xf0cc60, [0, 0.355, 0], [0, 0, 0], 8, [1, 1, 0.45]);
      t.box(0.0025, 0.07, 0.0025, 0x1a1a1a, [0, 0.355, 0.006]);
      t.box(0.006, 0.18, 0.004, 0xe8c050, [0, 0.07, 0.027]);
      t.sph(0.007, 0xe8c050, [0, -0.2, 0]);
      break;
    }
    case 'wok': {
      m.cyl(0.015, 0.018, 0.4, 0x2a2018, [0, 0.12, 0]);
      t.add(new THREE.SphereGeometry(0.24, 24, 10, 0, PI * 2, 0, PI * 0.36), 0x3a3a42, [0, 0.52, 0.02], [-PI / 2, 0, 0], [1, 1, 0.9]);
      t.add(new THREE.TorusGeometry(0.216, 0.013, 6, 28), 0x55555e, [0, 0.52, -0.078], [0, 0, 0]);
      t.add(new THREE.TorusGeometry(0.03, 0.008, 6, 10), 0x55555e, [0.235, 0.52, -0.1], [0, PI / 2, 0]);
      break;
    }
    case 'bento': {
      const cs = [0xc02a2a, 0xe88a2a, 0xf0c030];
      w.tube(t, [[-0.1, -0.02, 0], [-0.08, 0.04, 0], [0, 0.07, 0], [0.08, 0.04, 0], [0.1, -0.02, 0]], 0.006, 0xb8bcc4);
      for (let i = 0; i < 3; i++) {
        m.add(RB(0.22, 0.05, 0.15, 0.015), cs[i], [0, -0.07 - i * 0.056, 0]);
        m.box(0.2, 0.006, 0.13, 0xfff6e0, [0, -0.045 - i * 0.056, 0]);
      }
      t.cyl(0.005, 0.005, 0.18, 0xb8bcc4, [-0.112, -0.15, 0]); t.cyl(0.005, 0.005, 0.18, 0xb8bcc4, [0.112, -0.15, 0]);
      break;
    }
    case 'elise': {
      m.add(RB(0.13, 0.22, 0.08, 0.008), 0xff7aa8, [0, 0.07, 0]);
      m.box(0.132, 0.06, 0.082, 0xfff2f8, [0, 0.1, 0]);
      m.box(0.09, 0.02, 0.084, 0x8a2a5a, [0, 0.02, 0]);
      m.cyl(0.03, 0.03, 0.02, 0xf2d23a, [0, 0.11, 0.043], [PI / 2, 0, 0], 12);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * PI * 2, rr = i < 7 ? 0.0 : 0.028, aa = i < 7 ? 0 : (i - 7) / 7 * PI * 2;
        const x = i === 0 ? 0 : Math.cos(aa) * rr, y = i === 0 ? 0.07 : 0.07 + Math.sin(aa) * rr;
        void a;
        m.cyl(0.0085, 0.0085, 0.2, 0xf0d090, [x, y, 0.15], [PI / 2, 0, 0], 6);
        m.cyl(0.0087, 0.0087, 0.03, 0x6a3a1a, [x, y, 0.245], [PI / 2, 0, 0], 6);
      }
      break;
    }
    case 'umbrella': {
      m.cyl(0.008, 0.008, 0.85, 0x15151a, [0, 0.3, 0]);
      w.tube(m, [[0, -0.12, 0], [0, -0.14, 0.03], [0.0, -0.1, 0.06], [0, -0.06, 0.04]], 0.013, 0x15151a);
      m.add(taperTube([V(0, 0.2, 0), V(0, 0.45, 0), V(0, 0.7, 0)], 0.045, 0.004, 0x1a1a22, 10, 8), null, [0, 0, 0], [0, 0, 0], [1, 1, 1]);
      m.cyl(0.006, 0.006, 0.07, 0xb8bcc4, [0, 0.77, 0], [0, 0, 0], 6);
      m.cyl(0.03, 0.036, 0.02, 0x15151a, [0, 0.22, 0], [0, 0, 0], 8);
      break;
    }
    case 'cone': {
      m.add(latheGeo([[0.03, 0.0, 0xff6a1a], [0.034, 0.1, 0xff6a1a], [0.048, 0.26, 0xff6a1a], [0.0495, 0.27, 0xf4f4f4], [0.07, 0.36, 0xf4f4f4], [0.0705, 0.37, 0xff6a1a], [0.095, 0.5, 0xff6a1a], [0.11, 0.6, 0xff6a1a], [0.12, 0.66, 0xff6a1a], [0, 0.66, 0xff6a1a]], 20), null);
      m.add(RB(0.3, 0.03, 0.3, 0.01), 0xff6a1a, [0, 0.675, 0]);
      m.cyl(0.019, 0.019, 0.07, 0x2a2a2a, [0, 0.0, 0]);
      break;
    }
    case 'tongs': {
      m.add(RB(0.03, 0.12, 0.05, 0.012), 0x2a2a30, [0, 0.0, 0]);
      m.box(0.012, 0.04, 0.012, 0xe02a2a, [0, 0.01, 0.04], [0.4, 0, 0]);
      t.beam([0, 0.06, 0], [0, 0.6, 0], 0.014, 0xc8ccd4, 0.02);
      t.beam([-0.012, 0.58, 0], [-0.07, 0.72, 0.0], 0.012, 0xc8ccd4, 0.018); t.beam([0.012, 0.58, 0], [0.07, 0.72, 0.0], 0.012, 0xc8ccd4, 0.018);
      m.box(0.03, 0.07, 0.03, 0xe02a2a, [-0.08, 0.74, 0], [0, 0, 0.35]); m.box(0.03, 0.07, 0.03, 0xe02a2a, [0.08, 0.74, 0], [0, 0, -0.35]);
      break;
    }
    case 'ringlight': {
      m.cyl(0.012, 0.014, 0.28, 0x2a2a30, [0, 0.08, 0]);
      m.add(new THREE.TorusGeometry(0.115, 0.026, 8, 28), 0xf4f4f8, [0, 0.31, 0]);
      e.add(new THREE.TorusGeometry(0.115, 0.017, 8, 28), 0xfff4fa, [0, 0.31, 0.014]);
      m.box(0.04, 0.03, 0.035, 0x2a2a30, [0, 0.2, 0]);
      m.add(RB(0.07, 0.12, 0.012, 0.005), 0x15151a, [0, 0.31, -0.02]);
      break;
    }
    case 'rope': {
      for (const x of [-0.03, 0.03]) { m.cyl(0.015, 0.015, 0.14, 0xe02a2a, [x, 0, 0]); m.cyl(0.017, 0.017, 0.07, 0x15151a, [x, -0.02, 0]); m.cyl(0.01, 0.01, 0.03, 0xf2f2f2, [x, 0.08, 0]); }
      w.tube(m, [[-0.03, 0.095, 0], [-0.1, 0.25, 0.1], [-0.12, 0.2, 0.34], [-0.02, -0.12, 0.45], [0.1, 0.2, 0.34], [0.1, 0.25, 0.1], [0.03, 0.095, 0]], 0.0055, 0xf0f0f4, 4);
      break;
    }
    case 'led': {
      m.cyl(0.018, 0.02, 0.12, 0x2a2a30, [0, 0.0, 0]);
      m.add(RB(0.2, 0.15, 0.1, 0.02), 0x30343c, [0, 0.14, 0.03]);
      e.box(0.17, 0.115, 0.01, 0xfffdf0, [0, 0.14, 0.085]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.sph(0.007, 0xdde6f0, [-0.05 + i * 0.05, 0.1 + j * 0.04, 0.092], [1, 1, 0.5], 6);
      w.tube(t, [[-0.07, 0.215, 0.03], [-0.06, 0.255, 0.03], [0.06, 0.255, 0.03], [0.07, 0.215, 0.03]], 0.008, 0x90949c);
      break;
    }
    case 'reflector': {
      m.cyl(0.018, 0.018, 0.2, 0x2a2a30, [0, 0.0, 0]);
      m.add(new THREE.TorusGeometry(0.25, 0.012, 6, 36), 0x1a1a20, [0, 0.3, 0.04], [0.0, 0, 0]);
      t.add(new THREE.CircleGeometry(0.25, 36), 0xe8e8f0, [0, 0.3, 0.04], [0, 0, 0]);
      m.add(new THREE.RingGeometry(0.225, 0.25, 36), 0xe8c050, [0, 0.3, 0.045], [0, 0, 0]);
      m.add(new THREE.CircleGeometry(0.25, 36), 0x1a1a20, [0, 0.3, 0.035], [0, PI, 0]);
      break;
    }
    case 'glass': {
      g.add(latheGeo([[0, 0], [0.05, 0.002], [0.05, 0.01], [0.007, 0.018], [0.006, 0.14], [0.012, 0.15], [0.09, 0.22], [0.095, 0.24], [0.092, 0.24], [0.0, 0.15]], 20), 0xd8f0ff, [0, -0.07, 0], [0, 0, 0], [1.15, 1.15, 1.15]);
      e.add(latheGeo([[0, 0.162], [0.075, 0.222], [0, 0.222]], 20), 0xd060ff, [0, -0.07, 0], [0, 0, 0], [1.15, 1, 1.15]);
      t.cyl(0.0025, 0.0025, 0.2, 0xd0d0d8, [0.04, 0.12, 0], [0, 0, -0.5], 5);
      e.sph(0.013, 0x4ac040, [0.062, 0.2, 0], [1, 0.8, 1], 6);
      break;
    }
    case 'steamer': {
      for (let i = 0; i < 2; i++) {
        m.add(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 22, 1, true), 0xd9b070, [0, 0.07 + i * 0.075, 0]);
        m.add(new THREE.TorusGeometry(0.116, 0.007, 6, 22), 0x8a6030, [0, 0.04 + i * 0.075, 0], [PI / 2, 0, 0]);
        m.add(new THREE.TorusGeometry(0.116, 0.007, 6, 22), 0x8a6030, [0, 0.1 + i * 0.075, 0], [PI / 2, 0, 0]);
      }
      m.add(new THREE.CylinderGeometry(0.12, 0.125, 0.02, 22), 0xc89a58, [0, 0.0, 0]);
      m.cone(0.13, 0.06, 0xd9b070, [0, 0.245, 0], [0, 0, 0], 22);
      m.sph(0.02, 0x8a6030, [0, 0.285, 0], [1, 1, 1], 8);
      m.cyl(0.02, 0.02, 0.06, 0x8a6030, [0, -0.04, 0], [0, 0, 0], 8);
      break;
    }
    default: break;
  }
  return w.done();
}
