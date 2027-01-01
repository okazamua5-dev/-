import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** ネコ田の見た目: 人型GLBの頭を外し、猫の頭としっぽを付ける */

export const NEKO_FUR = 0xe89a4a;
const FUR_DARK = '#b8641f';
const CREAM = 0xfff3e2;
const PINK = 0xf29aa6;

let furTex: THREE.CanvasTexture | null = null;
let tailTex: THREE.CanvasTexture | null = null;
const mats = new Map<string, THREE.Material>();

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const hexStr = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** 頭のトラ柄: 球のUVで u=0.25 が正面、v=1 が頭頂 */
function headTexture() {
  if (furTex) return furTex;
  const c = canvas(256, 128);
  const x = c.getContext('2d')!;
  x.fillStyle = hexStr(NEKO_FUR);
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = FUR_DARK;
  x.globalAlpha = 0.85;
  // おでこのM字
  for (const [cx, w, h] of [
    [64, 7, 40],
    [52, 6, 30],
    [76, 6, 30],
  ]) {
    x.beginPath();
    x.ellipse(cx, 8, w, h, 0, 0, Math.PI * 2);
    x.fill();
  }
  // 頬と後頭部の縞
  for (const cx of [112, 140, 168, 196, 224]) {
    x.beginPath();
    x.ellipse(cx, 18, 7, 34, 0, 0, Math.PI * 2);
    x.fill();
  }
  for (const [cx, cy] of [
    [20, 62],
    [108, 62],
  ]) {
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      x.ellipse(cx + (cx < 64 ? -i * 4 : i * 4), cy + i * 9, 14, 2.6, 0, 0, Math.PI * 2);
      x.fill();
    }
  }
  furTex = new THREE.CanvasTexture(c);
  furTex.colorSpace = THREE.SRGBColorSpace;
  furTex.anisotropy = 4;
  return furTex;
}

/** しっぽの縞: u がしっぽの根元→先 */
function tailTexture() {
  if (tailTex) return tailTex;
  const c = canvas(256, 32);
  const x = c.getContext('2d')!;
  x.fillStyle = hexStr(NEKO_FUR);
  x.fillRect(0, 0, 256, 32);
  x.fillStyle = FUR_DARK;
  for (let u = 40; u < 236; u += 30) x.fillRect(u, 0, 11, 32);
  x.fillRect(236, 0, 20, 32);
  tailTex = new THREE.CanvasTexture(c);
  tailTex.colorSpace = THREE.SRGBColorSpace;
  return tailTex;
}

function mat(key: string, make: () => THREE.Material) {
  let m = mats.get(key);
  if (!m) mats.set(key, (m = make()));
  return m;
}
const furMat = () => mat('fur', () => new THREE.MeshStandardMaterial({ color: NEKO_FUR, roughness: 0.9 }));
const headMat = () => mat('head', () => new THREE.MeshStandardMaterial({ map: headTexture(), roughness: 0.9 }));
const creamMat = () => mat('cream', () => new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.92 }));
const pinkMat = () => mat('pink', () => new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.6 }));
const darkMat = () => mat('dark', () => new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.35 }));
const eyeMat = () => mat('eye', () => new THREE.MeshStandardMaterial({ color: 0x9ad04a, roughness: 0.2, emissive: 0x2a4010, emissiveIntensity: 0.4 }));
const shineMat = () => mat('shine', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
const whiskerMat = () => mat('whisker', () => new THREE.LineBasicMaterial({ color: 0xf4f0ea }));

const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make()));
  return g;
}
function ell(rx: number, ry: number, rz: number, ws = 24, hs = 16) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  return g;
}
function mesh(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}

// 頭の形（楕円体）
const RX = 0.128,
  RY = 0.112,
  RZ = 0.116;
/** 頭の表面の点と法線 */
function surf(x: number, y: number) {
  const z = RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2 - (y / RY) ** 2));
  const p = new THREE.Vector3(x, y, z);
  const n = new THREE.Vector3(x / RX ** 2, y / RY ** 2, z / RZ ** 2).normalize();
  return { p, n };
}

let headTpl: THREE.Group | null = null;
/** 猫の頭。原点は頭の中心、+Yが上、+Zが前。描画を軽くするためマテリアルごとに1つのメッシュにまとめる */
export function makeCatHead() {
  if (!headTpl) {
    const src = buildCatHead();
    src.updateMatrixWorld(true);
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const tpl = new THREE.Group();
    src.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.LineSegments).isLineSegments) {
        tpl.add(new THREE.LineSegments(m.geometry, m.material as THREE.Material));
        return;
      }
      if (!m.isMesh) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const k = m.material as THREE.Material;
      if (!byMat.has(k)) byMat.set(k, []);
      byMat.get(k)!.push(g);
    });
    for (const [k, gs] of byMat) {
      const mm = new THREE.Mesh(mergeGeometries(gs, false)!, k);
      mm.castShadow = true;
      tpl.add(mm);
    }
    headTpl = tpl;
  }
  const g = headTpl.clone();
  g.name = 'catHead';
  return g;
}

