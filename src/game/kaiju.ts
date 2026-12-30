import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getMonsterAsset } from './assets';

/**
 * 100人怪獣討伐モードの怪獣（見た目・アニメーション・攻撃範囲）。
 * 頭・胴・尻尾・足のボーン位置から当たり判定用の球を毎フレーム作る。
 * 思考（移動・攻撃の選択）は engine.ts の kaijuTick() が担当する。
 */
export type KaijuAtk = 'bite' | 'stomp' | 'charge' | 'tail' | 'roar' | 'pounce';
export type KaijuState = 'appear' | 'move' | 'windup' | 'attack' | 'recover' | 'dead';
type Clip = 'idle' | 'walk' | 'run' | 'attack' | 'jump' | 'death';

export interface HitSphere {
  c: THREE.Vector3;
  r: number;
}

/** 攻撃範囲 */
export type Zone =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'band'; x: number; z: number; fx: number; fz: number; len: number; w: number; back: number }
  | { kind: 'ring'; x: number; z: number; r0: number; r1: number };

/** 攻撃ごとの性能（予兆の時間・ダメージ・ふっとばし・次の攻撃までの間隔） */
export const KAIJU_ATK: Record<KaijuAtk, { windup: number; dmg: number; knock: number; cd: number; name: string }> = {
  bite: { windup: 1.1, dmg: 30, knock: 9, cd: 2.4, name: 'かみつき' },
  stomp: { windup: 1.2, dmg: 22, knock: 11, cd: 3.0, name: '大地踏み' },
  charge: { windup: 1.3, dmg: 20, knock: 10, cd: 4.0, name: '突進' },
  tail: { windup: 1.15, dmg: 24, knock: 12, cd: 2.8, name: '尻尾なぎ払い' },
  roar: { windup: 1.5, dmg: 18, knock: 8, cd: 4.5, name: '大咆哮' },
  pounce: { windup: 1.25, dmg: 26, knock: 10, cd: 3.4, name: '飛びかかり' },
};

/** 怪獣の種類 */
export interface KaijuSpecies {
  /** manifest.json の monsters のキー */
  key: string;
  name: string;
  emoji: string;
  /** メニューに出す説明 */
  desc: string;
  /** ゲーム内の高さ(m) */
  height: number;
  /** 体力の倍率 */
  hpMul: number;
  /** 歩く速さ(m/秒) */
  speed: number;
  /** 突進・飛びかかりの速さ(m/秒) */
  dash: number;
  /** 使う攻撃 */
  atks: KaijuAtk[];
  /** 得意技（選ばれやすい） */
  signature: KaijuAtk;
  /** 攻撃名の言い換え */
  names?: Partial<Record<KaijuAtk, string>>;
  /** 当たり判定の球の太さ倍率 */
  rMul?: number;
}

export const KAIJU_SPECIES: KaijuSpecies[] = [
  { key: 'trex', name: '大怪獣ガラクタドン', emoji: '🦖', desc: 'バランス型。かみつき・大地踏み・突進', height: 24, hpMul: 1, speed: 5.2, dash: 22, atks: ['bite', 'stomp', 'charge'], signature: 'bite' },
  { key: 'tricera', name: '角竜ツノドリラ', emoji: '🦏', desc: '突進が得意。角突き・大地踏み・長い突進', height: 15, hpMul: 1.55, speed: 5.6, dash: 26, atks: ['bite', 'stomp', 'charge'], signature: 'charge', names: { bite: '角突き', charge: '猛突進' } },
  { key: 'stego', name: '剣竜トゲボーン', emoji: '🦕', desc: '硬くて遅い。背後のトゲ尻尾に注意', height: 16, hpMul: 2.5, speed: 4.4, dash: 18, atks: ['bite', 'stomp', 'tail'], signature: 'tail', names: { tail: 'トゲ尻尾' } },
  { key: 'apato', name: '首長竜ナガクビドン', emoji: '🦒', desc: 'とても大きくタフ。遠くまで届く首と尻尾ムチ', height: 21, hpMul: 1.1, speed: 3.9, dash: 16, atks: ['bite', 'stomp', 'tail'], signature: 'stomp', names: { bite: '首振りかみつき', tail: '尻尾ムチ' }, rMul: 0.85 },
  { key: 'para', name: '鳴竜ラッパザウルス', emoji: '📯', desc: '大咆哮で周りをまとめて吹き飛ばす。足元は安全', height: 16, hpMul: 2.4, speed: 5.8, dash: 20, atks: ['bite', 'stomp', 'roar'], signature: 'roar' },
  { key: 'raptor', name: '疾風ラプトル', emoji: '⚡', desc: 'とても速い。遠くから人の集まる所へ飛びかかってくる', height: 14, hpMul: 1.25, speed: 8.2, dash: 26, atks: ['bite', 'pounce', 'charge'], signature: 'pounce', names: { bite: 'ひっかき' } },
];

