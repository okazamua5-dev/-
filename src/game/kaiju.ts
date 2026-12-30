import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getMonsterAsset } from './assets';

/**
 * 100人怪獣討伐モードの怪獣（見た目とアニメーション）。
 * 頭・胴・尻尾・足のボーン位置から当たり判定用の球を毎フレーム作る。
 * 思考（移動・攻撃の選択）は engine.ts の kaijuTick() が担当する。
 */
export type KaijuAtk = 'bite' | 'stomp' | 'charge';
export type KaijuState = 'appear' | 'move' | 'windup' | 'attack' | 'recover' | 'dead';
type Clip = 'idle' | 'walk' | 'run' | 'attack' | 'jump' | 'death';

export interface HitSphere {
  c: THREE.Vector3;
  r: number;
}

/** 攻撃ごとの性能（予兆の時間・ダメージ・範囲） */
export const KAIJU_ATK: Record<KaijuAtk, { windup: number; dmg: number; knock: number; cd: number; name: string }> = {
  bite: { windup: 1.1, dmg: 24, knock: 9, cd: 3.0, name: 'かみつき' },
  stomp: { windup: 1.2, dmg: 16, knock: 11, cd: 3.8, name: '大地踏み' },
  charge: { windup: 1.3, dmg: 14, knock: 10, cd: 5.0, name: '突進' },
};

export class Kaiju {
  root = new THREE.Group();
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null = null;
  actions: Partial<Record<Clip, THREE.AnimationAction>> = {};
  cur: Clip | null = null;
  pos = new THREE.Vector3();
  yaw = 0;
  /** モデルの正面が +z でない場合の補正 */
  yawFix = 0;
  hp: number;
  maxHp: number;
  alive = true;
  deadT = 0;
  state: KaijuState = 'appear';
  stT = 0;
  atk: KaijuAtk | null = null;
  atkCd = 2.5;
  hitDone = false;
  enraged = false;
  height: number;
  /** 突進の向き・残り距離 */
  chargeDir = new THREE.Vector2();
  chargeLeft = 0;
  chargeHit = new Set<number>();
  /** 経路（道路沿いの曲がり角） */
  path: { x: number; z: number }[] = [];
  repathT = 0;
  targetId = -1;
  flashT = 0;
  spheres: HitSphere[] = [];
  bones: { o: THREE.Object3D; r: number }[] = [];
  mats: THREE.MeshStandardMaterial[] = [];
  /** 予兆の床表示 */
  warn: THREE.Mesh;
  warnFill: THREE.Mesh;
  name = '大怪獣ガラクタドン';