function buildCatHead() {
  const g = new THREE.Group();
  g.name = 'catHead';
  mesh(geo('cranium', () => ell(RX, RY, RZ, 32, 24)), headMat(), 0, 0, 0, g);
  // ふくらんだ頬
  for (const s of [-1, 1]) mesh(geo('cheek', () => ell(0.058, 0.046, 0.058)), furMat(), s * 0.074, -0.048, 0.026, g);
  // 口元
  for (const s of [-1, 1]) mesh(geo('muzzle', () => ell(0.036, 0.03, 0.03)), creamMat(), s * 0.026, -0.05, 0.094, g);
  // 首まわりのふさふさ
  mesh(geo('ruff', () => ell(0.062, 0.05, 0.058)), creamMat(), 0, -0.1, 0.018, g);
  mesh(geo('chin', () => ell(0.03, 0.018, 0.026)), creamMat(), 0, -0.076, 0.084, g);
  mesh(geo('nose', () => ell(0.017, 0.011, 0.01)), pinkMat(), 0, -0.026, 0.122, g);
  for (const s of [-1, 1]) {
    const m = mesh(geo('mouth', () => new THREE.TorusGeometry(0.011, 0.0022, 6, 12, Math.PI)), darkMat(), s * 0.011, -0.05, 0.121, g);
    m.rotation.set(-0.35, 0, Math.PI);
  }
  // 目
  for (const s of [-1, 1]) {
    const { p, n } = surf(s * 0.05, 0.012);
    const e = new THREE.Group();
    e.position.copy(p);
    e.lookAt(p.clone().add(n));
    g.add(e);
    mesh(geo('eyeBall', () => ell(0.029, 0.031, 0.012)), eyeMat(), 0, 0, -0.002, e);
    mesh(geo('pupil', () => ell(0.0085, 0.025, 0.006)), darkMat(), 0, 0, 0.007, e);
    mesh(geo('shine', () => ell(0.0055, 0.0055, 0.003, 8, 6)), shineMat(), s * -0.009, 0.011, 0.011, e);
  }
  // 耳
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.074, 0.082, -0.012);
    ear.rotation.set(-0.12, s * 0.25, -s * 0.32);
    g.add(ear);
    const outer = mesh(geo('earOut', () => new THREE.ConeGeometry(0.054, 0.09, 20, 1)), furMat(), 0, 0.03, 0, ear);
    outer.scale.set(1, 1, 0.42);
    const inner = mesh(geo('earIn', () => new THREE.ConeGeometry(0.036, 0.064, 20, 1)), pinkMat(), 0, 0.022, 0.014, ear);
    inner.scale.set(1, 1, 0.22);
  }
  // ひげ
  const wp: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      wp.push(s * 0.052, -0.044 - i * 0.008, 0.108);
      wp.push(s * 0.17, -0.025 - i * 0.03, 0.088);
    }
  const wg = geo('whisker', () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)));
  g.add(new THREE.LineSegments(wg, whiskerMat()));
  return g;
}

/** しっぽ。原点が根元、後ろ（-Z）へ伸びて上に巻き上がる。揺らすのは返り値の userData.wag */
export function makeCatTail() {
  const root = new THREE.Group();
  root.name = 'catTail';
  const wag = new THREE.Group();
  root.add(wag);
  const tube = geo('tail', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.03),
      new THREE.Vector3(0, -0.04, -0.14),
      new THREE.Vector3(0, 0.02, -0.3),
      new THREE.Vector3(0.01, 0.2, -0.4),
      new THREE.Vector3(0.03, 0.4, -0.38),
      new THREE.Vector3(0.06, 0.5, -0.28),
    ]);
    const N = 48,
      R = 10,
      r0 = 0.036;
    const t = new THREE.TubeGeometry(curve, N, r0, R, false);
    const pos = t.getAttribute('position') as THREE.BufferAttribute;
    const c = new THREE.Vector3(),
      v = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      curve.getPointAt(u, c);
      const k = 1 - 0.3 * u - (u > 0.94 ? ((u - 0.94) / 0.06) ** 2 * 0.55 : 0);
      for (let j = 0; j <= R; j++) {
        const idx = i * (R + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    t.computeVertexNormals();
    return t;
  });
  const m = mesh(tube, mat('tailFur', () => new THREE.MeshStandardMaterial({ map: tailTexture(), roughness: 0.9 })), 0, 0, 0, wag);
  m.castShadow = true;
  root.userData.wag = wag;
  return root;
}

/** しっぽを揺らす */
export function wagTail(tail: THREE.Object3D, t: number, speed: number, excited: boolean) {
  const w = tail.userData.wag as THREE.Object3D;
  const f = excited ? 7 : 1.6 + speed * 2;
  const a = excited ? 0.45 : 0.22 + speed * 0.12;
  w.rotation.set(0.12 * Math.sin(t * f * 0.5) - speed * 0.35, Math.sin(t * f) * a, Math.sin(t * f + 1) * 0.08);
}

const headless = new Map<string, THREE.BufferGeometry>();
/** 頭のボーンにだけ付いている三角形を取り除いたジオメトリ（人の頭を消す） */
export function removeHead(mesh: THREE.SkinnedMesh) {
  const src = mesh.geometry;
  let g = headless.get(src.uuid);
  if (!g) {
    const bones = mesh.skeleton.bones;
    const isHead = bones.map((b) => /^head/i.test(b.name.replace(/[^a-z0-9]/gi, '')));
    const si = src.getAttribute('skinIndex');
    const sw = src.getAttribute('skinWeight');
    const n = si.count;
    const headV = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (isHead[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      headV[i] = w > 0.5 ? 1 : 0;
    }
    const idx = src.getIndex();
    const out: number[] = [];
    const tri = idx ? idx.count : n;
    for (let i = 0; i < tri; i += 3) {
      const a = idx ? idx.getX(i) : i,
        b = idx ? idx.getX(i + 1) : i + 1,
        c = idx ? idx.getX(i + 2) : i + 2;
      if (headV[a] && headV[b] && headV[c]) continue;
      out.push(a, b, c);
    }
    g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
    g.setIndex(out);
    g.boundingSphere = src.boundingSphere;
    g.boundingBox = src.boundingBox;
    headless.set(src.uuid, g);
  }
  mesh.geometry = g;
}
