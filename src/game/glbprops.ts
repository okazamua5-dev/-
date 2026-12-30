import * as THREE from 'three';
import { getPropAsset } from './assets';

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
interface LodSet {
  pos: Float32Array; // x,z
  mats: THREE.Matrix4[][]; // [mesh][instance]
  near: THREE.InstancedMesh[];
  far: THREE.InstancedMesh[];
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
  const n2 = LOD_NEAR * LOD_NEAR;
  for (const set of lodSets) {
    const cnt = set.pos.length / 2;
    let nn = 0,
      nf = 0;
    for (let i = 0; i < cnt; i++) {
      const dx = set.pos[i * 2] - cam.x,
        dz = set.pos[i * 2 + 1] - cam.z;
      const near = dx * dx + dz * dz < n2;
      for (let k = 0; k < set.near.length; k++) {
        if (near) set.near[k].setMatrixAt(nn, set.mats[k][i]);
        else set.far[k].setMatrixAt(nf, set.mats[k][i]);
      }
      if (near) nn++;
      else nf++;
    }
    for (let k = 0; k < set.near.length; k++) {
      set.near[k].count = nn;
      set.far[k].count = nf;
      set.near[k].instanceMatrix.needsUpdate = true;
      set.far[k].instanceMatrix.needsUpdate = true;
    }
  }
}

export function flushProps(group: THREE.Group) {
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
    const set: LodSet = { pos: new Float32Array(list.length * 2), mats: [], near: [], far: [] };
    const places = list.map((p, i) => {
      set.pos[i * 2] = p.x;
      set.pos[i * 2 + 1] = p.z;
      const sc = base * p.s;
      return new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - box.min.y * sc, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(sc, sc, sc));
    });
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const srcMat = mesh.material as THREE.Material;
      let mat = srcMat;
      const tinted = first.tint !== null && !!tintName && mat.name.toLowerCase().includes(tintName.toLowerCase());
      if (tinted) mat = tintedMaterial(mat, first.tint!);
      const mats = places.map((pl) => new THREE.Matrix4().multiplyMatrices(pl, mesh.matrixWorld));
      const inst = new THREE.InstancedMesh(mesh.geometry, mat, list.length);
      const far = new THREE.InstancedMesh(proxyGeometry(mesh.geometry), proxyMaterial(mesh.geometry, srcMat, tinted ? first.tint : null), list.length);
      mats.forEach((m, i) => {
        inst.setMatrixAt(i, m);
        far.setMatrixAt(i, m);
      });
      inst.instanceMatrix.needsUpdate = true;
      far.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      far.boundingSphere = inst.boundingSphere!.clone();
      inst.castShadow = true;
      inst.receiveShadow = true;
      far.receiveShadow = true;
      far.count = 0;
      set.mats.push(mats);
      set.near.push(inst);
      set.far.push(far);
      group.add(inst, far);
    });
    lodSets.push(set);
  }
  lastCam.set(1e9, 0, 1e9);
}
