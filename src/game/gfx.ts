// @ts-nocheck
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rad = (d: number) => (d * Math.PI) / 180;

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** ジオメトリ蓄積器（頂点カラー付きでまとめて1メッシュにする） */
export class G {
  parts: THREE.BufferGeometry[] = [];
  keepUV: boolean;
  constructor(keepUV = false) { this.keepUV = keepUV; }
  add(geo: THREE.BufferGeometry, color: any = null, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')), _s.set(s[0], s[1], s[2]));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    if (color !== null && color !== undefined) {
      _c.set(color);
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    } else if (!g.attributes.color) {
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    }
    for (const k of Object.keys(g.attributes)) {
      if (k === 'position' || k === 'normal' || k === 'color') continue;
      if (k === 'uv' && this.keepUV) continue;
      g.deleteAttribute(k);
    }
    if (this.keepUV && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.parts.push(g);
    return g;
  }
  box(w: number, h: number, d: number, color: any, p = [0, 0, 0], r = [0, 0, 0]) { return this.add(new THREE.BoxGeometry(w, h, d), color, p, r); }
  cyl(rt: number, rb: number, h: number, color: any, p = [0, 0, 0], r = [0, 0, 0], seg = 12, s = [1, 1, 1]) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, p, r, s); }
  sph(rr: number, color: any, p = [0, 0, 0], s = [1, 1, 1], seg = 12, r = [0, 0, 0]) { return this.add(new THREE.SphereGeometry(rr, seg, Math.max(6, seg >> 1)), color, p, r, s); }
  cone(rr: number, h: number, color: any, p = [0, 0, 0], r = [0, 0, 0], seg = 10, s = [1, 1, 1]) { return this.add(new THREE.ConeGeometry(rr, h, seg), color, p, r, s); }
  torus(R: number, t: number, color: any, p = [0, 0, 0], r = [0, 0, 0], seg = 20, s = [1, 1, 1]) { return this.add(new THREE.TorusGeometry(R, t, 8, seg), color, p, r, s); }
  /** 2点間を結ぶ梁 */
  beam(a: number[], b: number[], t: number, color: any, t2 = t) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const g = new THREE.BoxGeometry(t, len, t2);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return this.add(g, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z]);
  }
  merged() { return this.parts.length ? mergeGeometries(this.parts, false) : null; }
  mesh(mat: THREE.Material, cast = true, receive = true) {
    const g = this.merged();
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}

/** 回転体（輪切りごとに色指定できる）: pts = [半径, y, 色?, zオフセット?] ※yは下から上へ */
export function latheGeo(pts: any[], seg = 18, sx = 1, sz = 1, def: any = 0xffffff) {
  const rings = pts.length;
  const pos = new Float32Array(rings * seg * 3);
  const col = new Float32Array(rings * seg * 3);
  const idx: number[] = [];
  for (let i = 0; i < rings; i++) {
    const [r, y, c, zo] = pts[i];
    _c.set(c === undefined || c === null ? def : c);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const k = (i * seg + j) * 3;
      pos[k] = Math.sin(a) * r * sx; pos[k + 1] = y; pos[k + 2] = Math.cos(a) * r * sz + (zo || 0);
      col[k] = _c.r; col[k + 1] = _c.g; col[k + 2] = _c.b;
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = (i + 1) * seg + j, d = (i + 1) * seg + ((j + 1) % seg);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nn = g.attributes.normal;
  for (let i = 0; i < rings; i++) {
    if (pts[i][0] < 1e-4) {
      const up = i === 0 ? -1 : (i === rings - 1 ? 1 : 0);
      if (up) for (let j = 0; j < seg; j++) nn.setXYZ(i * seg + j, 0, up, 0);
    }
  }
  return g;
}

/** 先細りのチューブ（髪の束・紐・ケーブルなど） */
export function taperTube(points: THREE.Vector3[], r0: number, r1: number, color: any, seg = 8, steps = 10, closeTip = true) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const frames = curve.computeFrenetFrames(steps, false);
  const rings = steps + 1 + (closeTip ? 1 : 0);
  const pos = new Float32Array(rings * seg * 3);
  _c.set(color);
  const col = new Float32Array(rings * seg * 3);
  for (let i = 0; i < rings; i++) {
    const t = Math.min(1, i / steps);
    const p = curve.getPointAt(t);
    const n = frames.normals[Math.min(i, steps)], b = frames.binormals[Math.min(i, steps)];
    let r = lerp(r0, r1, Math.pow(t, 0.9));
    if (closeTip && i === rings - 1) { r = 0; p.addScaledVector(frames.tangents[steps], r1 * 0.8); }
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const k = (i * seg + j) * 3;
      pos[k] = p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r;
      pos[k + 1] = p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r;
      pos[k + 2] = p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r;
      col[k] = _c.r; col[k + 1] = _c.g; col[k + 2] = _c.b;
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = (i + 1) * seg + j, d = (i + 1) * seg + ((j + 1) % seg);
    idx.push(a, b, c, b, d, c);
  }
  // 向きの検査（外向き法線になるように）
  {
    const c0 = curve.getPointAt(0);
    const A = new THREE.Vector3(pos[0], pos[1], pos[2]);
    const B = new THREE.Vector3(pos[3], pos[4], pos[5]);
    const C = new THREE.Vector3(pos[seg * 3], pos[seg * 3 + 1], pos[seg * 3 + 2]);
    const nrm = B.clone().sub(A).cross(C.clone().sub(A));
    if (nrm.dot(A.clone().sub(c0)) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- マテリアル ----------
const gm = new THREE.DataTexture(new Uint8Array([105, 190, 255]), 3, 1, THREE.RedFormat);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
export const toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gm });
export const stdMat = (extra: any = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.0, ...extra });
export const outlineMat = new THREE.ShaderMaterial({
  uniforms: { thick: { value: 0.0085 }, color: { value: new THREE.Color(0x1d1226) } },
  vertexShader: 'uniform float thick; void main(){ vec3 p = position + normalize(normal)*thick; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
  fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0); }',
  side: THREE.BackSide,
});