export function kaijuSpecies(key: string): KaijuSpecies {
  return KAIJU_SPECIES.find((s) => s.key === key) || KAIJU_SPECIES[Math.floor(Math.random() * KAIJU_SPECIES.length)];
}

/** 体の大きさから決まる攻撃範囲(m) */
export interface KaijuGeo {
  headFwd: number;
  tailBack: number;
  biteOff: number;
  biteR: number;
  stompR: number;
  chLen: number;
  chW: number;
  tailOff: number;
  tailR: number;
  roarR0: number;
  roarR1: number;
  pounceR: number;
  pounceMin: number;
  pounceMax: number;
}

export class Kaiju {
  root = new THREE.Group();
  /** 予兆表示（地面の赤い範囲） */
  fx = new THREE.Group();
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
  lastAtk: KaijuAtk | null = null;
  /** 今の攻撃の範囲（予兆の間は固定） */
  zone: Zone | null = null;
  atkCd = 2.5;
  hitDone = false;
  enraged = false;
  height: number;
  geo: KaijuGeo;
  /** 突進の向き・残り距離 */
  chargeDir = new THREE.Vector2();
  chargeLeft = 0;
  chargeHit = new Set<number>();
  /** 飛びかかりの出発点・着地点 */
  leapFrom = new THREE.Vector2();
  leapTo = new THREE.Vector2();
  hop = 0;
  repathT = 0;
  targetId = -1;
  flashT = 0;
  spheres: HitSphere[] = [];
  bones: { o: THREE.Object3D; r: number }[] = [];
  mats: THREE.MeshStandardMaterial[] = [];
  private circleW: THREE.Mesh;
  private circleF: THREE.Mesh;
  private bandW: THREE.Mesh;
  private bandF: THREE.Mesh;
  private ringW: THREE.Mesh | null = null;
  private ringF: THREE.Mesh | null = null;
  private wm: THREE.MeshBasicMaterial;
  private fm: THREE.MeshBasicMaterial;
  name: string;