  constructor(hp: number) {
    this.hp = this.maxHp = hp;
    const asset = getMonsterAsset('kaiju');
    let h = 24;
    if (asset) {
      h = asset.entry.height;
      const m = cloneSkinned(asset.gltf.scene);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const s = h / Math.max(0.01, box.max.y - box.min.y);
      m.scale.setScalar(s);
      m.position.y = -box.min.y * s;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const src = mesh.material as THREE.MeshStandardMaterial;
        const mm = src.clone();
        // 体表をざらついたウロコ質に（ローポリの平板さを抑える）
        mm.roughness = 0.82;
        mm.metalness = 0.05;
        mm.flatShading = false;
        const nm = src.name.toLowerCase();
        const col = asset.entry.colors?.[src.name];
        if (col) mm.color.set(col);
        else if (nm.includes('lightgreen')) mm.color.set(0x5a6a58);
        else if (nm.includes('green')) mm.color.set(0x2c3a34);
        else if (nm.includes('lightyellow')) mm.color.set(0xd8c890);
        else if (nm.includes('red')) mm.color.set(0xb02818);
        mm.normalMap = scaleNormal();
        mm.normalScale.set(0.8, 0.8);
        mm.emissive = new THREE.Color(0x000000);
        mesh.material = mm;
        this.mats.push(mm);
        // ローポリの角を目立たなくするため法線をなめらかに
        if (mesh.geometry.attributes.normal) {
          mesh.geometry = smoothNormals(mesh.geometry);
        }
      });
      this.mixer = new THREE.AnimationMixer(m);
      const clips = asset.entry.clips || {};
      for (const k of ['idle', 'walk', 'run', 'attack', 'jump', 'death'] as Clip[]) {
        const name = clips[k];
        const clip = asset.gltf.animations.find((a) => a.name === name) || asset.gltf.animations.find((a) => a.name.toLowerCase().includes(k));
        if (!clip) continue;
        const a = this.mixer.clipAction(clip);
        if (k === 'attack' || k === 'jump' || k === 'death') {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = true;
        }
        this.actions[k] = a;
      }
      this.model = m;
      // 当たり判定に使うボーン（名前の「.」はthree.jsが取り除く）
      const find = (n: string) => m.getObjectByName(n) || m.getObjectByName(n.replace('.', ''));
      const S = h / 15.2;
      const list: [string, number][] = [
        ['Head', 3.2], ['Neck', 3.0], ['Torso', 3.8], ['Hips', 4.2], ['Body', 4.4], ['Tail1', 3.2], ['Tail2', 2.6], ['Tail3', 2.0], ['Tail4', 1.6], ['Tail5', 1.2],
        ['BackLowLeg.L', 1.9], ['BackLowLeg.R', 1.9], ['BackFoot.L', 2.1], ['BackFoot.R', 2.1], ['BackUpLeg.L', 2.6], ['BackUpLeg.R', 2.6],
      ];
      for (const [n, r] of list) {
        const o = find(n);
        if (o) this.bones.push({ o, r: r * S * 0.62 });
      }
      // 正面の向きを頭と尻尾の位置から判定
      const head = find('Head'),
        tail = find('Tail3');
      if (head && tail) {
        const hp = head.getWorldPosition(new THREE.Vector3()),
          tp = tail.getWorldPosition(new THREE.Vector3());
        this.yawFix = -Math.atan2(hp.x - tp.x, hp.z - tp.z);
      }
    } else {
      // GLBが無いときの代わり（簡易）
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x2c3a34, roughness: 0.8 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(4, 10, 6, 12), mat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 12;
      g.add(body);
      this.model = g;
      this.mats.push(mat);
    }
    this.height = h;
    const inner = new THREE.Group();
    inner.rotation.y = this.yawFix;
    inner.add(this.model);
    this.root.add(inner);
    // 予兆の床表示（赤い円や帯。だんだん塗りつぶされる）
    const wm = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const fm = new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    this.warn = new THREE.Mesh(new THREE.CircleGeometry(1, 40), wm);
    this.warnFill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), fm);
    for (const w of [this.warn, this.warnFill]) {
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      w.renderOrder = 5;
    }
    this.play('idle');
  }

  play(k: Clip, fade = 0.25, timeScale = 1) {
    const a = this.actions[k];
    if (!a) return;
    a.timeScale = timeScale;
    if (this.cur === k && k !== 'attack' && k !== 'jump') return;
    const prev = this.cur ? this.actions[this.cur] : null;
    a.reset();
    a.setEffectiveWeight(1);
    a.play();
    if (prev && prev !== a) a.crossFadeFrom(prev, fade, false);
    this.cur = k;
  }

  /** 見た目の更新（位置・アニメ・被弾フラッシュ・当たり判定の球） */
  update(dt: number) {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.mixer?.update(dt);
    this.flashT = Math.max(0, this.flashT - dt);
    const fl = this.flashT > 0 ? this.flashT * 1.6 : this.enraged ? 0.12 + Math.sin(performance.now() / 160) * 0.06 : 0;
    for (const m of this.mats) m.emissive.setRGB(fl, fl * 0.15, fl * 0.05);
    this.root.updateMatrixWorld(true);
    if (this.bones.length) {
      while (this.spheres.length < this.bones.length) this.spheres.push({ c: new THREE.Vector3(), r: 1 });
      this.bones.forEach((b, i) => {
        b.o.getWorldPosition(this.spheres[i].c);
        this.spheres[i].r = b.r;
      });
    } else {
      if (!this.spheres.length) this.spheres.push({ c: new THREE.Vector3(), r: 6 });
      this.spheres[0].c.set(this.pos.x, this.pos.y + 10, this.pos.z);
    }
  }

  /** 予兆表示: 円（中心x,z・半径）か 帯（長さ・幅） */
  showWarn(kind: 'circle' | 'band', x: number, z: number, a: number, b: number, yaw: number, k: number) {
    for (const w of [this.warn, this.warnFill]) {
      w.visible = true;
      w.position.set(x, this.pos.y + 0.08, z);
      w.rotation.set(-Math.PI / 2, 0, yaw);
    }
    if (kind === 'circle') {
      this.warn.scale.set(a, a, 1);
      this.warnFill.scale.set(a * k, a * k, 1);
    } else {
      // 帯は円を細長くつぶして表示（a=長さ, b=幅）
      this.warn.scale.set(b / 2, a / 2, 1);
      this.warnFill.scale.set((b / 2) * k, (a / 2) * k, 1);
    }
  }
  hideWarn() {
    this.warn.visible = false;
    this.warnFill.visible = false;
  }

  /** 点が体の中に入っているか（弾の当たり判定） */
  contains(p: THREE.Vector3, pad = 0): boolean {
    for (const s of this.spheres) if (p.distanceToSquared(s.c) < (s.r + pad) ** 2) return true;
    return false;
  }
  /** 一番近い球の中心（狙う点） */
  nearestPoint(p: THREE.Vector3, maxY = Infinity): THREE.Vector3 {
    let best = this.spheres[0]?.c ?? this.pos,
      bd = Infinity;
    for (const s of this.spheres) {
      if (s.c.y - this.pos.y > maxY) continue;
      const d = p.distanceToSquared(s.c);
      if (d < bd) {
        bd = d;
        best = s.c;
      }
    }
    return best;
  }

  dispose() {
    this.root.removeFromParent();
    this.warn.removeFromParent();
    this.warnFill.removeFromParent();
    this.mixer?.stopAllAction();
  }
}

