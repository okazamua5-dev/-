import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * GLB(glTF Binary)モデルの読み込みシステム
 *
 * `public/models/manifest.json` に書かれたGLBを起動時に読み込み、
 * キャラクター・日用品・背景小物を手続き生成モデルの代わりに表示する。
 * マニフェストに無いもの／読み込みに失敗したものは自動で手続き生成モデルにフォールバックする。
 * 詳しい書き方は public/models/README.md を参照。
 */

export interface CharacterEntry {
  /** GLBファイル（models/ からの相対パス） */
  file: string;
  /** マテリアル名 → 色（#rrggbb）。GLB内のマテリアルを名前で塗り替える */
  colors?: Record<string, string>;
  /** 発光させるマテリアル名 → 色 */
  emissive?: Record<string, string>;
  /** ゲーム内の動作 → GLB内のアニメーション名 */
  clips?: Partial<Record<ClipKey, string>>;
  /** 右手に持つ道具の位置・回転の微調整 */
  hold?: { bone?: string; position?: [number, number, number]; rotation?: [number, number, number] };
  /** 頭のボーン名（神の輪っか等の取り付け先） */
  headBone?: string;
}

export interface ItemEntry {
  file: string;
  /** 高さ(m)。省略時は手続き生成モデルと同じ高さに合わせる */
  height?: number;
  /** 回転（ラジアン） [x, y, z] */
  rotation?: [number, number, number];
  /** 握り位置（モデル下端からの高さの比率 0〜1）。省略時 0.25 */
  grip?: number;
  /** true の場合、ItemDefの色でマテリアルを着色する */
  tint?: boolean;
}

export interface PropEntry {
  files: string[];
  /** 目標の高さ(m) */
  height?: number;
  /** 色を付けるマテリアル名（例: 葉っぱ）。種類ごとの色替えに使う */
  tintMaterial?: string;
}

export interface BuildingEntry {
  /** 近くで表示する高精細GLB */
  file: string;
  /** 遠くで表示する軽量GLB（省略時は高精細版をそのまま使う） */
  lod?: string;
  /** 色替えするマテリアル名（例: レンガ）。配置ごとに色を変えて同じ形でも別の建物に見せる */
  tintMaterial?: string;
  /** 色替えの候補 */
  tints?: string[];
}

export interface MonsterEntry {
  file: string;
  /** ゲーム内の高さ(m) */
  height: number;
  /** マテリアル名 → 色 */
  colors?: Record<string, string>;
  /** 動作 → アニメーション名 */
  clips?: Record<string, string>;
}

export interface Manifest {
  characters?: Record<string, CharacterEntry>;
  items?: Record<string, ItemEntry>;
  props?: Record<string, PropEntry>;
  buildings?: Record<string, BuildingEntry>;
  monsters?: Record<string, MonsterEntry>;
}

export type ClipKey = 'idle' | 'walk' | 'run' | 'jump' | 'punch' | 'slash' | 'death' | 'cheer';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const gltfs = new Map<string, GLTF>();
let manifest: Manifest = {};
let loaded = false;

function baseUrl() {
  return new URL('models/', document.baseURI).href;
}

/** テクスチャのフィルタをなめらかにする（レトロ版GLBのNEAREST指定対策） */
function smoothTextures(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial;
      for (const t of [sm.map, sm.normalMap, sm.roughnessMap, sm.metalnessMap, sm.aoMap, sm.emissiveMap, sm.alphaMap]) {
        if (!t) continue;
        t.magFilter = THREE.LinearFilter;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.generateMipmaps = true;
        t.anisotropy = 4;
        t.needsUpdate = true;
      }
    }
  });
}

/** マニフェストと全GLBを読み込む。失敗しても例外は投げない（フォールバック用） */
export async function loadAssets(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const res = await fetch(baseUrl() + 'manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('manifest ' + res.status);
    manifest = (await res.json()) as Manifest;
  } catch (e) {
    console.warn('[assets] manifest.json を読み込めませんでした。手続き生成モデルを使います。', e);
    manifest = {};
    return;
  }
  const files = new Set<string>();
  for (const c of Object.values(manifest.characters || {})) files.add(c.file);
  for (const i of Object.values(manifest.items || {})) files.add(i.file);
  for (const p of Object.values(manifest.props || {})) p.files.forEach((f) => files.add(f));
  for (const b of Object.values(manifest.buildings || {})) {
    files.add(b.file);
    if (b.lod) files.add(b.lod);
  }
  // 怪獣は種類が多いので、使うときに ensureMonster() で1体分だけ読み込む
  const list = [...files];
  let done = 0;
  onProgress?.(0, list.length);
  await Promise.all(
    list.map(async (f) => {
      try {
        const g = await loader.loadAsync(baseUrl() + f);
        smoothTextures(g.scene);
        gltfs.set(f, g);
      } catch (e) {
        console.warn('[assets] 読み込み失敗:', f, e);
      }
      done++;
      onProgress?.(done, list.length);
    }),
  );
}

export function getCharacterAsset(id: string): { entry: CharacterEntry; gltf: GLTF } | null {
  const entry = manifest.characters?.[id];
  const gltf = entry && gltfs.get(entry.file);
  return entry && gltf ? { entry, gltf } : null;
}

export function getItemAsset(model: string): { entry: ItemEntry; gltf: GLTF } | null {
  const entry = manifest.items?.[model];
  const gltf = entry && gltfs.get(entry.file);
  return entry && gltf ? { entry, gltf } : null;
}

export function getPropAsset(key: string): { entry: PropEntry; scenes: THREE.Object3D[] } | null {
  const entry = manifest.props?.[key];
  if (!entry) return null;
  const scenes = entry.files.map((f) => gltfs.get(f)?.scene).filter((s): s is THREE.Group => !!s);
  return scenes.length ? { entry, scenes } : null;
}

export function getBuildingAsset(key: string): { entry: BuildingEntry; hi: THREE.Object3D; lo: THREE.Object3D | null } | null {
  const entry = manifest.buildings?.[key];
  const hi = entry && gltfs.get(entry.file)?.scene;
  if (!entry || !hi) return null;
  return { entry, hi, lo: (entry.lod && gltfs.get(entry.lod)?.scene) || null };
}
export function buildingKeys(): string[] {
  return Object.keys(manifest.buildings || {}).filter((k) => !!getBuildingAsset(k));
}

/** 怪獣のGLBを1体分読み込む（読み込み済みなら何もしない） */
export async function ensureMonster(key: string): Promise<void> {
  const entry = manifest.monsters?.[key];
  if (!entry || gltfs.has(entry.file)) return;
  try {
    const g = await loader.loadAsync(baseUrl() + entry.file);
    smoothTextures(g.scene);
    gltfs.set(entry.file, g);
  } catch (e) {
    console.warn('[assets] 怪獣の読み込み失敗:', entry.file, e);
  }
}

export function getMonsterAsset(key: string): { entry: MonsterEntry; gltf: GLTF } | null {
  const entry = manifest.monsters?.[key];
  const gltf = entry && gltfs.get(entry.file);
  return entry && gltf ? { entry, gltf } : null;
}

export function assetSummary() {
  return { manifest: !!Object.keys(manifest).length, loaded: [...gltfs.keys()] };
}
