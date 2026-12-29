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
  const tmp = new THREE.Matrix4();
  const place = new THREE.Matrix4();
  for (const list of buckets.values()) {
    const first = list[0];
    const asset = getPropAsset(first.key)!;
    const scene = asset.scenes[first.variant];
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const base = (asset.entry.height ?? h) / h;
    const tintName = asset.entry.tintMaterial;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      let mat = mesh.material as THREE.Material;
      if (first.tint !== null && tintName && mat.name.toLowerCase().includes(tintName.toLowerCase())) mat = tintedMaterial(mat, first.tint);
      const inst = new THREE.InstancedMesh(mesh.geometry, mat, list.length);
      list.forEach((p, i) => {
        const sc = base * p.s;
        place.compose(new THREE.Vector3(p.x, p.y - box.min.y * sc, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(sc, sc, sc));
        tmp.multiplyMatrices(place, mesh.matrixWorld);
        inst.setMatrixAt(i, tmp);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = true;
      inst.receiveShadow = true;
      group.add(inst);
    });
  }
}
