import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface AABB {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  stamp?: number;
}

export interface Spawn {
  x: number;
  y: number;
  z: number;
  kind: 'shelf' | 'floor' | 'street';
}

const CELL = 10;
const key = (ix: number, iz: number) => (ix + 1024) * 4096 + (iz + 1024);

/** ワールド：衝突ボックス・地形・スポーン地点を管理 */
export class World {
  group = new THREE.Group();
  boxes: AABB[] = [];
  grid = new Map<number, AABB[]>();
  terrain: (x: number, z: number) => number = () => 0;
  half = 240;
  spawns: Spawn[] = [];
  coinSpots: { x: number; y: number; z: number }[] = [];
  starts: { x: number; y: number; z: number }[] = [];
  water: { y: number; test: (x: number, z: number) => boolean } | null = null;
  animated: ((t: number, dt: number) => void)[] = [];
  private stampN = 1;

  addBox(b: AABB) {
    this.boxes.push(b);
    const ix0 = Math.floor(b.x0 / CELL),
      ix1 = Math.floor(b.x1 / CELL),
      iz0 = Math.floor(b.z0 / CELL),
      iz1 = Math.floor(b.z1 / CELL);
    for (let ix = ix0; ix <= ix1; ix++)
      for (let iz = iz0; iz <= iz1; iz++) {
        const k = key(ix, iz);
        let a = this.grid.get(k);
        if (!a) this.grid.set(k, (a = []));
        a.push(b);
      }
  }

  nearby(x: number, z: number, r: number): AABB[] {
    const out: AABB[] = [];
    const st = ++this.stampN;
    const ix0 = Math.floor((x - r) / CELL),
      ix1 = Math.floor((x + r) / CELL),
      iz0 = Math.floor((z - r) / CELL),
      iz1 = Math.floor((z + r) / CELL);
    for (let ix = ix0; ix <= ix1; ix++)
      for (let iz = iz0; iz <= iz1; iz++) {
        const a = this.grid.get(key(ix, iz));
        if (!a) continue;
        for (const b of a) {
          if (b.stamp !== st) {
            b.stamp = st;
            out.push(b);
          }
        }
      }
    return out;
  }

