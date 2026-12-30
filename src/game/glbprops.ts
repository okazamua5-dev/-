import * as THREE from 'three';
import { getPropAsset, getBuildingAsset } from './assets';

/**
 * GLBの背景小物（木など）を配置するための仕組み。
 * ワールド生成中に queueProp() で位置を登録し、最後に flushProps() で
 * 種類ごとに InstancedMesh にまとめて追加する（数百本でも軽い）。
 */
interface Placement {
  key: string;
  x: number;
  y: number;
  z: number;
  s: number;
  ry: number;
  tint: number | null;
  variant: number;
}
const pending: Placement[] = [];

export function queueProp(key: string, x: number, y: number, z: number, s: number, tint: number | null, seed: number): boolean {
  const a = getPropAsset(key);
  if (!a) return false;
  const h = Math.abs(Math.sin(seed * 12.9898 + x * 78.233 + z * 37.719) * 43758.5453) % 1;
  pending.push({ key, x, y, z, s, ry: h * Math.PI * 2, tint, variant: Math.floor(h * 997) % a.scenes.length });
  return true;
}

const tintCache = new Map<string, THREE.Material>();
/** テクスチャの明るさだけを使って指定色で塗る（緑の葉 → 桜色・銀杏色） */
function tintedMaterial(src: THREE.Material, tint: number): THREE.Material {
  const k = src.uuid + ':' + tint;
  let m = tintCache.get(k);
  if (m) return m;
  const mm = (src as THREE.MeshStandardMaterial).clone();
  mm.color = new THREE.Color(tint);
  mm.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        float lum = dot( sampledDiffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
        diffuseColor *= vec4( vec3( clamp( lum * 2.6, 0.0, 1.2 ) ), sampledDiffuseColor.a );
      #endif`,
    );
  };
  mm.customProgramCacheKey = () => 'tint-lum';
  tintCache.set(k, mm);
  m = mm;
  return m;
}

/**
 * 距離LOD: 近く(LOD_NEAR m以内)はGLBそのまま、遠くは各パーツを楕円体に置き換えた軽いモデルで描く。
 * 木が数百本あっても三角形数が数分の一になる。
 */
const LOD_NEAR = 70;
interface LodPart {
  inst: THREE.InstancedMesh;
  mats: THREE.Matrix4[]; // [instance]
}
interface LodSet {
  pos: Float32Array; // x,z
  near: LodPart[];
  far: LodPart[];
  /** 近景に切り替える距離の2乗 */
  r2: number;
}
const lodSets: LodSet[] = [];
const lastCam = new THREE.Vector3(1e9, 0, 1e9);
const proxyCache = new Map<string, THREE.BufferGeometry>();

/** パーツのバウンディングボックスに合わせた楕円体（UVは平均値で単色に見せる） */
function proxyGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let p = proxyCache.get(g.uuid);
  if (p) return p;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!;
  const c = b.getCenter(new THREE.Vector3());
  const sz = b.getSize(new THREE.Vector3());
  const flat = Math.min(sz.x, sz.z) < sz.y * 0.25;
  const geo = flat ? new THREE.CylinderGeometry(0.5, 0.5, 1, 6) : new THREE.IcosahedronGeometry(0.5, 1);
  geo.scale(Math.max(0.01, sz.x) * (flat ? 1 : 0.95), Math.max(0.01, sz.y) * (flat ? 1 : 0.95), Math.max(0.01, sz.z) * (flat ? 1 : 0.95));
  geo.translate(c.x, c.y, c.z);
  geo.deleteAttribute('uv');
  p = geo;
  proxyCache.set(g.uuid, p);
  return p;
}