/** 同じ位置の頂点の法線を平均して、角ばった面をなめらかに見せる（形やボーンの重みは変えない） */
function smoothNormals(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  const pos = g.attributes.position;
  const n = pos.count;
  const idx = g.index;
  const tri = idx ? idx.count / 3 : n / 3;
  const key = (i: number) => `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
  const acc = new Map<string, THREE.Vector3>();
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  const vi = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  for (let t = 0; t < tri; t++) {
    const i0 = vi(t, 0),
      i1 = vi(t, 1),
      i2 = vi(t, 2);
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    const fn = c.clone().sub(b).cross(a.clone().sub(b)); // 面積で重み付け
    for (const i of [i0, i1, i2]) {
      const k = key(i);
      const v = acc.get(k);
      if (v) v.add(fn);
      else acc.set(k, fn.clone());
    }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = acc.get(key(i));
    if (!v) continue;
    const l = v.length() || 1;
    out[i * 3] = v.x / l;
    out[i * 3 + 1] = v.y / l;
    out[i * 3 + 2] = v.z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

let scaleTex: THREE.Texture | null = null;
/** ウロコ模様のノーマルマップ（キャンバスで生成） */
function scaleNormal(): THREE.Texture {
  if (scaleTex) return scaleTex;
  const W = 256;
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d')!;
  // 高さマップを作ってから法線に変換
  const hgt = new Float32Array(W * W);
  const cell = 16;
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const row = Math.floor(y / cell);
      const ox = (row % 2) * (cell / 2);
      const cx = ((x + ox) % cell) - cell / 2,
        cy = (y % cell) - cell * 0.35;
      const d = Math.sqrt(cx * cx + cy * cy) / (cell * 0.62);
      const n = Math.sin(x * 0.9 + y * 1.7) * 0.04 + Math.sin(x * 2.3 - y * 0.7) * 0.03;
      hgt[y * W + x] = Math.max(0, 1 - d * d) + n;
    }
  const img = g.createImageData(W, W);
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const hx = hgt[y * W + ((x + 1) % W)] - hgt[y * W + ((x - 1 + W) % W)];
      const hy = hgt[((y + 1) % W) * W + x] - hgt[((y - 1 + W) % W) * W + x];
      const v = new THREE.Vector3(-hx * 2.2, -hy * 2.2, 1).normalize();
      const o = (y * W + x) * 4;
      img.data[o] = (v.x * 0.5 + 0.5) * 255;
      img.data[o + 1] = (v.y * 0.5 + 0.5) * 255;
      img.data[o + 2] = (v.z * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  scaleTex = t;
  return t;
}