  /** 足元の地面の高さ（箱の天面 or 地形） */
  groundAt(x: number, z: number, feetY: number, stepH: number, r = 0.25): number {
    let g = this.terrain(x, z);
    const list = this.nearby(x, z, r + 0.1);
    for (const b of list) {
      if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) {
        if (b.y1 <= feetY + stepH && b.y1 > g) g = b.y1;
      }
    }
    return g;
  }

  /** 円柱 vs 箱の水平押し出し */
  pushOut(p: THREE.Vector3, r: number, H: number, stepH: number) {
    for (let pass = 0; pass < 2; pass++) {
      const list = this.nearby(p.x, p.z, r + 0.5);
      for (const b of list) {
        if (b.y1 <= p.y + stepH || b.y0 >= p.y + H) continue;
        const cx = Math.max(b.x0, Math.min(p.x, b.x1));
        const cz = Math.max(b.z0, Math.min(p.z, b.z1));
        let dx = p.x - cx,
          dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x += (dx / d) * (r - d);
          p.z += (dz / d) * (r - d);
        } else {
          const l = p.x - b.x0,
            rr = b.x1 - p.x,
            t = p.z - b.z0,
            bt = b.z1 - p.z;
          const m = Math.min(l, rr, t, bt);
          if (m === l) p.x = b.x0 - r;
          else if (m === rr) p.x = b.x1 + r;
          else if (m === t) p.z = b.z0 - r;
          else p.z = b.z1 + r;
        }
      }
    }
    const h = this.half - 1;
    p.x = Math.max(-h, Math.min(h, p.x));
    p.z = Math.max(-h, Math.min(h, p.z));
  }

  /**
   * (x,z) の半径 r の円が、高さ y0〜y1 の範囲で箱にかかっていれば、その中で一番高い天面を返す。
   * 何も無ければ -Infinity、ワールドの外なら Infinity（CPUの進路チェック用。配列を作らない軽い版）
   */
  blockTop(x: number, z: number, y0: number, y1: number, r = 0.3): number {
    const h = this.half - 1.5;
    if (x < -h || x > h || z < -h || z > h) return Infinity;
    let top = -Infinity;
    const ix0 = Math.floor((x - r) / CELL),
      ix1 = Math.floor((x + r) / CELL),
      iz0 = Math.floor((z - r) / CELL),
      iz1 = Math.floor((z + r) / CELL);
    for (let ix = ix0; ix <= ix1; ix++)
      for (let iz = iz0; iz <= iz1; iz++) {
        const a = this.grid.get(key(ix, iz));
        if (!a) continue;
        for (const b of a) {
          if (b.y1 <= y0 || b.y0 >= y1 || b.y1 <= top) continue;
          if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) top = b.y1;
        }
      }
    return top;
  }

  /** 天井チェック */
  ceilingAt(x: number, z: number, headY: number, r = 0.25): number {
    let c = Infinity;
    for (const b of this.nearby(x, z, r)) {
      if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y0 >= headY - 0.05 && b.y0 < c) c = b.y0;
    }
    return c;
  }

  /** レイキャスト（箱のみ） */
  raycast(o: THREE.Vector3, d: THREE.Vector3, maxD: number): number {
    let best = maxD;
    const steps = Math.ceil(maxD / 8);
    const st = ++this.stampN;
    for (let i = 0; i <= steps; i++) {
      const t = Math.min(maxD, i * 8);
      const px = o.x + d.x * t,
        pz = o.z + d.z * t;
      const ix0 = Math.floor((px - 6) / CELL),
        ix1 = Math.floor((px + 6) / CELL),
        iz0 = Math.floor((pz - 6) / CELL),
        iz1 = Math.floor((pz + 6) / CELL);
      for (let ix = ix0; ix <= ix1; ix++)
        for (let iz = iz0; iz <= iz1; iz++) {
          const a = this.grid.get(key(ix, iz));
          if (!a) continue;
          for (const b of a) {
            if (b.stamp === st) continue;
            b.stamp = st;
            let tmin = 0,
              tmax = best;
            const ax: [number, number, number, number, number][] = [
              [o.x, d.x, b.x0, b.x1, 0],
              [o.y, d.y, b.y0, b.y1, 0],
              [o.z, d.z, b.z0, b.z1, 0],
            ];
            let hit = true;
            for (const [oo, dd, lo, hi] of ax) {
              if (Math.abs(dd) < 1e-8) {
                if (oo < lo || oo > hi) {
                  hit = false;
                  break;
                }
              } else {
                let t1 = (lo - oo) / dd,
                  t2 = (hi - oo) / dd;
                if (t1 > t2) [t1, t2] = [t2, t1];
                tmin = Math.max(tmin, t1);
                tmax = Math.min(tmax, t2);
                if (tmin > tmax) {
                  hit = false;
                  break;
                }
              }
            }
            if (hit && tmin < best) best = tmin;
          }
        }
    }
    return best;
  }
}

interface BoxOpt {
  solid?: boolean;
  tile?: [number, number];
  ry?: number;
}