const texCanvas = new Map<string, { data: Uint8ClampedArray; w: number; h: number } | null>();
function texPixels(t: THREE.Texture) {
  if (texCanvas.has(t.uuid)) return texCanvas.get(t.uuid)!;
  let r: { data: Uint8ClampedArray; w: number; h: number } | null = null;
  try {
    const img = t.image as CanvasImageSource & { width: number; height: number };
    const w = 64,
      h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    r = { data: g.getImageData(0, 0, w, h).data, w, h };
  } catch {
    r = null;
  }
  texCanvas.set(t.uuid, r);
  return r;
}
const proxyMatCache = new Map<string, THREE.Material>();
/** 遠景用の単色マテリアル（テクスチャをUVの位置で平均した色） */
function proxyMaterial(g: THREE.BufferGeometry, src: THREE.Material, tint: number | null): THREE.Material {
  const k = g.uuid + src.uuid + (tint ?? 'n');
  let m = proxyMatCache.get(k);
  if (m) return m;
  const sm = src as THREE.MeshStandardMaterial;
  const col = new THREE.Color(1, 1, 1);
  const uv = g.attributes.uv;
  const px = sm.map ? texPixels(sm.map) : null;
  if (px && uv) {
    let r = 0,
      gg = 0,
      b = 0,
      n = 0;
    const step = Math.max(1, Math.floor(uv.count / 600));
    for (let i = 0; i < uv.count; i += step) {
      let u = uv.getX(i) % 1,
        v = uv.getY(i) % 1;
      if (u < 0) u += 1;
      if (v < 0) v += 1;
      if (sm.map!.flipY) v = 1 - v;
      const x = Math.min(px.w - 1, Math.floor(u * px.w)),
        y = Math.min(px.h - 1, Math.floor(v * px.h));
      const o = (y * px.w + x) * 4;
      if (px.data[o + 3] < 128) continue;
      r += px.data[o];
      gg += px.data[o + 1];
      b += px.data[o + 2];
      n++;
    }
    if (n) col.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
  }
  if (tint !== null) {
    const lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
    col.copy(new THREE.Color(tint)).multiplyScalar(Math.min(1.2, lum * 2.6));
  } else if (sm.color) col.multiply(sm.color);
  m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 });
  proxyMatCache.set(k, m);
  return m;
}

/** カメラ位置に合わせて近景/遠景を振り分ける（5m以上動いたときだけ） */
export function updatePropLod(cam: THREE.Vector3) {
  if (!lodSets.length) return;
  if ((cam.x - lastCam.x) ** 2 + (cam.z - lastCam.z) ** 2 < 25) return;
  lastCam.copy(cam);
  for (const set of lodSets) {
    const cnt = set.pos.length / 2;
    let nn = 0,
      nf = 0;
    for (let i = 0; i < cnt; i++) {
      const dx = set.pos[i * 2] - cam.x,
        dz = set.pos[i * 2 + 1] - cam.z;
      if (dx * dx + dz * dz < set.r2) {
        for (const p of set.near) p.inst.setMatrixAt(nn, p.mats[i]);
        nn++;
      } else {
        for (const p of set.far) p.inst.setMatrixAt(nf, p.mats[i]);
        nf++;
      }
    }
    for (const p of set.near) {
      p.inst.count = nn;
      p.inst.instanceMatrix.needsUpdate = true;
    }
    for (const p of set.far) {
      p.inst.count = nf;
      p.inst.instanceMatrix.needsUpdate = true;
    }
  }
}

/**
 * 同じモデルを複数の場所に置く（近景=高精細GLB、遠景=軽量GLB か 自動生成の簡易形状）。
 * places は各配置のワールド行列、pos はLOD判定用の x,z。
 */
function addLodSet(
  group: THREE.Group,
  places: THREE.Matrix4[],
  pos: Float32Array,
  hi: THREE.Object3D,
  lo: THREE.Object3D | null,
  matFn: (m: THREE.Material) => { mat: THREE.Material; tint: number | null },
  nearDist: number,
) {
  const set: LodSet = { pos, near: [], far: [], r2: nearDist * nearDist };
  const n = places.length;
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, local: THREE.Matrix4, near: boolean) => {
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const mats = places.map((pl) => new THREE.Matrix4().multiplyMatrices(pl, local));
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = near;
    inst.receiveShadow = true;
    if (!near) inst.count = 0;
    group.add(inst);
    (near ? set.near : set.far).push({ inst, mats });
  };
  hi.updateMatrixWorld(true);
  hi.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { mat, tint } = matFn(mesh.material as THREE.Material);
    mk(mesh.geometry, mat, mesh.matrixWorld, true);
    if (!lo) mk(proxyGeometry(mesh.geometry), proxyMaterial(mesh.geometry, mesh.material as THREE.Material, tint), mesh.matrixWorld, false);
  });
  if (lo) {
    lo.updateMatrixWorld(true);
    lo.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mk(mesh.geometry, matFn(mesh.material as THREE.Material).mat, mesh.matrixWorld, false);
    });
  }
  lodSets.push(set);
  lastCam.set(1e9, 0, 1e9);
}