  constructor(
    public species: KaijuSpecies,
    hp: number,
  ) {
    this.name = species.name;
    this.hp = this.maxHp = hp;
    const asset = getMonsterAsset(species.key);
    const h = asset?.entry.height ?? species.height;
    let headFwd = h * 0.62,
      tailBack = h * 0.7,
      width = h * 0.5;
    if (asset) {
      const m = cloneSkinned(asset.gltf.scene);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const s = h / Math.max(0.01, box.max.y - box.min.y);
      m.scale.setScalar(s);
      m.position.y = -box.min.y * s;
      width = (box.max.x - box.min.x) * s;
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
        if (mesh.geometry.attributes.normal) mesh.geometry = smoothNormals(mesh.geometry);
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
      const S = (h / 15.2) * 0.62 * (species.rMul ?? 1);
      const list: [string, number][] = [
        ['Head', 3.2], ['Neck', 3.0], ['Torso', 3.8], ['Hips', 4.2], ['Body', 4.4], ['Tail1', 3.2], ['Tail2', 2.6], ['Tail3', 2.0], ['Tail4', 1.6], ['Tail5', 1.2],
        ['BackLowLeg.L', 1.9], ['BackLowLeg.R', 1.9], ['BackFoot.L', 2.1], ['BackFoot.R', 2.1], ['BackUpLeg.L', 2.6], ['BackUpLeg.R', 2.6],
        ['FrontLowLeg.L', 1.7], ['FrontLowLeg.R', 1.7], ['FrontFoot.L', 1.9], ['FrontFoot.R', 1.9],
      ];
      for (const [n, r] of list) {
        const o = find(n);
        if (o) this.bones.push({ o, r: r * S });
      }
      // 正面の向きを頭と尻尾の位置から判定し、頭と尻尾の先までの距離を測る
      const head = find('Head'),
        tail = find('Tail3'),
        tip = find('Tail5') || tail;
      if (head && tail) {
        const hp = head.getWorldPosition(new THREE.Vector3()),
          tp = tail.getWorldPosition(new THREE.Vector3());
        this.yawFix = -Math.atan2(hp.x - tp.x, hp.z - tp.z);
        const fx = Math.sin(-this.yawFix),
          fz = Math.cos(-this.yawFix);
        // モデルは原点にあるので、正面方向への射影がそのまま「体の中心から頭・尻尾の先までの距離」
        m.updateMatrixWorld(true);
        const hw = head.getWorldPosition(new THREE.Vector3()),
          tw = tip!.getWorldPosition(new THREE.Vector3());
        headFwd = Math.max(h * 0.3, hw.x * fx + hw.z * fz);
        tailBack = Math.max(h * 0.3, -(tw.x * fx + tw.z * fz));
        width = Math.min(width, h * 0.7);
      }
    } else {
      // GLBが無いときの代わり（簡易）
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x2c3a34, roughness: 0.8 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.17, h * 0.42, 6, 12), mat);
      body.rotation.x = Math.PI / 2;
      body.position.y = h * 0.5;
      g.add(body);
      this.model = g;
      this.mats.push(mat);
    }
    this.height = h;
    // 体の大きさから攻撃範囲を決める（ガラクタドン: 頭まで約15m・高さ24m が基準）
    const bodyLen = headFwd + tailBack;
    const biteR = clamp(h * 0.31, 5.5, 8.5);
    this.geo = {
      headFwd,
      tailBack,
      biteOff: headFwd * 0.84,
      biteR,
      stompR: clamp(Math.max(h * 0.5, bodyLen * 0.24), 8, 14),
      chLen: clamp(bodyLen * 0.95, 30, 50),
      chW: clamp(width * 0.95, 7, 12),
      tailOff: tailBack * 0.7,
      tailR: clamp(tailBack * 0.45, 6, 11),
      roarR0: clamp(h * 0.45, 7, 10),
      roarR1: clamp(h * 1.35, 20, 26),
      pounceR: clamp(h * 0.55, 6.5, 9),
      pounceMin: 16,
      pounceMax: 44,
    };
    const inner = new THREE.Group();
    inner.rotation.y = this.yawFix;
    inner.add(this.model);
    this.root.add(inner);
    // 予兆の床表示（赤い円・帯・輪。だんだん塗りつぶされる）
    this.wm = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.fm = new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.circleW = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.wm);
    this.circleF = new THREE.Mesh(this.circleW.geometry, this.fm);
    // 帯は手前の端を原点にした長方形（長さ方向に塗りつぶしていく）
    const bg = new THREE.PlaneGeometry(1, 1);
    bg.translate(0, 0.5, 0);
    this.bandW = new THREE.Mesh(bg, this.wm);
    this.bandF = new THREE.Mesh(bg, this.fm);
    for (const w of [this.circleW, this.circleF, this.bandW, this.bandF]) this.addFx(w);
    this.play('idle');
  }

  private addFx(w: THREE.Mesh) {
    w.visible = false;
    w.renderOrder = 5;
    this.fx.add(w);
  }

  atkName(a: KaijuAtk): string {
    return this.species.names?.[a] ?? KAIJU_ATK[a].name;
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
  /** アニメの frac の位置がちょうど sec 秒後に来る速さで再生 */
  playTimed(k: Clip, frac: number, sec: number) {
    const dur = this.actions[k]?.getClip().duration ?? 1;
    this.play(k, 0.2, (dur * frac) / Math.max(0.1, sec));
  }

  /** 攻撃 a の範囲（今の位置・向きで）。飛びかかりは着地点 leapTo を使う */
  zoneFor(a: KaijuAtk): Zone {
    const g = this.geo;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    const x = this.pos.x,
      z = this.pos.z;
    switch (a) {
      case 'bite':
        return { kind: 'circle', x: x + fx * g.biteOff, z: z + fz * g.biteOff, r: g.biteR };
      case 'stomp':
        return { kind: 'circle', x, z, r: g.stompR };
      case 'tail':
        return { kind: 'circle', x: x - fx * g.tailOff, z: z - fz * g.tailOff, r: g.tailR };
      case 'roar':
        return { kind: 'ring', x, z, r0: g.roarR0, r1: g.roarR1 };
      case 'pounce':
        return { kind: 'circle', x: this.leapTo.x, z: this.leapTo.y, r: g.pounceR };
      case 'charge':
        return { kind: 'band', x, z, fx, fz, len: g.chLen, w: g.chW, back: 4 };
    }
  }

  /** 点が範囲に入っているか（pad だけ広く判定） */
  static inZone(zn: Zone, px: number, pz: number, pad = 0): boolean {
    const dx = px - zn.x,
      dz = pz - zn.z;
    if (zn.kind === 'circle') return dx * dx + dz * dz < (zn.r + pad) ** 2;
    if (zn.kind === 'ring') {
      const d = Math.hypot(dx, dz);
      return d > zn.r0 - pad && d < zn.r1 + pad;
    }
    const along = dx * zn.fx + dz * zn.fz,
      side = -dx * zn.fz + dz * zn.fx;
    return along > -zn.back - pad && along < zn.len + pad && Math.abs(side) < zn.w / 2 + pad;
  }

  /** 範囲の中にいる人が一番早く外に出られる向き（範囲外なら null） */
  static escapeDir(zn: Zone, px: number, pz: number, pad = 2): { x: number; z: number } | null {
    if (!Kaiju.inZone(zn, px, pz, pad)) return null;
    const dx = px - zn.x,
      dz = pz - zn.z;
    const d = Math.hypot(dx, dz) || 1;
    if (zn.kind === 'circle') return { x: dx / d, z: dz / d };
    if (zn.kind === 'ring') {
      // 内側の安全地帯（足元）と外側の近い方へ
      return d - zn.r0 < zn.r1 - d ? { x: -dx / d, z: -dz / d } : { x: dx / d, z: dz / d };
    }
    const side = -dx * zn.fz + dz * zn.fx;
    const sd = side >= 0 ? 1 : -1;
    return { x: -zn.fz * sd, z: zn.fx * sd };
  }

  /** 予兆表示（k: 0〜1 の塗りつぶし具合） */
  showZone(zn: Zone, k: number) {
    this.hideWarn();
    // 歩道や縁石（約0.2m）より少し上に表示して、地面に埋もれて欠けないようにする
    const y = Math.max(this.pos.y, 0) + 0.32;
    const flat = (w: THREE.Mesh, x: number, z: number, yaw: number) => {
      w.visible = true;
      w.position.set(x, y, z);
      w.rotation.set(-Math.PI / 2, 0, yaw);
    };
    this.fm.opacity = 0.45;
    if (zn.kind === 'circle') {
      flat(this.circleW, zn.x, zn.z, 0);
      flat(this.circleF, zn.x, zn.z, 0);
      this.circleW.scale.set(zn.r, zn.r, 1);
      this.circleF.scale.set(zn.r * k, zn.r * k, 1);
    } else if (zn.kind === 'band') {
      // 帯の手前の端から先に向かって伸びる長方形
      const yaw = Math.atan2(zn.fx, zn.fz);
      const sx = zn.x - zn.fx * zn.back,
        sz = zn.z - zn.fz * zn.back;
      const L = zn.len + zn.back;
      // PlaneGeometry の +y がワールドの「正面」になるよう回転（-π/2 で寝かせると +y → -z）
      flat(this.bandW, sx, sz, yaw + Math.PI);
      flat(this.bandF, sx, sz, yaw + Math.PI);
      this.bandW.scale.set(zn.w, L, 1);
      this.bandF.scale.set(zn.w, L * k, 1);
    } else {
      // 輪: 内側の半径の比ごとに形を作る（同じ怪獣なら最初の1回だけ）
      if (!this.ringW) {
        const rg = new THREE.RingGeometry(zn.r0 / zn.r1, 1, 64, 1);
        this.ringW = new THREE.Mesh(rg, this.wm);
        this.ringF = new THREE.Mesh(rg, this.fm);
        this.addFx(this.ringW);
        this.addFx(this.ringF);
      }
      flat(this.ringW, zn.x, zn.z, 0);
      flat(this.ringF!, zn.x, zn.z, 0);
      this.ringW.scale.set(zn.r1, zn.r1, 1);
      this.ringF!.scale.set(zn.r1, zn.r1, 1);
      // 輪は大きさを変えず、だんだん濃くする
      this.fm.opacity = 0.08 + 0.55 * k;
    }
  }
  hideWarn() {
    for (const w of this.fx.children) w.visible = false;
  }

  /** 見た目の更新（位置・アニメ・被弾フラッシュ・当たり判定の球） */
  update(dt: number) {
    this.root.position.copy(this.pos);
    this.root.position.y += this.hop;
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
      if (!this.spheres.length) this.spheres.push({ c: new THREE.Vector3(), r: this.height * 0.25 });
      this.spheres[0].c.set(this.pos.x, this.pos.y + this.height * 0.45 + this.hop, this.pos.z);
    }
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
    this.fx.removeFromParent();
    this.mixer?.stopAllAction();
  }
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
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