const batchMats = new Map<string, THREE.MeshStandardMaterial>();
/** テクスチャなし・不透明・発光なしの標準マテリアルなら、色だけ違うものは1つにまとめられる */
function batchKey(m: THREE.Material): string | null {
  const s = m as THREE.MeshStandardMaterial;
  if (s.type !== 'MeshStandardMaterial' && s.type !== 'MeshPhysicalMaterial') return null;
  if (s.type === 'MeshPhysicalMaterial') return null;
  if (s.map || s.normalMap || s.roughnessMap || s.metalnessMap || s.bumpMap || s.emissiveMap || s.alphaMap || s.aoMap || s.lightMap || s.envMap) return null;
  if (s.transparent || s.vertexColors || s.alphaTest > 0 || s.wireframe) return null;
  if (s.emissive && (s.emissive.r > 0 || s.emissive.g > 0 || s.emissive.b > 0)) return null;
  if (s.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  if (s.polygonOffset) return null;
  return `${s.roughness.toFixed(2)}|${s.metalness.toFixed(2)}|${s.side}|${s.flatShading ? 1 : 0}|${s.envMapIntensity}`;
}

/** 同一マテリアルのジオメトリを統合して描画負荷を抑えるビルダー */
export class Builder {
  geos = new Map<THREE.Material, THREE.BufferGeometry[]>();
  constructor(public world: World | null) {}

  add(g: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4) {
    let geo = g.index ? g.toNonIndexed() : g.clone();
    if (m) geo.applyMatrix4(m);
    for (const n of Object.keys(geo.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') geo.deleteAttribute(n);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    let a = this.geos.get(mat);
    if (!a) this.geos.set(mat, (a = []));
    a.push(geo);
  }

  /** 中心＋サイズ指定の箱 */
  box(mat: THREE.Material, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, o: BoxOpt = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (o.tile) {
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const [tw, th] = o.tile;
      // faces: +x,-x,+y,-y,+z,-z (各4頂点)
      const dims: [number, number][] = [
        [sz, sy],
        [sz, sy],
        [sx, sz],
        [sx, sz],
        [sx, sy],
        [sx, sy],
      ];
      for (let f = 0; f < 6; f++)
        for (let i = 0; i < 4; i++) {
          const k = f * 4 + i;
          uv.setXY(k, uv.getX(k) * (dims[f][0] / tw), uv.getY(k) * (dims[f][1] / th));
        }
    }
    const m = new THREE.Matrix4().makeRotationY(o.ry || 0).setPosition(cx, cy, cz);
    this.add(g, mat, m);
    if (o.solid && this.world) {
      if (!o.ry) this.world.addBox({ x0: cx - sx / 2, y0: cy - sy / 2, z0: cz - sz / 2, x1: cx + sx / 2, y1: cy + sy / 2, z1: cz + sz / 2 });
      else {
        const c = Math.abs(Math.cos(o.ry)),
          s = Math.abs(Math.sin(o.ry));
        const hx = (sx * c + sz * s) / 2,
          hz = (sx * s + sz * c) / 2;
        this.world.addBox({ x0: cx - hx, y0: cy - sy / 2, z0: cz - hz, x1: cx + hx, y1: cy + sy / 2, z1: cz + hz });
      }
    }
  }

  /** 衝突のみ（見た目なし） */
  col(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, ry = 0) {
    if (!this.world) return;
    const c = Math.abs(Math.cos(ry)),
      s = Math.abs(Math.sin(ry));
    const hx = (sx * c + sz * s) / 2,
      hz = (sx * s + sz * c) / 2;
    this.world.addBox({ x0: cx - hx, y0: cy - sy / 2, z0: cz - hz, x1: cx + hx, y1: cy + sy / 2, z1: cz + hz });
  }

  /** 角指定の箱 */
  bx(mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: BoxOpt = {}) {
    this.box(mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o);
  }

  /** 底面基準の円柱（衝突は外接ボックス） */
  cyl(mat: THREE.Material, x: number, y: number, z: number, rt: number, rb: number, h: number, seg = 12, solid = false) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    this.add(g, mat, new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
    if (solid && this.world) {
      const r = Math.max(rt, rb) * 0.85;
      this.world.addBox({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + h, z1: z + r });
    }
  }

  lathe(mat: THREE.Material, pts: [number, number][], x: number, y: number, z: number, seg = 16, sx = 1, sz = 1, ry = 0) {
    const g = new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(p[0], p[1])),
      seg,
    );
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, 1, sz));
    this.add(g, mat, m);
  }

  geo(g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
    this.add(g, mat, m);
  }

  /** 2点間の細い棒 */
  rod(mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6) {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.add(g, mat, new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  }

  build(castShadow = true, receive = true): THREE.Group {
    const grp = new THREE.Group();
    // ワールド用（街・ホームセンター）は単色マテリアルを頂点カラーでまとめ、描画回数を減らす
    if (this.world) this.batchSolidColors();
    for (const [mat, list] of this.geos) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = castShadow && !(mat as THREE.MeshStandardMaterial).transparent;
      mesh.receiveShadow = receive;
      grp.add(mesh);
      for (const g of list) g.dispose();
    }
    this.geos.clear();
    return grp;
  }

  /** 単色マテリアルのジオメトリに色を頂点カラーとして焼き込み、共通マテリアルへ移す */
  batchSolidColors() {
    const moved = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const [mat, list] of this.geos) {
      const k = batchKey(mat);
      if (!k) continue;
      let bm = batchMats.get(k);
      if (!bm) {
        const s = mat as THREE.MeshStandardMaterial;
        bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: s.roughness, metalness: s.metalness, side: s.side, flatShading: s.flatShading, envMapIntensity: s.envMapIntensity });
        batchMats.set(k, bm);
      }
      const c = (mat as THREE.MeshStandardMaterial).color;
      for (const g of list) {
        const n = g.attributes.position.count;
        const arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          arr[i * 3] = c.r;
          arr[i * 3 + 1] = c.g;
          arr[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      }
      let a = moved.get(bm);
      if (!a) moved.set(bm, (a = []));
      a.push(...list);
      this.geos.delete(mat);
    }
    for (const [bm, list] of moved) this.geos.set(bm, list);
  }
}