// ====== GLBの建物 ======
interface BPlace {
  key: string;
  x: number;
  y: number;
  z: number;
  ry: number;
  tint: number | null;
}
const bpending: BPlace[] = [];
/** 建物GLBの大きさ（中心を原点に寄せた後の幅・奥行き・高さ） */
export function buildingSize(key: string): { w: number; d: number; h: number } | null {
  const a = getBuildingAsset(key);
  if (!a) return null;
  const b = new THREE.Box3().setFromObject(a.hi);
  return { w: b.max.x - b.min.x, d: b.max.z - b.min.z, h: b.max.y - b.min.y };
}
/** 建物を予約。(x,z)は建物の中心、ryは正面(+z)を向ける角度 */
export const placedBuildings: { key: string; x: number; z: number; ry: number }[] = [];
export function queueBuilding(key: string, x: number, y: number, z: number, ry: number, tint: number | null) {
  bpending.push({ key, x, y, z, ry, tint });
  placedBuildings.push({ key, x, z, ry });
}
const btintCache = new Map<string, THREE.Material>();
function flushBuildings(group: THREE.Group) {
  const buckets = new Map<string, BPlace[]>();
  for (const p of bpending) {
    const k = `${p.key}|${p.tint ?? 'n'}`;
    let a = buckets.get(k);
    if (!a) buckets.set(k, (a = []));
    a.push(p);
  }
  bpending.length = 0;
  for (const list of buckets.values()) {
    const first = list[0];
    const a = getBuildingAsset(first.key)!;
    const box = new THREE.Box3().setFromObject(a.hi);
    const c = box.getCenter(new THREE.Vector3());
    const center = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
    const pos = new Float32Array(list.length * 2);
    const places = list.map((p, i) => {
      pos[i * 2] = p.x;
      pos[i * 2 + 1] = p.z;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(1, 1, 1));
      return m.multiply(center);
    });
    const tname = a.entry.tintMaterial?.toLowerCase();
    const matFn = (m: THREE.Material) => {
      if (first.tint === null || !tname || !m.name.toLowerCase().includes(tname)) return { mat: m, tint: null };
      const k = m.uuid + ':' + first.tint;
      let t = btintCache.get(k);
      if (!t) {
        const mm = (m as THREE.MeshStandardMaterial).clone();
        mm.color = new THREE.Color(first.tint);
        btintCache.set(k, (t = mm));
      }
      return { mat: t, tint: first.tint };
    };
    addLodSet(group, places, pos, a.hi, a.lo, matFn, 120);
  }
}

export function flushProps(group: THREE.Group) {
  if (bpending.length) flushBuildings(group);
  if (!pending.length) return;
  const buckets = new Map<string, Placement[]>();
  for (const p of pending) {
    const k = `${p.key}|${p.variant}|${p.tint ?? 'n'}`;
    let a = buckets.get(k);
    if (!a) buckets.set(k, (a = []));
    a.push(p);
  }
  pending.length = 0;
  for (const list of buckets.values()) {
    const first = list[0];
    const asset = getPropAsset(first.key)!;
    const scene = asset.scenes[first.variant];
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const base = (asset.entry.height ?? h) / h;
    const tintName = asset.entry.tintMaterial;
    const pos = new Float32Array(list.length * 2);
    const places = list.map((p, i) => {
      pos[i * 2] = p.x;
      pos[i * 2 + 1] = p.z;
      const sc = base * p.s;
      return new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - box.min.y * sc, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(sc, sc, sc));
    });
    const matFn = (m: THREE.Material) => {
      const tinted = first.tint !== null && !!tintName && m.name.toLowerCase().includes(tintName.toLowerCase());
      return tinted ? { mat: tintedMaterial(m, first.tint!), tint: first.tint } : { mat: m, tint: null };
    };
    addLodSet(group, places, pos, scene, null, matFn, LOD_NEAR);
  }
}