export function withOutline(mesh: THREE.Mesh, thick = 1) {
  const o = new THREE.Mesh(mesh.geometry, thick === 1 ? outlineMat : outlineMat);
  o.userData.outline = true;
  mesh.add(o);
  return mesh;
}

/** 汎用: 光るにじみ用のラジアルグラデーションテクスチャ */
let _glowTex: THREE.Texture | null = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c); _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const FONT = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Meiryo","MS PGothic",sans-serif';

/** 「ぬ」の字形（KanjiVG / CC BY-SA 3.0 の筆跡中心線）を点列にしたもの */
const NU_PATHS = [
  'M25.38,28.5c2,1.38,2.97,3.23,3.38,5.88c1.87,12.18,4.12,23.92,8.54,34.67c1.79,4.36,3.96,8.33,6.84,12.46',
  'M57.12,19.25c0.88,2.12,1.06,3.79,0.62,5.88c-3.12,15-13.14,39.81-18.12,48.62c-11.87,21-20.62,1.25-20.62-4.5c0-22.63,43.75-44.25,62.36-29.59c7.66,6.03,9.8,14.58,9.14,23.34c-2,26.75-32.88,28.38-32.88,16.88c0-9.38,17.38-7.12,27.12-1.12c3.1,1.91,7.25,5.25,9.5,7.5',
];
let _nuStrokes: THREE.Vector2[][] | null = null;
export function nuStrokes(): THREE.Vector2[][] {
  if (_nuStrokes) return _nuStrokes;
  _nuStrokes = NU_PATHS.map((d) => {
    const cp = new THREE.CurvePath<THREE.Vector2>();
    const re = /([MmCc])([^MmCc]*)/g; let m; let cur = new THREE.Vector2(); let first = true;
    while ((m = re.exec(d))) {
      const nums = m[2].match(/-?\d*\.?\d+/g)!.map(Number);
      if (m[1] === 'M') { cur = new THREE.Vector2(nums[0], nums[1]); first = false; }
      else if (m[1] === 'c') {
        for (let i = 0; i + 5 < nums.length + 0; i += 6) {
          const p0 = cur.clone();
          const p1 = p0.clone().add(new THREE.Vector2(nums[i], nums[i + 1]));
          const p2 = p0.clone().add(new THREE.Vector2(nums[i + 2], nums[i + 3]));
          const p3 = p0.clone().add(new THREE.Vector2(nums[i + 4], nums[i + 5]));
          cp.add(new THREE.CubicBezierCurve(p0, p1, p2, p3)); cur = p3;
        }
      }
    }
    void first;
    return cp.getSpacedPoints(48).map((p) => new THREE.Vector2((p.x - 54.5) / 109, (54.5 - p.y) / 109));
  });
  return _nuStrokes;
}

/** 「ぬ」立体文字ジオメトリ（高さ約1に正規化 / 色付き） */
export function nuGeometry(color: any, thick = 0.075, depth = 0.6) {
  const g = new G();
  for (const st of nuStrokes()) {
    const pts = st.map((p) => new THREE.Vector3(p.x * 1.0, p.y * 1.0, 0));
    const tube = taperTube(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1), thick, thick, color, 8, 40, false);
    g.add(tube, null, [0, 0, 0], [0, 0, 0], [1, 1, depth]);
    // 端の丸み
    for (const p of [pts[0], pts[pts.length - 1]]) g.sph(thick, color, [p.x, p.y, 0], [1, 1, depth], 8);
  }
  return g.merged();
}
