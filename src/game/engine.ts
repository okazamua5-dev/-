import * as THREE from 'three';
import { World } from './builder';
import { buildHomeCenter } from './homecenter';
import { buildCity, CITY } from './city';
import { makeRig, setHeld, pose, Rig, PoseState } from './character';
import { itemTemplate } from './props';
import { ITEMS, WEAPONS, HEALS, COOKIES, COOKIE_BOX, CHARS, MATCH, MAX_PLAYERS, BR_PLAYERS, KAIJU_PLAYERS, KAIJU_HP_PER_PLAYER, MINORI, NEKO, ItemDef, CharDef, RangedDef } from './data';
import { Kaiju, KAIJU_ATK, kaijuSpecies, type KaijuAtk, type KaijuSpecies, type Zone } from './kaiju';
import { RNG, clamp, angDiff } from './util';
import { makeSkyEnv } from './textures';
import { loadAssets, ensureMonster } from './assets';
import { addToCollection } from './collection';
import { updatePropLod, placedBuildings } from './glbprops';

export interface ItemInst {
  def: ItemDef;
  dur: number;
}
interface Pickup {
  kind: 'item' | 'coin';
  def?: ItemDef;
  dur?: number;
  value: number;
  pos: THREE.Vector3;
  obj: THREE.Object3D | null;
  taken: boolean;
  shelf: boolean;
  yaw: number;
  born: number;
  lift: number;
}
export interface Fighter {
  id: number;
  name: string;
  char: CharDef;
  isPlayer: boolean;
  pos: THREE.Vector3;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  coins: number;
  coinAcc: number;
  alive: boolean;
  inv: ItemInst[];
  slotMax: number;
  eq: number;
  rig: Rig;
  onGround: boolean;
  atkT: number;
  atkDur: number;
  atkKind: 'swing' | 'special' | 'spin' | 'punch' | 'shake' | 'side';
  atkHit: number;
  atkSpecial: boolean;
  spCd: number;
  skillCd: number;
  skillT: number;
  toggle: boolean;
  dotT: number;
  dotDps: number;
  dotSrc: Fighter | null;
  slowT: number;
  /** 琵琶湖クッキーの移動速度アップ: 残り秒数と上がる割合 */
  spdT: number;
  spdK: number;
  /** 琵琶湖クッキーの箱が当たった: 移動速度ダウンの残り秒数と倍率 */
  boxSlowT: number;
  boxSlowK: number;
  /** 柔軟剤が当たった: 防御力ダウンの残り秒数と割合 */
  defT: number;
  defK: number;
  pend: { src: Fighter; t: number } | null;
  hitT: number;
  /** 被ダメージモーション: 押された向き（キャラから見た左右・前後）と強さ */
  hitX: number;
  hitZ: number;
  hitPow: number;
  deadT: number;
  phase: number;
  speed: number;
  skillAnim: number;
  elimAt: number;
  killedBy: string;
  /** 怪獣に与えたダメージ（怪獣討伐モードの順位） */
  kdmg: number;
  nameplate: THREE.Sprite | null;
  plateKey: string;
  contactCd: Map<number, number>;
  guardT: number;
  // AI
  ai: {
    tx: number; tz: number; wait: number; stuckT: number; lastX: number; lastZ: number; sideDir: number; mode: string; wantItems: number; jumpT: number; thinkT: number; target: Fighter | null; atkCd: number;
    /** 壁よけ中の進む向きと残り時間 */
    avoidX: number; avoidZ: number; avoidT: number;
    /** 連続で引っかかった回数 */
    stuckN: number;
    /** 目的地をあきらめて別の方向へ向かう残り時間と行き先 */
    giveT: number; gx: number; gz: number;
  };
}

/** 飛んでいる弾（遠距離型日用品） */
interface Projectile {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dmg: number;
  src: Fighter;
  r: RangedDef;
  life: number;
  dist: number;
  hit: Set<number>;
  back: boolean;
  t: number;
  /** カーブする投げ物: ベジェ曲線 p0→p1→p2 を dur 秒で飛ぶ */
  bz?: { p0: THREE.Vector3; p1: THREE.Vector3; p2: THREE.Vector3; t: number; dur: number };
  def: ItemDef;
}
/** 着弾エフェクト */
interface Fx {
  obj: THREE.Mesh;
  t: number;
  dur: number;
  grow: number;
}
export type GameMode = 'normal' | 'br100' | 'kaiju' | 'trial';
/** 消費して使うアイテム（回復・琵琶湖クッキー） */
const isFood = (d: ItemDef) => !!(d.heal || d.speedBuff);
/** 噴き出すしぶき（見た目だけ） */
interface Drop {
  m: THREE.Mesh;
  v: THREE.Vector3;
  life: number;
}
export interface HudState {
  phase: 'prep' | 'main' | 'ended';
  timeLeft: number;
  hp: number;
  maxHp: number;
  coins: number;
  slotMax: number;
  inv: { name: string; attr: string; type: string; dur: number; maxDur: number; atk: number; special: string; heal: number; buff: number; model: string; color: number; ranged: boolean }[];
  eq: number;
  skillName: string;
  skillState: string;
  skillReady: boolean;
  skillFrac: number;
  spFrac: number;
  toggle: boolean;
  alive: boolean;
  aliveCount: number;
  total: number;
  ranking: { name: string; coins: number; alive: boolean; me: boolean }[];
  feed: { t: number; msg: string; cls: string }[];
  prompt: string;
  hurt: number;
  specName: string;
  spectating: string;
  freeCam: boolean;
  px: number;
  pz: number;
  yaw: number;
  dots: { x: number; z: number; e: boolean; c: boolean }[];
  shop: { id: number; name: string; price: number; heal: number; desc: string; model: string; color: number }[];
  winner: string;
  place: number;
  inWater: boolean;
  locked: boolean;
  loading: string;
  mode: GameMode;
  /** 遠距離型を持っている */
  ranged: boolean;
  /** 弾が当たった表示 */
  hitMark: number;
  /** 怪獣討伐モード: 怪獣の状態 */
  boss: { name: string; hp: number; maxHp: number; x: number; z: number; enraged: boolean; warn: string } | null;
  /** 怪獣討伐モードの結果 */
  result: '' | 'win' | 'lose';
  /** 移動速度アップなどの効果 */
  buffs: { icon: string; label: string; t: number; good: boolean }[];
  /** 試遊モードのアイテム名 */
  trialName: string;
}

// ===== CPUの強さ調整 =====
const CPU_DMG_TO_PLAYER = 0.55; // CPU→プレイヤーへのダメージ倍率
const PLAYER_IFRAME = 0.55; // プレイヤーが被弾した後の無敵時間(秒)
const CPU_ATK_CD = [1.1, 0.9]; // CPU攻撃間隔 = 1.1〜2.0秒
const CPU_REACT = [0.55, 0.5]; // 接近してから最初の攻撃までの反応時間 = 0.55〜1.05秒
const CPU_SPECIAL_RATE = 0.12; // CPUが必殺技を使う確率
const CPU_CHASE_SPEED = 5.0; // CPUの追跡速度(プレイヤー歩き5.4/ダッシュ8.2)
const MAX_CPU_ON_PLAYER = 2; // 同時にプレイヤーを狙うCPUの上限
const CPU_RANGED_CD = [0.7, 0.9]; // CPUの遠距離攻撃の追加間隔 = 0.7〜1.6秒
const CPU_AIM_ERR = 0.07; // CPUの狙いのブレ(ラジアン)
const gkey = (ix: number, iz: number) => (ix + 2048) * 4096 + (iz + 2048);
const nearBuf: Fighter[] = [];
const R = 0.34;
const HGT = 1.75;
const STEP = 0.5;
const G = 24;

/** 新東京は一度作ったら使い回す（試遊モードから本編へ移っても作り直さない） */
let trialCity: World | null = null;

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(65, 1, 0.12, 1100);
  sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  hemi = new THREE.HemisphereLight(0xdfeaff, 0x6a655a, 0.55);
  world!: World;
  hc!: World;
  city!: World;
  fighters: Fighter[] = [];
  player!: Fighter;
  phase: 'prep' | 'main' | 'ended' = 'prep';
  tLeft = MATCH.prep;
  pickups: Pickup[] = [];
  keys = new Set<string>();
  touchMX = 0;
  touchMZ = 0;
  touchSprint = false;
  mouseDX = 0;
  mouseDY = 0;
  camYaw = 0;
  camPitch = 0.25;
  camDist = 4.4;
  camSmoothY = 0;
  clock = 0;
  feed: { t: number; msg: string; cls: string }[] = [];
  hurtFlash = 0;
  shake = 0;
  ghost = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.3, free: false, target: 0 };
  winner = '';
  place = 0;
  raf = 0;
  last = 0;
  hudT = 0;
  rng = new RNG((Math.random() * 1e9) | 0);
  locked = false;
  env!: THREE.Texture;
  onHud: (h: HudState) => void;
  disposed = false;
  attackHeld = false;
  mouseAttack = false;
  loading = '';
  /** true なら読み込み後すぐに準備フェーズをスキップ */
  autoSkipPrep = false;
  projs: Projectile[] = [];
  fxs: Fx[] = [];
  projGroup = new THREE.Group();
  hitMark = 0;
  /** ファイターの空間グリッド（4mマス）。毎フレーム作り直し、近くの相手だけ調べる */
  fgrid = new Map<number, Fighter[]>();
  frameNo = 0;
  /** 自動画質（重いときは描画解像度を下げる） */
  maxRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  curRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  perfAcc = 0;
  perfN = 0;
  audio: AudioContext | null = null;
  fighterId = 0;
  /** 怪獣討伐モードの怪獣 */
  kaiju: Kaiju | null = null;
  /** 怪獣討伐モードで出てくる怪獣の種類 */
  species: KaijuSpecies;
  result: '' | 'win' | 'lose' = '';
  /** 攻撃ごとの通し番号（CPUがよけるかどうかの抽選に使う） */
  kaijuSerial = 0;

  constructor(
    public canvas: HTMLCanvasElement,
    public charId: string,
    onHud: (h: HudState) => void,
    public totalPlayers = 8,
    public mode: GameMode = 'normal',
    kaijuKey = 'random',
    public trialDef: ItemDef | null = null,
  ) {
    this.onHud = onHud;
    this.species = kaijuSpecies(kaijuKey);
    this.totalPlayers = mode === 'trial' ? 4 : mode === 'br100' ? BR_PLAYERS : mode === 'kaiju' ? KAIJU_PLAYERS : Math.max(2, Math.min(MAX_PLAYERS, Math.round(totalPlayers) || 8));
    this.scene.add(this.projGroup);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.env = makeSkyEnv(this.renderer);
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.75;
    this.scene.background = this.env;
    this.scene.backgroundBlurriness = 0.05;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -42;
    sc.right = 42;
    sc.top = 42;
    sc.bottom = -42;
    sc.near = 1;
    sc.far = 160;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 非同期でワールドを生成 */
  async init() {
    const tick = () => new Promise((r) => setTimeout(r, 30));
    this.loading = '3Dモデルを読み込み中…';
    this.emitHud();
    await loadAssets((d, t) => {
      this.loading = `3Dモデルを読み込み中… ${d}/${t}`;
      this.emitHud();
    });
    if (this.mode === 'trial') {
      await this.initTrial();
      return;
    }
    if (this.mode === 'kaiju') {
      this.loading = `${this.species.name}を呼び出し中…`;
      this.emitHud();
      await ensureMonster(this.species.key);
    }
    this.loading = 'ホームセンターを生成中…';
    this.emitHud();
    await tick();
    this.hc = buildHomeCenter(this.rng);
    this.loading = '新東京を建設中…';
    this.emitHud();
    await tick();
    // 試遊モードで作った街があれば使い回す
    this.city = trialCity ?? (trialCity = buildCity());
    this.loading = 'キャラクターを準備中…';
    this.emitHud();
    await tick();
    // ファイター生成
    const pc = CHARS.find((c) => c.id === this.charId) || CHARS[0];
    this.player = this.makeFighter(pc, 'あなた', true);
    const others = CHARS.slice();
    for (let i = 0; i < this.totalPlayers - 1; i++) {
      const c = others[(i + 1 + this.rng.int(0, 2)) % others.length];
      this.makeFighter(c, `CPU${i + 1}・${c.short}`, false);
      if (i % 12 === 11) {
        this.loading = `キャラクターを準備中… ${i + 2}/${this.totalPlayers}`;
        this.onHud({ ...this.emptyHud(), loading: this.loading });
        await tick();
      }
    }
    this.scene.add(this.hc.group);
    this.world = this.hc;
    this.setupWorldLighting();
    this.fighters.forEach((f, i) => {
      const s = this.hc.starts[i % this.hc.starts.length];
      const lap = Math.floor(i / this.hc.starts.length);
      f.pos.set(s.x + (lap % 2) * 1.0, s.y, s.z - lap * 1.3);
      f.yaw = Math.PI;
    });
    this.camYaw = Math.PI;
    this.populatePickups(this.hc, 'hc');
    // 全アイテムのテンプレートは遅延生成
    this.loading = '';
    if (this.autoSkipPrep) this.skipPrep();
    else this.addFeed('ホームセンターに到着！ 3分以内に日用品を集めよう。P：準備をスキップ', 'info');
    this.startLoop();
  }

  startLoop() {
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const raw = (t - this.last) / 1000;
      const dt = Math.min(0.05, raw);
      this.last = t;
      this.step(dt);
      this.renderer.render(this.scene, this.camera);
      this.adaptQuality(raw);
    };
    this.raf = requestAnimationFrame(loop);
  }

  // ====== 図鑑の試遊モード ======
  trialRefill = 0;
  /** 練習相手が左右に歩く基準位置 */
  trialAnchors = new Map<number, { x: number; z: number; dx: number; dz: number; side: number }>();
  async initTrial() {
    const tick = () => new Promise((r) => setTimeout(r, 30));
    this.loading = '試遊ステージを準備中…';
    this.emitHud();
    await tick();
    this.city = trialCity ?? (trialCity = buildCity());
    this.hc = this.city;
    const pc = CHARS.find((c) => c.id === this.charId) || CHARS[0];
    this.player = this.makeFighter(pc, 'あなた', true);
    for (let i = 0; i < 3; i++) {
      const c = CHARS[(CHARS.indexOf(pc) + 1 + i) % CHARS.length];
      const f = this.makeFighter(c, `練習相手${i + 1}`, false);
      f.coins = 0;
    }
    this.scene.add(this.city.group);
    this.world = this.city;
    this.setupWorldLighting();
    // スタート地点から一番ひらけた向きを選んで、練習相手をその先に並べる
    const s = this.city.starts[0];
    const p = this.player;
    p.pos.set(s.x, 0.2, s.z);
    let bestYaw = 0,
      bestD = -1;
    for (let k = 0; k < 16; k++) {
      const yaw = (k / 16) * Math.PI * 2;
      const d = this.world.raycast(new THREE.Vector3(s.x, 1.2, s.z), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 30);
      if (d > bestD + 0.5) {
        bestD = d;
        bestYaw = yaw;
      }
    }
    const fx = Math.sin(bestYaw),
      fz = Math.cos(bestYaw);
    const far = Math.min(16, Math.max(7, bestD - 3));
    const spots = [
      [far * 0.45, -2.2],
      [far * 0.7, 2.2],
      [far, 0],
    ];
    this.fighters.slice(1).forEach((f, i) => {
      const [fw, sd] = spots[i];
      const x = s.x + fx * fw + fz * sd,
        z = s.z + fz * fw - fx * sd;
      f.pos.set(x, 0.2, z);
      f.yaw = bestYaw + Math.PI;
      this.trialAnchors.set(f.id, { x, z, dx: fz, dz: -fx, side: i % 2 ? 1 : -1 });
    });
    p.yaw = bestYaw;
    this.camYaw = bestYaw;
    this.phase = 'main';
    this.tLeft = 0;
    this.trialGive();
    const d = this.trialDef;
    this.addFeed(`🧪 試遊モード：${d ? d.name : '素手'}`, 'info');
    this.addFeed(d?.weapon ? '試遊モードでは凶器を握ってもアウトになりません。' : '練習相手はやられてもすぐ復活します。', 'info');
    this.loading = '';
    this.startLoop();
  }
  /** 試遊するアイテムを持たせる（使い切ったら少し待って補充） */
  trialGive() {
    const d = this.trialDef;
    const p = this.player;
    if (!d || !p) return;
    if (p.inv.length >= p.slotMax) p.inv.pop();
    p.inv.push({ def: d, dur: d.maxDur });
    if (d.heal) p.hp = Math.max(1, Math.round(p.maxHp * 0.4));
    if (!isFood(d)) {
      p.eq = p.inv.length - 1;
      this.refreshHeld(p);
    }
  }
  trialTick(dt: number) {
    const d = this.trialDef;
    if (d && !this.player.inv.some((i) => i.def === d)) {
      this.trialRefill += dt;
      if (this.trialRefill > 1.2) {
        this.trialRefill = 0;
        this.trialGive();
      }
    }
    // 練習相手は左右に行ったり来たりするだけ（攻撃してこない）
    for (const f of this.fighters) {
      if (f.isPlayer) continue;
      const a = this.trialAnchors.get(f.id);
      if (!a) continue;
      const tx = a.x + a.dx * a.side * 2.6,
        tz = a.z + a.dz * a.side * 2.6;
      const dx = tx - f.pos.x,
        dz = tz - f.pos.z;
      const dd = Math.hypot(dx, dz);
      if (dd < 0.3) a.side = -a.side;
      this.moveFighter(f, dx / (dd || 1), dz / (dd || 1), 1.6, dt, false);
      const p = this.player;
      f.yaw += angDiff(f.yaw, Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z)) * Math.min(1, dt * 4);
      f.ai.atkCd = 99;
    }
  }

  /** 1秒ごとの平均フレーム時間を見て描画解像度を自動調整（重い端末でもなめらかに） */
  adaptQuality(raw: number) {
    if (raw <= 0 || raw > 0.5 || document.hidden) return;
    this.perfAcc += raw;
    this.perfN++;
    if (this.perfAcc < 1) return;
    const avg = this.perfAcc / this.perfN;
    this.perfAcc = 0;
    this.perfN = 0;
    let r = this.curRatio;
    if (avg > 1 / 45) r = Math.max(0.6, r - 0.15);
    else if (avg < 1 / 57 && r < this.maxRatio) r = Math.min(this.maxRatio, r + 0.1);
    if (Math.abs(r - this.curRatio) > 0.01) {
      this.curRatio = r;
      this.renderer.setPixelRatio(r);
      this.resize();
    }
  }

  setupWorldLighting() {
    if (this.world === this.hc) {
      this.scene.fog = new THREE.Fog(0xd8d6d0, 60, 160);
      this.sun.intensity = 2.0;
      this.hemi.intensity = 0.7;
    } else {
      this.scene.fog = new THREE.Fog(0xc4d6e8, 150, 900);
      this.sun.intensity = 2.8;
      this.hemi.intensity = 0.5;
    }
  }

  makeFighter(def: CharDef, name: string, isPlayer: boolean): Fighter {
    const rig = makeRig(def);
    this.scene.add(rig.root);
    const f: Fighter = {
      id: this.fighterId++,
      name,
      char: def,
      isPlayer,
      pos: new THREE.Vector3(),
      vy: 0,
      yaw: 0,
      hp: MATCH.maxHp,
      maxHp: MATCH.maxHp,
      coins: 0,
      coinAcc: 0,
      alive: true,
      inv: [],
      slotMax: def.slots,
      eq: -1,
      rig,
      onGround: true,
      atkT: 0,
      atkDur: 0.6,
      atkKind: 'swing',
      atkHit: 0,
      atkSpecial: false,
      spCd: 0,
      skillCd: 0,
      skillT: 0,
      toggle: false,
      dotT: 0,
      dotDps: 0,
      dotSrc: null,
      slowT: 0,
      spdT: 0,
      spdK: 0,
      boxSlowT: 0,
      boxSlowK: 1,
      defT: 0,
      defK: 0,
      pend: null,
      hitT: 0,
      hitX: 0,
      hitZ: -1,
      hitPow: 0,
      deadT: 0,
      phase: 0,
      speed: 0,
      skillAnim: 0,
      elimAt: 0,
      killedBy: '',
      kdmg: 0,
      nameplate: null,
      plateKey: '',
      contactCd: new Map(),
      guardT: 0,
      ai: { tx: 0, tz: 0, wait: 0, stuckT: 0, lastX: 0, lastZ: 0, sideDir: 1, mode: 'wander', wantItems: this.rng.int(3, def.slots - 3), jumpT: 0, thinkT: 0, target: null, atkCd: 0, avoidX: 0, avoidZ: 0, avoidT: 0, stuckN: 0, giveT: 0, gx: 0, gz: 0 },
    };
    if (!isPlayer) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(document.createElement('canvas')), transparent: true, depthWrite: false }));
      sp.scale.set(1.8, 0.45, 1);
      sp.position.y = def.height + 0.5;
      rig.root.add(sp);
      f.nameplate = sp;
    }
    this.fighters.push(f);
    return f;
  }

  updatePlate(f: Fighter) {
    if (!f.nameplate) return;
    const icons = `${f.spdT > 0 ? '💨' : ''}${f.boxSlowT > 0 ? '🐢' : ''}${f.defT > 0 ? '🧴' : ''}`;
    const key = `${Math.ceil(f.hp / 5)}|${f.coins}|${f.alive}|${icons}`;
    if (key === f.plateKey) return;
    f.plateKey = key;
    const mat = f.nameplate.material as THREE.SpriteMaterial;
    const c = (mat.map as THREE.CanvasTexture).image as HTMLCanvasElement;
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff';
    g.font = 'bold 20px sans-serif';
    g.textAlign = 'center';
    g.fillText(this.mode === 'trial' ? `${icons}${f.name}` : `${icons}${f.name.slice(0, 14)}  🪙${f.coins}`, 128, 24);
    g.fillStyle = '#333';
    g.fillRect(12, 38, 232, 16);
    g.fillStyle = f.hp > 50 ? '#3adc5a' : f.hp > 25 ? '#f0c020' : '#e03030';
    g.fillRect(12, 38, (232 * Math.max(0, f.hp)) / f.maxHp, 16);
    (mat.map as THREE.CanvasTexture).needsUpdate = true;
  }

  // ====== ピックアップ ======
  populatePickups(w: World, kind: 'hc' | 'city') {
    this.pickups = this.pickups.filter((p) => {
      if (p.obj) this.scene.remove(p.obj);
      return false;
    });
    const rng = this.rng;
    const spawns = rng.shuffle(w.spawns.slice());
    const cap = kind === 'hc' ? 780 : 380;
    for (const s of spawns.slice(0, cap)) {
      if (kind === 'city' && !rng.chance(0.9)) continue;
      const weapon = rng.chance(kind === 'hc' ? 0.07 : 0.09);
      // エリアで拾う限定のクッキーと箱。ふつうのクッキーほど出やすい
      const field = !weapon && rng.chance(0.03);
      const k = field ? rng.pick([0, 0, 0, 0, 1, 1, 2, 3, 3, 3]) : -1;
      const def = weapon ? rng.pick(WEAPONS) : k === 3 ? COOKIE_BOX : k >= 0 ? COOKIES[k] : rng.pick(ITEMS);
      this.pickups.push({ kind: 'item', def, dur: def.maxDur, value: 0, pos: new THREE.Vector3(s.x, s.y, s.z), obj: null, taken: false, shelf: s.kind === 'shelf', yaw: rng.range(0, 6.28), born: 0, lift: 0 });
    }
    if (kind === 'city') {
      const coins = rng.shuffle(w.coinSpots.slice()).slice(0, 360 + Math.max(0, this.fighters.length - 8) * 8);
      for (const c of coins) {
        const v = rng.pick([1, 1, 1, 1, 1, 2, 2, 3, 5]);
        this.pickups.push({ kind: 'coin', value: v, pos: new THREE.Vector3(c.x, c.y + 0.5, c.z), obj: null, taken: false, shelf: false, yaw: 0, born: 0, lift: 0 });
      }
    }
  }

  markGeo = new THREE.OctahedronGeometry(0.045);
  markMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.9, depthWrite: false });
  coinMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.25, metalness: 1, emissive: new THREE.Color(0xc89010), emissiveIntensity: 0.35 });
  coinGeo = (() => {
    const g = new THREE.CylinderGeometry(0.26, 0.26, 0.06, 28);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  coinFace = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f6d050';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#a87010';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(64, 64, 52, 0, 6.3);
    g.stroke();
    g.fillStyle = '#a87010';
    g.font = 'bold 84px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('T', 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.9, emissive: new THREE.Color(0xb07810), emissiveIntensity: 0.3 });
  })();

  makePickupObj(p: Pickup): THREE.Object3D {
    const root = new THREE.Group();
    if (p.kind === 'coin') {
      const m = new THREE.Mesh(this.coinGeo, [this.coinMat, this.coinFace, this.coinFace] as unknown as THREE.Material);
      const s = 1 + Math.min(1, (p.value - 1) * 0.15);
      m.scale.setScalar(s);
      root.add(m);
      if (p.value >= 3) {
        const m2 = m.clone();
        m2.position.set(0.18, -0.12, 0.1);
        m2.rotation.y = 0.8;
        root.add(m2);
      }
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 20), new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -0.4;
      root.add(halo);
    } else {
      const t = itemTemplate(p.def!);
      const inst = t.clone();
      inst.traverse((o) => {
        o.castShadow = false;
      });
      const ud = t.userData as { height: number; minX: number; minY: number; width: number };
      const wrap = new THREE.Group();
      let sc = 1;
      if (p.shelf && ud.height > 0.9) sc = 0.9 / ud.height;
      inst.scale.multiplyScalar(sc);
      if (ud.height > 0.5) {
        wrap.rotation.z = Math.PI / 2;
        p.lift = -ud.minX * sc;
        wrap.add(inst);
      } else {
        wrap.add(inst);
        p.lift = -ud.minY * sc;
      }
      root.add(wrap);
      const mk = new THREE.Mesh(this.markGeo, this.markMat);
      mk.position.y = (p.shelf ? 0.3 : 0.5) - p.lift;
      mk.scale.set(1, 1.6, 1);
      root.add(mk);
      if (!p.shelf) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.42, 24), new THREE.MeshBasicMaterial({ color: p.def!.weapon ? 0xffffff : 0x70d0ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        root.add(ring);
        (root.userData as { ring: THREE.Object3D }).ring = ring;
      }
    }
    return root;
  }

  updatePickups(dt: number, fine: boolean) {
    const px = this.camFocus().x,
      pz = this.camFocus().z;
    let made = 0;
    for (const p of this.pickups) {
      if (p.taken) continue;
      const dx = p.pos.x - px,
        dz = p.pos.z - pz;
      const near = dx * dx + dz * dz < 55 * 55;
      if (near && !p.obj && made < 14 && fine) {
        p.obj = this.makePickupObj(p);
        this.scene.add(p.obj);
        made++;
      }
      if (p.obj) {
        p.obj.visible = near;
        if (!near) {
          this.scene.remove(p.obj);
          p.obj = null;
          continue;
        }
        if (p.kind === 'coin') {
          p.obj.position.set(p.pos.x, p.pos.y + Math.sin(this.clock * 2.5 + p.pos.x) * 0.08, p.pos.z);
          p.obj.rotation.y = this.clock * 2.2 + p.pos.z;
        } else {
          p.obj.position.set(p.pos.x, p.pos.y + p.lift + (p.shelf ? 0.0 : 0.0), p.pos.z);
          p.obj.rotation.y = p.yaw + (p.shelf ? 0 : 0);
        }
      }
    }
    void dt;
  }

  camFocus() {
    return this.player.alive || !this.ghost.free ? (this.player.alive ? this.player.pos : this.spectateTarget()?.pos || this.player.pos) : this.ghost.pos;
  }
  spectateTarget(): Fighter | null {
    const alive = this.fighters.filter((f) => f.alive && !f.isPlayer);
    if (!alive.length) return null;
    return alive[((this.ghost.target % alive.length) + alive.length) % alive.length];
  }

  dropCoins(pos: THREE.Vector3, value: number) {
    if (value <= 0) return;
    // 複数の山に分割
    let rest = value;
    while (rest > 0) {
      const v = Math.min(rest, rest > 20 ? 10 : rest > 8 ? 5 : rest);
      rest -= v;
      const a = this.rng.range(0, 6.28),
        r = this.rng.range(0.3, 1.8);
      const x = pos.x + Math.cos(a) * r,
        z = pos.z + Math.sin(a) * r;
      const y = Math.max(this.world.groundAt(x, z, pos.y + 0.5, 1.0), pos.y - 0.1) + 0.5;
      this.pickups.push({ kind: 'coin', value: v, pos: new THREE.Vector3(x, y, z), obj: null, taken: false, shelf: false, yaw: 0, born: this.clock, lift: 0 });
    }
  }

  // ====== 戦闘 ======
  held(f: Fighter): ItemInst | null {
    return f.eq >= 0 && f.eq < f.inv.length ? f.inv[f.eq] : null;
  }
  addFeed(msg: string, cls = '') {
    this.feed.push({ t: this.clock, msg, cls });
    if (this.feed.length > 7) this.feed.shift();
  }
  beep(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.04) {
    try {
      if (!this.audio) this.audio = new AudioContext();
      const a = this.audio;
      const o = a.createOscillator(),
        g = a.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      o.connect(g);
      g.connect(a.destination);
      o.start();
      o.stop(a.currentTime + dur);
    } catch {
      /* noop */
    }
  }

  equip(f: Fighter, slot: number) {
    if (!f.alive) return;
    if (slot < 0 || slot >= f.inv.length) {
      f.eq = -1;
      this.refreshHeld(f);
      return;
    }
    const it = f.inv[slot];
    if (this.phase === 'prep') {
      if (f.isPlayer) this.addFeed('準備フェーズでは道具を握れません。', 'warn');
      return;
    }
    if (it.def.heal) {
      // 回復アイテム: 使用して消費
      f.hp = Math.min(f.maxHp, f.hp + it.def.heal);
      f.inv.splice(slot, 1);
      if (f.eq >= f.inv.length) f.eq = -1;
      if (f.eq > slot) f.eq--;
      this.refreshHeld(f);
      if (f.isPlayer) {
        this.addFeed(`${it.def.name}を使った！ HP+${it.def.heal}`, 'good');
        this.beep(880, 0.15, 'sine', 0.06);
      }
      return;
    }
    if (it.def.speedBuff) {
      // 琵琶湖クッキー: 食べると一定時間 移動速度アップ。強い方を残して時間はリセット
      const b = it.def.speedBuff;
      if (f.spdT <= 0 || b.k >= f.spdK) f.spdK = b.k;
      f.spdT = b.dur;
      f.inv.splice(slot, 1);
      if (f.eq >= f.inv.length) f.eq = -1;
      if (f.eq > slot) f.eq--;
      this.refreshHeld(f);
      this.addFx(new THREE.Vector3(f.pos.x, f.pos.y + 1, f.pos.z), 0xffd890, 0.3, 3, 0.4);
      if (f.isPlayer) {
        this.addFeed(`🍪 ${it.def.name}を食べた！ ${b.dur}秒間 移動速度+${Math.round(b.k * 100)}%`, 'good');
        this.beep(990, 0.12, 'triangle', 0.06);
        this.beep(1320, 0.18, 'sine', 0.04);
      }
      return;
    }
    f.eq = slot;
    this.refreshHeld(f);
    if (it.def.weapon && this.phase === 'main' && this.mode !== 'trial') {
      // 凶器を握った瞬間に即アウト
      this.addFeed(`${f.name}は凶器「${it.def.name}」を握った！ 即アウト！`, 'bad');
      this.eliminate(f, null, '凶器を使用');
    }
  }
  refreshHeld(f: Fighter) {
    const it = this.held(f);
    if (!it) {
      setHeld(f.rig, null);
      return;
    }
    const t = itemTemplate(it.def);
    const inst = t.clone();
    inst.traverse((o) => (o.castShadow = true));
    setHeld(f.rig, inst, (t.userData as { grip: number }).grip);
  }

  /** 遠距離型を持っているときは銃口（+Z）を狙う方向に向ける */
  aimHeld(f: Fighter, obj: THREE.Object3D, def: ItemDef) {
    const parent = obj.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    let pitch = 0;
    if (f.isPlayer && f.alive) pitch = clamp(-this.camera.getWorldDirection(new THREE.Vector3()).y, -0.6, 0.6) * 0.8;
    const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, f.yaw, 0, 'YXZ'));
    obj.quaternion.copy(pq.invert().multiply(want));
    const grip = (itemTemplate(def).userData as { grip: number }).grip;
    obj.position.set(0, -grip, 0).applyQuaternion(obj.quaternion);
  }

  /** 振り終わったらボトルの口を前に向けて中身を噴き出す */
  sprayHeld(f: Fighter, obj: THREE.Object3D, def: ItemDef, dt: number) {
    const ud = itemTemplate(def).userData as { grip: number; height: number; maxY: number };
    const u = f.atkKind === 'shake' ? f.atkT : 0;
    if (u < 0.5 || u > 0.92) {
      obj.quaternion.identity();
      obj.position.set(0, -ud.grip, 0);
      return;
    }
    const parent = obj.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    // ボトルの上(+Y)を、向いている方向の少し上へ。小刻みに震わせる
    const jit = Math.sin(this.clock * 70) * 0.05;
    const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.1 + jit, f.yaw + jit * 0.6, 0, 'YXZ'));
    obj.quaternion.copy(pq.invert().multiply(want));
    obj.position.set(0, -ud.grip, 0).applyQuaternion(obj.quaternion);
    // しぶき（見た目だけ。遠くの人のぶんは出さない）
    const c = this.camera.position;
    if ((f.pos.x - c.x) ** 2 + (f.pos.z - c.z) ** 2 > 50 * 50) return;
    obj.updateWorldMatrix(true, false);
    const tip = new THREE.Vector3(0, ud.maxY / def.scale, 0).applyMatrix4(obj.matrixWorld);
    const dir = new THREE.Vector3(0, 1, 0).transformDirection(obj.matrixWorld);
    const n = Math.min(6, Math.ceil(dt * 160));
    const mat = def.defDown ? this.softMat : this.waterMat;
    for (let i = 0; i < n; i++) {
      if (this.drops.length > 260) break;
      const m = new THREE.Mesh(this.dropGeo, mat);
      m.position.copy(tip);
      const v = dir
        .clone()
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.28, (Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.28))
        .normalize()
        .multiplyScalar((f.atkSpecial ? 12 : 9) + Math.random() * 3);
      m.scale.setScalar(0.7 + Math.random() * 0.8);
      this.projGroup.add(m);
      this.drops.push({ m, v, life: 0.35 + Math.random() * 0.25 });
    }
  }
  drops: Drop[] = [];
  dropGeo = new THREE.SphereGeometry(0.035, 6, 4);
  waterMat = new THREE.MeshStandardMaterial({ color: 0x9adcff, roughness: 0.05, transparent: true, opacity: 0.75, depthWrite: false });
  softMat = new THREE.MeshStandardMaterial({ color: 0xf6b0dc, roughness: 0.2, transparent: true, opacity: 0.8, depthWrite: false });
  dropTick(dt: number) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      d.v.y -= 9.8 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.life <= 0) {
        this.projGroup.remove(d.m);
        this.drops[i] = this.drops[this.drops.length - 1];
        this.drops.pop();
      }
    }
  }

  dmgMult(f: Fighter, def: ItemDef) {
    let m = 1;
    if (f.char.id === 'takeshi' && f.toggle && def.attr === '硬') m *= 1.05;
    if (f.char.id === 'god' && f.toggle && def.attr === '硬') m *= 1.1;
    if (f.char.id === 'yagyu' && def.attr === '柔') m *= 1.05;
    return m;
  }

  startAttack(f: Fighter, special = false) {
    if (!f.alive || f.atkT > 0 || this.phase !== 'main') return;
    const it = this.held(f);
    const rg = it?.def.ranged;
    // 落ちて拾い直せる投げ物（琵琶湖クッキーの箱）は必殺技なし
    if (rg?.drop) special = false;
    if (special) {
      if (!it || f.spCd > 0) return;
      const k = it.def.special.kind;
      f.atkSpecial = true;
      f.atkKind = k === 'smash' ? 'special' : k === 'combo' ? 'spin' : 'punch';
      f.atkDur = k === 'smash' ? 1.0 : k === 'combo' ? 0.9 : 0.7;
      if (rg) f.atkKind = rg.kind === 'shot' || rg.kind === 'stream' || rg.kind === 'spread' ? 'punch' : rg.curve === 'h' ? 'side' : 'swing';
      if (it.def.motion === 'shake') {
        f.atkKind = 'shake';
        f.atkDur = 1.2;
      }
      f.spCd = 6;
      if (f.isPlayer) this.addFeed(`必殺技！ ${it.def.special.name}`, 'good');
    } else if (rg) {
      f.atkSpecial = false;
      f.atkKind = rg.kind === 'shot' || rg.kind === 'stream' || rg.kind === 'spread' ? 'punch' : rg.curve === 'h' ? 'side' : 'swing';
      f.atkDur = rg.rate;
    } else if (it?.def.motion === 'shake') {
      // ミネラルウォーター・柔軟剤: 思い切り振ってから中身を噴き出す
      f.atkSpecial = false;
      f.atkKind = 'shake';
      f.atkDur = 1.0;
    } else {
      f.atkSpecial = false;
      f.atkKind = it ? 'swing' : 'punch';
      f.atkDur = it ? 0.62 : 0.4;
    }
    f.atkT = 0.0001;
    f.atkHit = 0;
    // 神: 発動・攻撃時に5%で自爆
    if (f.char.id === 'god' && f.toggle && Math.random() < 0.05) {
      this.hurt(f, 50, null, { direct: false });
      if (f.isPlayer) this.addFeed('神パンチの反動！ 50ダメージ！', 'bad');
    }
    // 遠距離型は発射の瞬間に狙う
    if (rg) {
      if (f.isPlayer) f.yaw = this.camYaw;
      return;
    }
    // 自動エイム（怪獣討伐モードは怪獣の足元へ）
    if (this.kaiju) {
      const k = this.kaiju;
      const pt = k.alive ? k.nearestPoint(f.pos, 5) : null;
      const yaw0 = f.isPlayer ? this.camYaw : f.yaw;
      if (pt && Math.hypot(pt.x - f.pos.x, pt.z - f.pos.z) < 9) {
        const a = Math.atan2(pt.x - f.pos.x, pt.z - f.pos.z);
        f.yaw = !f.isPlayer || Math.abs(angDiff(yaw0, a)) < 1.2 ? a : yaw0;
      } else if (f.isPlayer) f.yaw = this.camYaw;
      return;
    }
    const tgt = this.nearestEnemy(f, 5, f.isPlayer ? 1.1 : 0.9, f.isPlayer ? this.camYaw : f.yaw);
    if (tgt) f.yaw = Math.atan2(tgt.pos.x - f.pos.x, tgt.pos.z - f.pos.z);
    else if (f.isPlayer) f.yaw = this.camYaw;
  }

  nearestEnemy(f: Fighter, range: number, cone: number, yaw: number): Fighter | null {
    let best: Fighter | null = null,
      bd = range;
    for (const o of this.fighters) {
      if (o === f || !o.alive) continue;
      const dx = o.pos.x - f.pos.x,
        dz = o.pos.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > bd || Math.abs(o.pos.y - f.pos.y) > 2.5) continue;
      if (Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > cone) continue;
      bd = d;
      best = o;
    }
    return best;
  }

  /** 攻撃判定 (近接) */
  doHit(f: Fighter) {
    const it = this.held(f);
    if (it?.def.ranged) {
      this.fireRanged(f, it);
      f.atkHit++;
      return;
    }
    const kind = f.atkSpecial && it ? it.def.special.kind : 'normal';
    let atk = it ? it.def.atk : 4;
    atk *= it ? this.dmgMult(f, it.def) : 1;
    if (f.char.id === 'kusa' && Math.random() < 0.5) atk *= 1.02;
    if (f.atkSpecial && it) atk *= it.def.special.power;
    const height = it ? (itemTemplate(it.def).userData as { height: number }).height : 0;
    const shake = it?.def.motion === 'shake';
    let reach = 2.0 + Math.min(1.1, height * 0.55) + (kind === 'smash' ? 1.3 : kind === 'splash' ? 4.0 : 0);
    let cone = kind === 'smash' ? 1.4 : kind === 'splash' ? 0.5 : 0.95;
    if (shake) {
      // 噴き出した中身が前に飛ぶ
      reach = kind === 'splash' ? 6.5 : 4.6;
      cone = 0.42;
    }
    let hits = 0;
    if (this.kaiju) {
      // 協力戦: 味方には当たらず、怪獣の足・尻尾など低い部分に当たる
      if (this.kaijuMelee(f, kind === 'combo' ? atk * 1.1 : kind === 'splash' ? atk * 0.9 : atk, reach + 0.6, cone + 0.35)) hits++;
    } else for (const o of this.fighters) {
      if (o === f || !o.alive) continue;
      const dx = o.pos.x - f.pos.x,
        dz = o.pos.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > reach || Math.abs(o.pos.y - f.pos.y) > 2.2) continue;
      if (d > 0.7 && Math.abs(angDiff(f.yaw, Math.atan2(dx, dz))) > cone) continue;
      // 壁越し判定
      const from = new THREE.Vector3(f.pos.x, f.pos.y + 1.2, f.pos.z);
      const dir = new THREE.Vector3(dx, o.pos.y - f.pos.y, dz).normalize();
      if (this.world.raycast(from, dir, d) < d - 0.3) continue;
      let dmg = atk;
      if (kind === 'combo') dmg = atk / 2.4;
      if (kind === 'splash') dmg = atk * 0.5;
      dmg = this.critRoll(f, o, dmg);
      this.hurt(o, dmg, f, { direct: true, knock: kind === 'smash' ? 9 : kind === 'combo' ? 3 : 5, dir: [dx / (d || 1), dz / (d || 1)] });
      const dd = it?.def.defDown;
      if (dd && o.alive) {
        o.defT = Math.max(o.defT, dd.dur);
        o.defK = dd.k;
        if (f.isPlayer) this.addFeed(`🧴 ${o.name}の防御力ダウン！`, 'good');
        else if (o.isPlayer) this.addFeed(`🧴 柔軟剤をかけられた！ ${dd.dur}秒間 防御力ダウン`, 'bad');
      }
      if (kind === 'splash') {
        o.dotT = 4;
        o.dotDps = 5 + atk * 0.1;
        o.dotSrc = f;
        o.slowT = 3;
      }
      hits++;
    }
    if (it && f.atkHit === 0) {
      // 耐久消費 (ヒットごとに1回)
      it.dur -= f.atkSpecial ? 3 : 1;
      // 噴き出すモーションの途中で消えないよう、振り終わってから使い切りにする
      if (it.dur <= 0 && !shake) this.breakHeld(f, `${it.def.name}が壊れた！`);
    }
    if (hits && f.isPlayer) {
      this.beep(220, 0.08, 'sawtooth', 0.06);
      this.shake = Math.max(this.shake, kind === 'smash' ? 0.35 : 0.12);
    }
    f.atkHit++;
  }

  breakHeld(f: Fighter, msg: string) {
    if (f.eq < 0) return;
    f.inv.splice(f.eq, 1);
    f.eq = -1;
    this.refreshHeld(f);
    if (f.isPlayer) this.addFeed(msg, 'warn');
  }

  /** みのり常時スキル「会心の一撃」: 2%でダメージ1.5倍 */
  critRoll(f: Fighter, o: Fighter, dmg: number) {
    if (f.char.id !== 'minori' || Math.random() >= MINORI.critRate) return dmg;
    dmg *= MINORI.critMult;
    if (f.isPlayer) {
      this.addFeed(`💥 会心の一撃！ ${o.name}に${Math.round(dmg)}ダメージ`, 'good');
      this.beep(1320, 0.12, 'square', 0.06);
      this.shake = Math.max(this.shake, 0.4);
    } else if (o.isPlayer) this.addFeed(`💥 ${f.name}の会心の一撃！`, 'bad');
    return dmg;
  }

  // ====== 遠距離型日用品 ======
  /** 弾を発射する */
  fireRanged(f: Fighter, it: ItemInst) {
    const r = it.def.ranged!;
    const sp = f.atkSpecial;
    const h = f.char.height;
    const fwd = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    const muzzle = new THREE.Vector3(f.pos.x, f.pos.y + h * 0.78, f.pos.z).addScaledVector(fwd, 0.45);
    // 狙う点
    let aim: THREE.Vector3;
    if (f.isPlayer) {
      const cam = this.camera;
      const dir = cam.getWorldDirection(new THREE.Vector3());
      let best: THREE.Vector3 | null = null,
        ba = 0.11;
      for (const o of this.kaiju ? [] : this.fighters) {
        if (o === f || !o.alive) continue;
        const c = new THREE.Vector3(o.pos.x, o.pos.y + o.char.height * 0.6, o.pos.z);
        const v = c.clone().sub(cam.position);
        if (c.distanceTo(muzzle) > r.range * 1.15) continue;
        const a = v.angleTo(dir);
        if (a < ba && this.clearLine(muzzle, c)) {
          ba = a;
          best = c;
        }
      }
      if (best) aim = best;
      else {
        const far = r.range + this.camDist;
        let hit = Math.min(this.world.raycast(cam.position, dir, far), far);
        // 怪獣の体（球の集まり）に視線が当たればそこを狙う
        if (this.kaiju?.alive) {
          for (const sph of this.kaiju.spheres) {
            const oc = sph.c.clone().sub(cam.position);
            const t = oc.dot(dir);
            if (t < 0) continue;
            const d2 = oc.lengthSq() - t * t;
            if (d2 > sph.r * sph.r) continue;
            const th = t - Math.sqrt(sph.r * sph.r - d2);
            if (th > 0 && th < hit) hit = th;
          }
        }
        aim = cam.position.clone().addScaledVector(dir, hit);
      }
    } else if (this.kaiju) {
      aim = this.kaiju.nearestPoint(muzzle).clone();
      const e = (Math.random() - 0.5) * 2 * CPU_AIM_ERR;
      const rel = aim.clone().sub(muzzle);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), e);
      aim = muzzle.clone().add(rel);
    } else {
      const o = f.ai.target;
      aim = o ? new THREE.Vector3(o.pos.x, o.pos.y + o.char.height * 0.6, o.pos.z) : muzzle.clone().addScaledVector(fwd, 10);
      // CPUの狙いはブレる（動いていれば避けられる）
      const e = (Math.random() - 0.5) * 2 * CPU_AIM_ERR;
      const rel = aim.clone().sub(muzzle);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), e);
      aim = muzzle.clone().add(rel);
    }
    const rel = aim.clone().sub(muzzle);
    const dh = Math.max(0.3, Math.hypot(rel.x, rel.z));
    f.yaw = Math.atan2(rel.x, rel.z);
    // 弾道（重力があれば低い弾道で届く角度を計算）
    const v = r.speed;
    let ang: number;
    if (r.grav > 0.01) {
      const v2 = v * v;
      const disc = v2 * v2 - r.grav * (r.grav * dh * dh + 2 * rel.y * v2);
      ang = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (r.grav * dh)) : Math.PI / 4;
    } else ang = Math.atan2(rel.y, dh);
    ang = clamp(ang, -0.8, 1.0);
    // 弾の数と広がり
    let n = r.pellets ?? 1;
    let fan = r.spread ?? 0;
    if (sp) {
      n = r.pellets ? r.pellets * 2 : 5;
      fan = Math.max(fan * 1.4, 0.28);
    }
    let dmg = it.def.atk * this.dmgMult(f, it.def);
    if (f.char.id === 'kusa' && Math.random() < 0.5) dmg *= 1.02;
    if (sp) dmg *= it.def.special.power * 0.7;
    if (r.fixedDmg) {
      dmg = r.fixedDmg;
      n = 1;
    }
    const baseYaw = Math.atan2(rel.x, rel.z);
    if (r.curve) {
      // 浮き輪は縦、ドーナツ浮き輪は横に大きくカーブして狙った場所へ
      const dist = Math.min(r.range, Math.max(3, rel.length()));
      const dir = rel.clone().normalize();
      const side = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      for (let i = 0; i < n; i++) {
        const k = n > 1 ? i / (n - 1) - 0.5 : 0;
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 2 * Math.max(fan, 0.2));
        const p2 = muzzle.clone().addScaledVector(d, dist);
        const p1 = muzzle.clone().lerp(p2, 0.5);
        if (r.curve === 'v') p1.y += dist * 0.62;
        else {
          const sgn = n > 1 ? (i % 2 ? 1 : -1) : f.isPlayer ? 1 : Math.random() < 0.5 ? 1 : -1;
          p1.addScaledVector(side, sgn * dist * 0.5);
          p1.y += dist * 0.08;
        }
        const dur = (dist * (r.curve === 'v' ? 1.45 : 1.3)) / r.speed;
        const bz = { p0: muzzle.clone(), p1, p2, t: 0, dur };
        const vel = p1.clone().sub(muzzle).multiplyScalar(2 / dur);
        this.spawnProj(f, it.def, r, muzzle, vel, dmg, bz);
      }
    } else for (let i = 0; i < n; i++) {
      let yaw = baseYaw,
        pitch = ang;
      if (n > 1) {
        if (r.kind === 'spread') {
          yaw += (Math.random() - 0.5) * 2 * fan;
          pitch += (Math.random() - 0.5) * fan * 0.6;
        } else yaw += (i / (n - 1) - 0.5) * 2 * fan;
      }
      const vel = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(v * (r.kind === 'spread' ? 0.9 + Math.random() * 0.2 : 1));
      this.spawnProj(f, it.def, r, muzzle, vel, dmg);
    }
    // 弾数（耐久）
    it.dur -= sp ? 3 : 1;
    if (it.dur <= 0) {
      if (r.drop) {
        f.inv.splice(f.eq, 1);
        f.eq = -1;
        this.refreshHeld(f);
      } else this.breakHeld(f, `${it.def.name}を使い切った！`);
    }
    if (f.isPlayer) {
      const pitchBy: Record<string, number> = { band: 900, pebble: 520, dart: 700, bean: 1100, disc: 380, boomerang: 300, paper: 620, balloon: 260, water: 1400, ring: 340, box: 240 };
      this.beep(pitchBy[r.proj] ?? 600, 0.05, r.proj === 'water' ? 'sine' : 'triangle', 0.04);
      this.shake = Math.max(this.shake, sp ? 0.18 : 0.05);
    }
  }

  /** 視線が通るか（壁越しに撃てないように） */
  clearLine(a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 0.01) return true;
    return this.world.raycast(a, d.divideScalar(len), len) >= len - 0.3;
  }

  projTpl = new Map<string, THREE.Object3D>();
  /** 弾の見た目（種類ごとに共有ジオメトリ） */
  projObj(def: ItemDef, r: RangedDef): THREE.Object3D {
    const key = ['disc', 'boomerang', 'paper', 'balloon', 'ring', 'box'].includes(r.proj) ? `${r.proj}:${def.id}` : r.proj;
    let t = this.projTpl.get(key);
    if (!t) {
      const M = (c: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
      const g = new THREE.Group();
      if (r.proj === 'band') g.add(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 4, 14), M(0xd8a24a)));
      else if (r.proj === 'pebble') g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.028), M(0x8a8680, { roughness: 0.9, flatShading: true })));
      else if (r.proj === 'bean') g.add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M(0xe2c48a)));
      else if (r.proj === 'dart') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 10), M(0x2a7ae8, { roughness: 0.9 }));
        body.rotation.x = Math.PI / 2;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf06020));
        tip.rotation.x = Math.PI / 2;
        tip.position.z = 0.035;
        g.add(body, tip);
      } else if (r.proj === 'water') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8ad8ff, roughness: 0.05, transparent: true, opacity: 0.7 }));
        m.scale.set(0.8, 0.8, 2.4);
        g.add(m);
      } else {
        // 投げ物は手に持つモデルそのもの（中心で回転するように寄せる）
        const src = itemTemplate(def).clone();
        const box = new THREE.Box3().setFromObject(src);
        const c = box.getCenter(new THREE.Vector3());
        src.position.sub(c);
        if (r.proj === 'ring') {
          // 回転用に一段かませる（外側=進む向き、内側=回転）
          const spin = new THREE.Group();
          spin.add(src);
          g.add(spin);
        } else g.add(src);
      }
      t = g;
      this.projTpl.set(key, t);
    }
    return t.clone();
  }

  spawnProj(f: Fighter, def: ItemDef, r: RangedDef, from: THREE.Vector3, vel: THREE.Vector3, dmg: number, bz?: Projectile['bz']) {
    if (this.projs.length > 500) {
      const old = this.projs.shift()!;
      this.projGroup.remove(old.obj);
    }
    const obj = this.projObj(def, r);
    obj.position.copy(from);
    this.projGroup.add(obj);
    const life = bz ? bz.dur + 2 : r.kind === 'boomerang' ? 3.2 : (r.range / r.speed) * 2 + 0.6;
    this.projs.push({ obj, pos: from.clone(), vel, dmg, src: f, r, life, dist: 0, hit: new Set(), back: false, t: 0, bz, def });
  }

  /** 弾の移動と当たり判定 */
  projTick(dt: number) {
    const w = this.world;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      let alive = true;
      p.t += dt;
      const steps = Math.max(1, Math.ceil((p.vel.length() * dt) / 0.35));
      const h = dt / steps;
      for (let s = 0; s < steps && alive; s++) {
        if (p.r.kind === 'boomerang') {
          // まっすぐ飛び、射程まで行ったら持ち主の方へ戻る（行きと帰りの両方で当たる）
          if (!p.back && (p.dist > p.r.range || p.t > 1.1)) {
            p.back = true;
            p.hit.clear();
          }
          if (p.back) {
            const o = p.src;
            const to = new THREE.Vector3(o.pos.x, o.pos.y + 1.2, o.pos.z).sub(p.pos);
            if (to.length() < 0.9 && o.alive) {
              alive = false;
              break;
            }
            p.vel.lerp(to.normalize().multiplyScalar(p.r.speed), Math.min(1, h * 5));
          }
        } else if (p.bz && p.bz.t < 1) {
          // カーブ: ベジェ曲線の接線方向に進む
          const b = p.bz;
          const t = b.t;
          p.vel
            .copy(b.p1)
            .sub(b.p0)
            .multiplyScalar(2 * (1 - t))
            .add(b.p2.clone().sub(b.p1).multiplyScalar(2 * t))
            .divideScalar(b.dur);
          b.t += h / b.dur;
        } else p.vel.y -= (p.bz ? 9.8 : p.r.grav) * h;
        const step = p.vel.clone().multiplyScalar(h);
        const len = step.length();
        if (len > 1e-5) {
          const dir = step.clone().divideScalar(len);
          const hd = w.raycast(p.pos, dir, len);
          if (hd < len) {
            p.pos.addScaledVector(dir, Math.max(0, hd - 0.02));
            if (p.r.kind === 'boomerang' && !p.back) {
              p.back = true;
              p.hit.clear();
              p.vel.multiplyScalar(-0.6);
              continue;
            }
            this.projImpact(p, null);
            alive = false;
            break;
          }
        }
        p.pos.add(step);
        p.dist += len;
        if (p.pos.y < w.terrain(p.pos.x, p.pos.z) + 0.03) {
          this.projImpact(p, null);
          alive = false;
          break;
        }
        if (this.kaiju) {
          const k = this.kaiju;
          if (k.alive && !p.hit.has(-1) && k.contains(p.pos, 0.15)) {
            p.hit.add(-1);
            this.kaijuHurt(p.r.fixedDmg ?? this.critRollK(p.src, p.dmg), p.src);
            this.addFx(p.pos, p.r.proj === 'water' || p.r.proj === 'balloon' ? 0x8ad8ff : 0xfff2b0, 0.15, 3, 0.25);
            if (p.r.kind === 'boomerang' && !p.back) {
              p.back = true;
              p.vel.multiplyScalar(-0.6);
              continue;
            }
            if (!p.r.pierce) {
              if (!p.r.drop) this.projImpact(p, null);
              alive = false;
              break;
            }
          }
          continue;
        }
        for (const o of this.near(p.pos.x, p.pos.z, nearBuf)) {
          if (!o.alive || o === p.src || p.hit.has(o.id)) continue;
          const dx = p.pos.x - o.pos.x,
            dz = p.pos.z - o.pos.z;
          if (dx * dx + dz * dz > 0.25) continue;
          const ry = p.pos.y - o.pos.y;
          if (ry < 0 || ry > o.char.height + 0.1) continue;
          p.hit.add(o.id);
          this.projHit(p, o);
          if (!p.r.pierce) {
            this.projImpact(p, o);
            alive = false;
            break;
          }
        }
      }
      if (alive) {
        p.life -= dt;
        if (p.life <= 0 || (p.r.kind !== 'boomerang' && p.dist > p.r.range * (p.bz ? 2.4 : 1.5))) {
          if (p.r.splash || p.r.drop) this.projImpact(p, null);
          alive = false;
        }
      }
      if (!alive) {
        this.projGroup.remove(p.obj);
        this.projs.splice(i, 1);
        continue;
      }
      // 見た目
      const o = p.obj;
      o.position.copy(p.pos);
      if (p.r.proj === 'ring') {
        // 縦カーブは車輪のように前へ回転、横カーブは平らに回りながら曲がる
        o.rotation.set(0, Math.atan2(p.vel.x, p.vel.z), 0);
        const sp = o.children[0];
        if (sp) {
          if (p.r.curve === 'v') {
            sp.rotation.order = 'XYZ';
            sp.rotation.set(p.t * 14, Math.PI / 2, 0);
          } else {
            sp.rotation.order = 'YXZ';
            sp.rotation.set(Math.PI / 2 - 0.2, p.t * 16, 0);
          }
        }
      } else if (p.r.proj === 'box') {
        o.rotation.x += dt * 6;
        o.rotation.y += dt * 3;
      } else if (p.r.proj === 'disc') o.rotation.y += dt * 18;
      else if (p.r.proj === 'boomerang') o.rotation.y += dt * 24;
      else if (p.r.proj === 'paper' || p.r.proj === 'balloon' || p.r.proj === 'pebble' || p.r.proj === 'bean') {
        o.rotation.x += dt * 7;
        o.rotation.z += dt * 5;
      } else o.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z);
    }
    // エフェクト
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const e = this.fxs[i];
      e.t += dt;
      const k = e.t / e.dur;
      if (k >= 1) {
        this.projGroup.remove(e.obj);
        (e.obj.material as THREE.Material).dispose();
        this.fxs.splice(i, 1);
        continue;
      }
      (e.obj.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
    }
    this.hitMark = Math.max(0, this.hitMark - dt);
  }

  fxGeo = new THREE.SphereGeometry(1, 14, 10);
  addFx(pos: THREE.Vector3, color: number, size: number, grow: number, dur = 0.35) {
    if (this.fxs.length > 120) return;
    const m = new THREE.Mesh(this.fxGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
    m.position.copy(pos);
    m.scale.setScalar(size);
    const e: Fx = { obj: m, t: 0, dur, grow };
    m.onBeforeRender = () => m.scale.setScalar(size * (1 + (e.t / e.dur) * grow));
    this.projGroup.add(m);
    this.fxs.push(e);
  }

  /** 弾が敵に当たった */
  projHit(p: Projectile, o: Fighter) {
    const dmg = p.r.fixedDmg ?? this.critRoll(p.src, o, p.dmg);
    const hl = Math.hypot(p.vel.x, p.vel.z) || 1;
    const knock = p.r.proj === 'disc' || p.r.proj === 'boomerang' || p.r.proj === 'pebble' || p.r.proj === 'ring' || p.r.proj === 'box' ? 3 : 1.5;
    this.hurt(o, dmg, p.src, { direct: true, knock, dir: [p.vel.x / hl, p.vel.z / hl], ranged: true });
    if (p.r.slow) o.slowT = Math.max(o.slowT, p.r.slow);
    if (p.r.slowK && o.alive) {
      // 琵琶湖クッキーの箱: 移動速度ダウン
      o.boxSlowT = Math.max(o.boxSlowT, p.r.slowDur ?? 5);
      o.boxSlowK = p.r.slowK;
      if (p.src.isPlayer) this.addFeed(`📦 ${o.name}に命中！ 移動速度${Math.round((1 - p.r.slowK) * 100)}%ダウン`, 'good');
      else if (o.isPlayer) this.addFeed(`📦 琵琶湖クッキーの箱が当たった！ 移動速度${Math.round((1 - p.r.slowK) * 100)}%ダウン`, 'bad');
    }
    if (p.src.isPlayer) {
      this.hitMark = 0.25;
      this.beep(1500, 0.04, 'square', 0.035);
    }
    this.addFx(p.pos, p.r.proj === 'water' || p.r.proj === 'balloon' ? 0x8ad8ff : 0xfff2b0, 0.08, 2.5, 0.2);
  }

  /** 弾が止まった（範囲ダメージやエフェクト） */
  projImpact(p: Projectile, direct: Fighter | null) {
    const r = p.r;
    if (r.drop && !direct) {
      // 外れた投げ物は落ちた場所に置かれる
      const x = p.pos.x,
        z = p.pos.z;
      const y = this.world.groundAt(x, z, p.pos.y + 0.2, 0.6);
      this.pickups.push({ kind: 'item', def: p.def, dur: p.def.maxDur, value: 0, pos: new THREE.Vector3(x, Number.isFinite(y) ? y : p.pos.y, z), obj: null, taken: false, shelf: false, yaw: this.rng.range(0, 6.28), born: this.clock, lift: 0 });
      this.addFx(p.pos, 0xfff2b0, 0.08, 2, 0.2);
      return;
    }
    if (r.splash) {
      this.addFx(p.pos, 0x6ac8ff, 0.3, r.splash * 2.6, 0.4);
      if (this.kaiju?.alive && !p.hit.has(-1) && this.kaiju.contains(p.pos, r.splash)) {
        this.kaijuHurt(p.dmg * 0.6, p.src);
        p.hit.add(-1);
      }
      for (const o of this.kaiju ? [] : this.fighters) {
        if (!o.alive || o === p.src || o === direct) continue;
        const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z);
        if (d > r.splash || Math.abs(o.pos.y + 0.9 - p.pos.y) > 2.5) continue;
        this.hurt(o, p.dmg * 0.6 * (1 - (d / r.splash) * 0.5), p.src, { direct: true, ranged: true });
        if (r.slow) o.slowT = Math.max(o.slowT, r.slow);
        if (p.src.isPlayer) this.hitMark = 0.25;
      }
      if (p.src.isPlayer || Math.hypot(this.player.pos.x - p.pos.x, this.player.pos.z - p.pos.z) < 25) this.beep(180, 0.12, 'sine', 0.05);
    } else if (r.proj === 'paper') this.addFx(p.pos, 0xffffff, 0.06, 2.2, 0.25);
    else if (r.proj === 'water') this.addFx(p.pos, 0x8ad8ff, 0.05, 2, 0.2);
  }

  hurt(t: Fighter, dmg: number, src: Fighter | null, o: { direct?: boolean; knock?: number; dir?: number[]; ranged?: boolean } = {}) {
    if (!t.alive || this.phase !== 'main') return;
    // 怪獣討伐モードは協力戦: 味方どうしのダメージは無し
    if (this.mode === 'kaiju' && src && src !== t) return;
    // ネコ田「ネコの身のこなし」: たまに攻撃をひらりとかわす
    if (t.char.id === 'neko' && src && src !== t && Math.random() < NEKO.dodge) {
      this.addFx(new THREE.Vector3(t.pos.x, t.pos.y + 1, t.pos.z), 0xfff3e2, 0.25, 2, 0.3);
      if (t.isPlayer) this.addFeed('🐾 ひらりとかわした！', 'good');
      else if (src.isPlayer) this.addFeed(`🐾 ${t.name}にかわされた`, 'warn');
      return;
    }
    if (o.direct && src && !src.isPlayer && t.isPlayer) {
      // CPUからの連続攻撃でハメられないよう、被弾後は短い無敵＋ダメージ軽減
      if (t.guardT > 0) return;
      dmg *= CPU_DMG_TO_PLAYER;
      t.guardT = PLAYER_IFRAME;
    }
    if (o.direct && src && src.isPlayer && !t.isPlayer && !o.ranged) {
      // プレイヤーの攻撃でCPUがひるむ（通常攻撃をキャンセル。遠距離の弾ではひるまない）
      if (t.atkT > 0 && !t.atkSpecial) t.atkT = 0;
      t.ai.atkCd = Math.max(t.ai.atkCd, 0.6);
    }
    // みのり「ディスフィールド」: 発動中は被ダメージ10%軽減
    if (t.char.id === 'minori' && t.skillT > 0) dmg *= MINORI.guard;
    // 柔軟剤で防御力ダウン中は被ダメージが増える
    if (t.defT > 0) dmg *= 1 + t.defK;
    t.hp -= dmg;
    if (this.mode === 'trial' && src && src !== t && src.isPlayer && dmg >= 0.5) this.addFeed(`🎯 ${t.name}に${Math.round(dmg)}ダメージ`, 'info');
    if (dmg >= 1) this.hitReact(t, dmg, src, o);
    if (t.isPlayer) {
      this.hurtFlash = Math.min(1, this.hurtFlash + dmg / 30 + 0.2);
      this.beep(110, 0.15, 'sawtooth', 0.07);
    }
    if (o.knock && o.dir) {
      const kx = o.dir[0] * o.knock,
        kz = o.dir[1] * o.knock;
      t.pos.x += kx * 0.07;
      t.pos.z += kz * 0.07;
      t.vy = Math.max(t.vy, o.knock > 6 ? 5 : 2);
      t.onGround = false;
      this.world.pushOut(t.pos, R, HGT, STEP);
    }
    if (o.direct && src) {
      t.pend = { src, t: 0.7 };
      if (src.char.id === 'chaos' && false) return;
    }
    if (t.hp <= 0) {
      if (this.mode === 'trial') {
        // 試遊モードでは誰もアウトにならず、その場で全回復
        t.hp = t.maxHp;
        if (!t.isPlayer) this.addFeed(`💫 ${t.name}をKO！ すぐに復活`, 'good');
        return;
      }
      this.eliminate(t, src, src ? `${src.name}に倒された` : '力尽きた');
    }
  }

  /** 被ダメージモーション: どちらから押されたかと強さを記録し、近ければ火花を出す */
  hitReact(t: Fighter, dmg: number, src: Fighter | null, o: { direct?: boolean; knock?: number; dir?: number[]; ranged?: boolean }) {
    let kx = 0,
      kz = 0;
    if (o.dir) {
      kx = o.dir[0];
      kz = o.dir[1];
    } else if (src && src !== t) {
      kx = t.pos.x - src.pos.x;
      kz = t.pos.z - src.pos.z;
    }
    const kl = Math.hypot(kx, kz);
    if (kl > 1e-4) {
      // ワールドの向き → キャラから見た向き（+Xが左、+Zが前）
      const c = Math.cos(t.yaw),
        sn = Math.sin(t.yaw);
      t.hitX = (kx * c - kz * sn) / kl;
      t.hitZ = (kx * sn + kz * c) / kl;
    } else {
      t.hitX = 0;
      t.hitZ = -1;
    }
    const pow = clamp(dmg / 32 + (o.knock ?? 0) / 22, 0.3, 1);
    // 前の揺れが残っているうちは強い方を残す
    t.hitPow = t.hitT > 0.4 ? Math.max(t.hitPow, pow) : pow;
    t.hitT = 1;
    if (o.direct && !o.ranged) {
      const c = this.camera.position;
      if ((t.pos.x - c.x) ** 2 + (t.pos.z - c.z) ** 2 < 40 * 40) {
        const hp = new THREE.Vector3(t.pos.x - (kl > 1e-4 ? (kx / kl) * 0.25 : 0), t.pos.y + t.char.height * 0.62, t.pos.z - (kl > 1e-4 ? (kz / kl) * 0.25 : 0));
        this.addFx(hp, 0xfff4c0, 0.07 + pow * 0.06, 2.6, 0.16);
      }
    }
  }

  eliminate(t: Fighter, killer: Fighter | null, why: string) {
    if (!t.alive) return;
    t.alive = false;
    t.hp = Math.max(0, t.hp);
    t.deadT = 0.001;
    t.elimAt = this.clock;
    t.killedBy = why;
    t.atkT = 0;
    this.equipNone(t);
    if (killer && killer !== t && killer.alive) {
      this.gainCoins(killer, t.coins);
      this.addFeed(`${killer.name} が ${t.name} を倒した！ 🪙${t.coins}獲得`, 'bad');
    } else {
      this.dropCoins(t.pos, t.coins);
      this.addFeed(`💀 ${t.name} 脱落：${why}`, 'bad');
    }
    t.coins = 0;
    t.pend = null;
    if (t.isPlayer) {
      this.ghost.pos.copy(t.pos).add(new THREE.Vector3(0, 3, 0));
      this.ghost.yaw = this.camYaw;
      this.ghost.pitch = -0.3;
      this.addFeed('あなたは幽霊になった。残りのCPU戦を観戦できます。', 'info');
    }
    this.updatePlate(t);
    this.checkEnd();
  }
  equipNone(f: Fighter) {
    f.eq = -1;
    setHeld(f.rig, null);
  }

  gainCoins(f: Fighter, v: number) {
    if (v <= 0) return;
    f.coins += v;
    f.coinAcc += v;
    if (f.char.id === 'kusa' && f.skillT > 0) {
      while (f.coinAcc >= 10) {
        f.coinAcc -= 10;
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.05);
      }
    } else if (f.coinAcc >= 10) f.coinAcc %= 10;
  }

  useSkill(f: Fighter) {
    if (!f.alive) return;
    const id = f.char.id;
    if (id === 'takeshi' || id === 'god') {
      f.toggle = !f.toggle;
      if (id === 'god' && f.toggle && Math.random() < 0.05) {
        this.hurt(f, 50, null);
        if (f.isPlayer) this.addFeed('神パンチ発動の反動！ 50ダメージ！', 'bad');
      }
      f.skillAnim = 0.01;
      if (f.isPlayer) this.addFeed(`${f.char.active.name.slice(0, 20)}${f.toggle ? ' ON' : ' OFF'}`, 'info');
      return;
    }
    if (f.skillCd > 0 || f.skillT > 0 || this.phase !== 'main') return;
    f.skillAnim = 0.01;
    if (id === 'kusa') {
      f.skillT = f.char.active.dur;
      f.coinAcc = 0;
    } else if (id === 'neko') {
      f.skillT = f.char.active.dur;
      this.addFx(new THREE.Vector3(f.pos.x, f.pos.y + 0.6, f.pos.z), 0xffc070, 0.3, 3, 0.4);
    } else if (id === 'chaos' || id === 'minori') {
      f.skillT = f.char.active.dur;
      f.rig.aura && (f.rig.aura.userData.on = true);
    } else if (id === 'yagyu') {
      f.skillCd = f.char.active.cd;
      let got = 0;
      for (const o of this.fighters) {
        if (o === f || !o.alive || o.pos.distanceTo(f.pos) > 10) continue;
        const v = Math.max(o.coins > 0 ? 1 : 0, Math.floor(o.coins * 0.1));
        o.coins -= v;
        got += v;
        o.hitT = 0.6;
        o.hitPow = 0.35;
      }
      this.gainCoins(f, got);
      if (f.isPlayer) this.addFeed(got ? `コインスイトール！ 🪙${got}吸収` : 'コインスイトール！ 近くに敵がいない', got ? 'good' : 'warn');
    }
    if (f.isPlayer) {
      this.addFeed(`スキル発動：${f.char.active.name}`, 'good');
      this.beep(520, 0.2, 'triangle', 0.06);
    }
  }

  pickup(f: Fighter, p: Pickup): boolean {
    if (p.taken) return false;
    if (p.kind === 'coin') {
      p.taken = true;
      this.gainCoins(f, p.value);
      if (f.isPlayer) this.beep(1200, 0.06, 'sine', 0.04);
    } else {
      if (f.inv.length >= f.slotMax) {
        if (f.isPlayer) this.addFeed('ストレージボックスが満杯です！', 'warn');
        return false;
      }
      p.taken = true;
      f.inv.push({ def: p.def!, dur: p.dur ?? p.def!.maxDur });
      if (f.isPlayer) {
        this.addFeed(`${p.def!.name} を拾った`, 'good');
        this.beep(660, 0.08, 'triangle', 0.05);
        this.recordDex(p.def!);
      }
    }
    if (p.obj) {
      this.scene.remove(p.obj);
      p.obj = null;
    }
    return true;
  }

  dropItem(f: Fighter, slot: number) {
    if (slot < 0 || slot >= f.inv.length) return;
    const it = f.inv.splice(slot, 1)[0];
    if (f.eq === slot) f.eq = -1;
    else if (f.eq > slot) f.eq--;
    this.refreshHeld(f);
    const fx = Math.sin(f.yaw) * 1.2,
      fz = Math.cos(f.yaw) * 1.2;
    const x = f.pos.x + fx,
      z = f.pos.z + fz;
    this.pickups.push({ kind: 'item', def: it.def, dur: it.dur, value: 0, pos: new THREE.Vector3(x, this.world.groundAt(x, z, f.pos.y + 1, 1), z), obj: null, taken: false, shelf: false, yaw: this.rng.range(0, 6), born: this.clock, lift: 0 });
  }

  shopPrice(f: Fighter, d: ItemDef) {
    return Math.round((d.price || 0) * (f.char.id === 'god' ? 1.5 : 1));
  }
  buy(f: Fighter, id: number): string {
    const d = HEALS.find((h) => h.id === id);
    if (!d) return '';
    if (this.phase !== 'main') return '買い物は本編フェーズのみです';
    const price = this.shopPrice(f, d);
    if (f.inv.length >= f.slotMax) return 'ストレージボックスに空きがありません！';
    if (f.coins < price) return 'Tコインが足りません';
    f.coins -= price;
    f.inv.push({ def: d, dur: 1 });
    if (f.isPlayer) this.recordDex(d);
    if (f.isPlayer) {
      this.addFeed(`${d.name}を購入 -${price}コイン`, 'good');
      this.beep(740, 0.1, 'triangle', 0.05);
    }
    return `${d.name}を購入しました`;
  }

  /** 図鑑に登録（初獲得ならお知らせ） */
  recordDex(d: ItemDef) {
    if (this.mode === 'trial') return;
    if (addToCollection(d.id)) this.addFeed(`📖 図鑑に新登録：${d.name}`, 'good');
  }

  /** 準備フェーズを飛ばす。全員の空き枠を棚の日用品でおまかせ補充してから本編へ */
  skipPrep() {
    if (this.phase !== 'prep' || !this.player) return;
    const shelf = this.rng.shuffle(this.pickups.filter((p) => !p.taken && p.kind === 'item' && p.def && !p.def.weapon));
    const take = (f: Fighter, n: number) => {
      while (f.inv.length < Math.min(n, f.slotMax)) {
        const p = shelf.pop();
        const def = p ? p.def! : this.rng.pick(ITEMS);
        if (p) {
          p.taken = true;
          if (p.obj) {
            this.scene.remove(p.obj);
            p.obj = null;
          }
        }
        f.inv.push({ def, dur: p?.dur ?? def.maxDur });
        if (f.isPlayer) addToCollection(def.id);
      }
    };
    // プレイヤーは回復用に3枠残す。CPUはそれぞれの目標数まで
    const before = this.player.inv.length;
    take(this.player, Math.max(3, this.player.slotMax - 3));
    for (const f of this.fighters) if (!f.isPlayer) take(f, f.ai.wantItems);
    this.startMain();
    const got = this.player.inv.slice(before).map((i) => i.def.name);
    this.addFeed(`⏩ 準備フェーズをスキップ。${got.length ? `おまかせで ${got.length}個 補充：${got.slice(0, 4).join('・')}${got.length > 4 ? ' ほか' : ''}` : ''}`, 'info');
  }

  // ====== フェーズ ======
  startMain() {
    this.phase = 'main';
    this.tLeft = MATCH.main;
    this.scene.remove(this.hc.group);
    this.scene.add(this.city.group);
    this.world = this.city;
    this.setupWorldLighting();
    this.populatePickups(this.city, 'city');
    const starts = this.rng.shuffle(this.city.starts.slice());
    this.fighters.forEach((f, i) => {
      const s = starts[i % starts.length];
      // スタート地点より人数が多い場合は道路沿いにずらす
      const lap = Math.floor(i / starts.length);
      const off = lap === 0 ? 0 : (lap % 2 ? 1 : -1) * Math.ceil(lap / 2) * 7;
      f.pos.set(s.x + off, 0.2, s.z);
      f.vy = 0;
      f.hp = f.maxHp;
      f.eq = -1;
      setHeld(f.rig, null);
      f.ai.mode = 'wander';
      f.ai.thinkT = 0;
      f.ai.target = null;
    });
    this.camYaw = 0;
    if (this.mode === 'kaiju') {
      this.spawnKaiju();
      return;
    }
    this.addFeed(this.mode === 'br100' ? '💯 100人バトル本編開始！ 舞台は『新東京』。10分間、Tコインを集めて生き残れ！' : '本編開始！ 舞台は『新東京』。10分間、Tコインを集めて生き残れ！', 'info');
    this.addFeed('⚠ 凶器を握ると即アウト。収納内の「凶器」に注意。B：ショップ', 'warn');
    this.beep(440, 0.3, 'sawtooth', 0.06);
  }

  checkEnd() {
    if (this.phase !== 'main' || this.mode === 'trial') return;
    const alive = this.fighters.filter((f) => f.alive);
    if (this.mode === 'kaiju') {
      if (alive.length === 0) this.endMatch();
      return;
    }
    if (alive.length <= 1) this.endMatch();
  }
  endMatch() {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    if (this.mode === 'kaiju') {
      const k = this.kaiju;
      this.result = k && !k.alive ? 'win' : 'lose';
      const rank = [...this.fighters].sort((a, b) => b.kdmg - a.kdmg);
      this.place = rank.indexOf(this.player) + 1;
      this.winner = `${rank[0].name} ⚔${Math.round(rank[0].kdmg)}`;
      k?.hideWarn();
      this.addFeed(this.result === 'win' ? `🎉 討伐成功！ MVP：${this.winner}` : this.fighters.some((f) => f.alive) ? '⌛ 時間切れ… 怪獣は街の奥へ去っていった' : '💀 全滅… 討伐失敗', this.result === 'win' ? 'good' : 'bad');
      document.exitPointerLock?.();
      return;
    }
    const rank = [...this.fighters].sort((a, b) =>
      a.alive === b.alive ? b.coins - a.coins || b.elimAt - a.elimAt : a.alive ? -1 : 1,
    );
    this.winner = rank[0].name + ` 🪙${rank[0].coins}`;
    this.place = rank.indexOf(this.player) + 1;
    this.addFeed(`試合終了！ 優勝：${this.winner}`, 'info');
    document.exitPointerLock?.();
  }

  // ====== 100人怪獣討伐モード ======
  spawnKaiju() {
    const sp = this.species;
    const k = new Kaiju(sp, Math.round(this.totalPlayers * KAIJU_HP_PER_PLAYER * sp.hpMul));
    // 参加者の重心から一番遠い交差点の近くに出現（すぐには襲われない）
    let cx = 0,
      cz = 0;
    for (const f of this.fighters) {
      cx += f.pos.x;
      cz += f.pos.z;
    }
    cx /= this.fighters.length;
    cz /= this.fighters.length;
    const rc = CITY.RCS.filter((v) => Math.abs(v) <= 160);
    let best = { x: 0, z: 0 },
      bd = -1;
    for (const x of rc)
      for (const z of rc) {
        if (Math.abs(z - CITY.RIVER_Z) < 30) continue;
        const d = Math.hypot(x - cx, z - cz) - Math.hypot(x, z) * 0.5;
        if (d > bd) {
          bd = d;
          best = { x, z };
        }
      }
    k.pos.set(best.x, Math.max(-1, this.world.terrain(best.x, best.z)), best.z);
    k.yaw = Math.atan2(cx - best.x, cz - best.z);
    this.scene.add(k.root, k.fx);
    k.update(0);
    this.kaiju = k;
    this.addFeed(`${sp.emoji} 100人怪獣討伐 開始！ 『${k.name}』が新東京に出現！ 全員で協力して倒せ！`, 'info');
    this.addFeed(`${k.name}：${sp.desc}`, 'info');
    this.addFeed('赤い円・帯・輪は怪獣の攻撃予告。塗りつぶされる前に逃げろ！ 味方の攻撃は当たらない。', 'warn');
    this.addFeed('⚠ 凶器を握ると即アウト。B：ショップで回復を買える', 'warn');
    this.beep(70, 1.2, 'sawtooth', 0.09);
    this.shake = 0.6;
  }

  /** 確認用: 怪獣を別の種類に入れ替える */
  async debugKaiju(key: string) {
    await ensureMonster(key);
    this.kaiju?.dispose();
    this.species = kaijuSpecies(key);
    this.spawnKaiju();
  }

  /** みのりの会心（怪獣用） */
  critRollK(f: Fighter, dmg: number) {
    if (f.char.id !== 'minori' || Math.random() >= MINORI.critRate) return dmg;
    if (f.isPlayer) this.addFeed(`💥 会心の一撃！ ${Math.round(dmg * MINORI.critMult)}ダメージ`, 'good');
    return dmg * MINORI.critMult;
  }

  /** 近接攻撃が怪獣の低い部位（足・すね・尻尾の先）に届くか */
  kaijuMelee(f: Fighter, atk: number, reach: number, cone: number): boolean {
    const k = this.kaiju;
    if (!k || !k.alive) return false;
    for (const sp of k.spheres) {
      const low = sp.c.y - sp.r - f.pos.y;
      if (low > 2.4) continue;
      const dx = sp.c.x - f.pos.x,
        dz = sp.c.z - f.pos.z;
      const d = Math.hypot(dx, dz) - sp.r;
      if (d > reach) continue;
      if (d > 0.8 && Math.abs(angDiff(f.yaw, Math.atan2(dx, dz))) > cone) continue;
      this.kaijuHurt(this.critRollK(f, atk), f);
      this.addFx(new THREE.Vector3(f.pos.x + dx * 0.5, f.pos.y + 1.2, f.pos.z + dz * 0.5), 0xffe0a0, 0.15, 3, 0.2);
      return true;
    }
    return false;
  }

  kaijuHurt(dmg: number, src: Fighter) {
    const k = this.kaiju;
    if (!k || !k.alive || this.phase !== 'main') return;
    k.hp -= dmg;
    src.kdmg += dmg;
    // 被弾の光り: 自分の攻撃ははっきり、味方の攻撃はうっすら
    k.flashT = src.isPlayer ? 0.16 : Math.max(k.flashT, 0.05);
    if (src.isPlayer) {
      this.hitMark = 0.25;
      this.beep(260, 0.06, 'sawtooth', 0.05);
    }
    if (k.hp <= 0) {
      k.hp = 0;
      k.alive = false;
      k.state = 'dead';
      k.stT = 0;
      k.hideWarn();
      k.play('death', 0.3, 0.6);
      this.shake = 0.8;
      this.addFeed(`🎉 ${src.name}のとどめの一撃！ ${k.name}を討伐した！`, 'good');
      this.beep(90, 1.0, 'sawtooth', 0.08);
    }
  }

  /** 道路沿いに進む次の目標地点 */
  kaijuWaypoint(k: Kaiju, tx: number, tz: number): { x: number; z: number } {
    const rc = CITY.RCS;
    const near = (v: number) => rc.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), rc[0]);
    const kx = near(k.pos.x),
      kz = near(k.pos.z);
    const onV = Math.abs(k.pos.x - kx) < 4,
      onH = Math.abs(k.pos.z - kz) < 4;
    const gx = near(tx),
      gz = near(tz);
    // 目標が近ければ道を外れて直接向かう
    if (Math.hypot(tx - k.pos.x, tz - k.pos.z) < 30) return { x: tx, z: tz };
    if (!onV && !onH) return Math.abs(k.pos.x - kx) < Math.abs(k.pos.z - kz) ? { x: kx, z: k.pos.z } : { x: k.pos.x, z: kz };
    if (onV && Math.abs(k.pos.z - gz) > 3) return { x: kx, z: gz };
    if (onH && Math.abs(k.pos.x - gx) > 3) return { x: gx, z: kz };
    if (onV) return { x: kx, z: gz };
    return { x: gx, z: kz };
  }

  /** 怪獣の思考と攻撃 */
  kaijuTick(dt: number) {
    const k = this.kaiju!;
    if (this.phase !== 'main') {
      k.update(dt);
      return;
    }
    k.stT += dt;
    if (k.state === 'dead') {
      k.hop = Math.max(0, k.hop - dt * 20);
      k.update(dt);
      if (k.stT > 3.2) this.endMatch();
      return;
    }
    if (!k.enraged && k.hp < k.maxHp * 0.5) {
      k.enraged = true;
      this.addFeed(`🔥 ${k.name}が怒り狂った！ 動きが速くなるぞ！`, 'bad');
      this.shake = 0.6;
      this.beep(60, 1.0, 'sawtooth', 0.08);
    }
    const sp = k.species;
    const geo = k.geo;
    const rage = k.enraged ? 1.25 : 1;
    const fwd = new THREE.Vector2(Math.sin(k.yaw), Math.cos(k.yaw));
    // ターゲット（一番近い生存者）
    k.repathT -= dt;
    let tgt = this.fighters.find((f) => f.id === k.targetId && f.alive) || null;
    if (!tgt || k.repathT <= 0) {
      k.repathT = 1.2;
      let bd = Infinity;
      for (const f of this.fighters) {
        if (!f.alive) continue;
        const d = (f.pos.x - k.pos.x) ** 2 + (f.pos.z - k.pos.z) ** 2;
        if (d < bd) {
          bd = d;
          tgt = f;
        }
      }
      k.targetId = tgt ? tgt.id : -1;
    }
    const inZ = (z: Zone) => this.fighters.filter((f) => f.alive && f.pos.y < k.pos.y + 7 && Kaiju.inZone(z, f.pos.x, f.pos.z));
    const pd = Math.hypot(this.player.pos.x - k.pos.x, this.player.pos.z - k.pos.z);
    const startAtk = (a: KaijuAtk) => {
      k.state = 'windup';
      k.atk = a;
      k.stT = 0;
      k.hitDone = false;
      this.kaijuSerial++;
      k.zone = k.zoneFor(a);
      const w = KAIJU_ATK[a].windup / rage;
      if (a === 'bite' || a === 'tail') k.playTimed('attack', 0.5, w);
      else if (a === 'roar') k.playTimed('attack', 0.35, w);
      else if (a === 'stomp') k.playTimed('jump', 0.72, w);
      else k.play('idle', 0.3, 2.2);
      if (pd < 60) this.beep(a === 'stomp' ? 90 : a === 'roar' ? 70 : 140, 0.25, 'square', 0.05);
    };
    if (k.state === 'appear') {
      k.play('idle');
      if (k.stT > 2.5) {
        k.state = 'move';
        k.stT = 0;
      }
    } else if (k.state === 'move') {
      k.atkCd -= dt * rage;
      let moving = false;
      if (tgt) {
        const dx = tgt.pos.x - k.pos.x,
          dz = tgt.pos.z - k.pos.z;
        const d = Math.hypot(dx, dz);
        const aim = Math.atan2(dx, dz);
        const ad = angDiff(k.yaw, aim);
        // 攻撃の選択: 当たりそうな人数＋少しの運。得意技は選ばれやすく、同じ技の連続は避ける
        if (k.atkCd <= 0) {
          let best: KaijuAtk | null = null,
            bs = 0.99;
          for (const a of sp.atks) {
            let sc = 0;
            if (a === 'charge') {
              // 正面の帯に何人いるか（遠くの相手だけでも狙う）
              const n = inZ(k.zoneFor('charge')).length;
              if (n >= 2) sc = Math.min(n, 5) * 0.4 + Math.random() * 1.0;
              else if (d > geo.chLen * 0.45 && d < geo.chLen * 1.1 && Math.abs(ad) < 0.3) sc = 1.1 + Math.random() * 0.8;
            } else if (a === 'pounce') {
              // 少し離れた所で、人が一番集まっている場所に飛びかかる
              let bn = 0;
              for (let i = 0; i < 30; i++) {
                const f = this.fighters[(this.frameNo * 7 + i * 13) % this.fighters.length];
                if (!f.alive) continue;
                const fd = Math.hypot(f.pos.x - k.pos.x, f.pos.z - k.pos.z);
                if (fd < geo.pounceMin || fd > geo.pounceMax || Math.abs(angDiff(k.yaw, Math.atan2(f.pos.x - k.pos.x, f.pos.z - k.pos.z))) > 1.3) continue;
                const n = this.near(f.pos.x, f.pos.z, nearBuf).filter((o) => o.alive && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < geo.pounceR).length;
                if (n > bn) {
                  bn = n;
                  k.leapTo.set(f.pos.x, f.pos.z);
                }
              }
              if (bn >= 1) sc = Math.min(bn, 4) * 0.5 + 0.5 + Math.random() * 0.8;
            } else {
              const n = inZ(k.zoneFor(a)).length;
              const need = a === 'stomp' ? 2 : a === 'roar' ? 3 : 1;
              if (n >= need) sc = Math.min(n, 4) * 0.5 + Math.random() * 1.2 + (a === 'bite' ? 0.6 : 0);
            }
            if (a === sp.signature) sc *= 1.25;
            if (a === k.lastAtk) sc *= 0.7;
            if (sc > bs) {
              bs = sc;
              best = a;
            }
          }
          if (best) startAtk(best);
        }
        if (k.state === 'move') {
          // 道路沿いに移動
          const wp = this.kaijuWaypoint(k, tgt.pos.x, tgt.pos.z);
          const wx = wp.x - k.pos.x,
            wz = wp.z - k.pos.z;
          const wd = Math.hypot(wx, wz);
          const close = geo.headFwd * 0.6;
          const want = d < close ? aim : Math.atan2(wx, wz);
          const turn = angDiff(k.yaw, want);
          k.yaw += clamp(turn, -0.9 * rage * dt, 0.9 * rage * dt);
          if (d > close && wd > 0.5 && Math.abs(turn) < 1.2) {
            const v = sp.speed * rage;
            k.pos.x += Math.sin(k.yaw) * v * dt;
            k.pos.z += Math.cos(k.yaw) * v * dt;
            moving = true;
            k.play(sp.speed > 7 ? 'run' : 'walk', 0.3, rage * 0.9);
          }
        }
      }
      if (!moving && k.state === 'move') k.play('idle', 0.3);
    } else if (k.state === 'windup') {
      const a = k.atk!;
      const w = KAIJU_ATK[a].windup / rage;
      const zn = k.zone!;
      k.showZone(zn, Math.min(1, k.stT / w));
      // 飛びかかりの前は着地点をにらむ
      if (a === 'pounce') k.yaw += clamp(angDiff(k.yaw, Math.atan2(k.leapTo.x - k.pos.x, k.leapTo.y - k.pos.z)), -2 * dt, 2 * dt);
      if (k.stT >= w) {
        k.hideWarn();
        k.state = 'attack';
        k.stT = 0;
        if (a === 'charge') {
          k.chargeDir.copy(fwd);
          // 頭の先が帯の端でちょうど止まる距離だけ走る
          k.chargeLeft = Math.max(8, geo.chLen - geo.headFwd * 0.6);
          k.chargeHit.clear();
          k.play('run', 0.15, 1.3);
        } else if (a === 'pounce') {
          k.leapFrom.set(k.pos.x, k.pos.z);
          k.playTimed('jump', 0.85, 0.6);
          if (pd < 70) this.beep(120, 0.3, 'sawtooth', 0.06);
        } else this.kaijuStrike(k, a, zn);
      }
    } else if (k.state === 'attack') {
      if (k.atk === 'charge' && k.chargeLeft > 0) {
        const v = sp.dash * rage;
        const step = Math.min(k.chargeLeft, v * dt);
        k.pos.x += k.chargeDir.x * step;
        k.pos.z += k.chargeDir.y * step;
        k.chargeLeft -= step;
        const info = KAIJU_ATK.charge;
        const front = geo.headFwd * 0.85;
        // 体の前半分にいる人をはね飛ばす
        for (const f of this.near(k.pos.x + k.chargeDir.x * front * 0.4, k.pos.z + k.chargeDir.y * front * 0.4, nearBuf).concat(this.near(k.pos.x + k.chargeDir.x * front * 0.75, k.pos.z + k.chargeDir.y * front * 0.75, []))) {
          if (!f.alive || k.chargeHit.has(f.id)) continue;
          const rx = f.pos.x - k.pos.x,
            rz = f.pos.z - k.pos.z;
          const along = rx * k.chargeDir.x + rz * k.chargeDir.y;
          const side = -rx * k.chargeDir.y + rz * k.chargeDir.x;
          if (along < -4 || along > front || Math.abs(side) > geo.chW / 2) continue;
          k.chargeHit.add(f.id);
          const sd = side >= 0 ? 1 : -1;
          this.hurt(f, info.dmg, null, { knock: info.knock, dir: [-k.chargeDir.y * sd * 0.8 + k.chargeDir.x * 0.6, k.chargeDir.x * sd * 0.8 + k.chargeDir.y * 0.6] });
          if (f.isPlayer) this.addFeed(`${sp.emoji} ${k.atkName('charge')}をくらった！ ${info.dmg}ダメージ`, 'bad');
          if (!f.alive) f.killedBy = `${k.name}の${k.atkName('charge')}`;
        }
        if (pd < 60) this.shake = Math.max(this.shake, 0.15);
        if (k.chargeLeft <= 0) k.stT = 0;
      } else if (k.atk === 'pounce' && !k.hitDone) {
        // 放物線を描いて着地点へ
        const t = Math.min(1, k.stT / 0.6);
        k.pos.x = k.leapFrom.x + (k.leapTo.x - k.leapFrom.x) * t;
        k.pos.z = k.leapFrom.y + (k.leapTo.y - k.leapFrom.y) * t;
        k.hop = Math.sin(t * Math.PI) * k.height * 0.45;
        if (t >= 1) {
          k.hop = 0;
          k.hitDone = true;
          k.stT = 0;
          this.kaijuStrike(k, 'pounce', k.zone!);
        }
      } else if (k.stT > 0.7 / rage) {
        k.state = 'recover';
        k.stT = 0;
        k.play('idle', 0.4);
      }
    } else if (k.state === 'recover') {
      if (k.stT > 0.8 / rage) {
        k.state = 'move';
        k.stT = 0;
        k.atkCd = KAIJU_ATK[k.atk || 'bite'].cd;
        k.lastAtk = k.atk;
        k.atk = null;
        k.zone = null;
      }
    }
    // 街の外には出ない・高さは地面に合わせる
    const lim = CITY.EXT - 18;
    k.pos.x = clamp(k.pos.x, -lim, lim);
    k.pos.z = clamp(k.pos.z, -lim, lim);
    k.pos.y += (Math.max(-1.5, this.world.terrain(k.pos.x, k.pos.z)) - k.pos.y) * Math.min(1, dt * 4);
    k.update(dt);
    // 足元の人は押し出す（体をすり抜けない）
    if (k.hop < 1) {
      for (const s of k.spheres) {
        if (s.c.y - s.r - k.pos.y > 2) continue;
        for (const f of this.near(s.c.x, s.c.z, nearBuf)) {
          if (!f.alive) continue;
          const dx = f.pos.x - s.c.x,
            dz = f.pos.z - s.c.z;
          const d = Math.hypot(dx, dz);
          const minD = s.r + R;
          if (d < minD && d > 0.001 && f.pos.y < s.c.y + s.r) {
            f.pos.x = s.c.x + (dx / d) * minD;
            f.pos.z = s.c.z + (dz / d) * minD;
          }
        }
      }
    }
  }

  /** 範囲攻撃の発動（かみつき・大地踏み・尻尾・咆哮・飛びかかりの着地） */
  kaijuStrike(k: Kaiju, a: KaijuAtk, zn: Zone) {
    const info = KAIJU_ATK[a];
    const nm = k.atkName(a);
    const pd = Math.hypot(this.player.pos.x - zn.x, this.player.pos.z - zn.z);
    // ふっとばしの起点: 咆哮・踏みつけ・着地は範囲の中心、かみつき・尻尾は怪獣の体から
    const ox = a === 'bite' || a === 'tail' ? k.pos.x : zn.x,
      oz = a === 'bite' || a === 'tail' ? k.pos.z : zn.z;
    for (const f of this.fighters) {
      if (!f.alive || f.pos.y > k.pos.y + 7 || !Kaiju.inZone(zn, f.pos.x, f.pos.z)) continue;
      const dx = f.pos.x - ox,
        dz = f.pos.z - oz;
      const l = Math.hypot(dx, dz) || 1;
      this.hurt(f, info.dmg, null, { knock: info.knock, dir: [dx / l, dz / l] });
      if (f.isPlayer) this.addFeed(`${k.species.emoji} ${nm}をくらった！ ${info.dmg}ダメージ`, 'bad');
      if (!f.alive) f.killedBy = `${k.name}の${nm}`;
    }
    if (a === 'stomp' || a === 'pounce') {
      const r = zn.kind === 'circle' ? zn.r : 10;
      this.addFx(new THREE.Vector3(zn.x, k.pos.y + 0.5, zn.z), 0xd8c8a0, 2, r / 2, 0.5);
      if (pd < 80) {
        this.shake = Math.max(this.shake, 0.7 * (1 - pd / 90));
        this.beep(55, 0.4, 'sawtooth', 0.08);
      }
    } else if (a === 'roar') {
      // 衝撃波の輪
      if (zn.kind === 'ring') for (const rr of [zn.r0, (zn.r0 + zn.r1) / 2, zn.r1]) this.addFx(new THREE.Vector3(zn.x, k.pos.y + 1, zn.z), 0xffe8c0, 1.2, rr / 2, 0.45);
      if (pd < 90) {
        this.shake = Math.max(this.shake, 0.5);
        this.beep(48, 0.9, 'sawtooth', 0.09);
      }
    } else if (pd < 50) this.shake = Math.max(this.shake, 0.3);
  }

  /** 怪獣の攻撃予告の範囲内なら、逃げる向きを返す */
  kaijuDanger(x: number, z: number): { x: number; z: number } | null {
    const k = this.kaiju;
    if (!k || k.state !== 'windup' || !k.zone) return null;
    return Kaiju.escapeDir(k.zone, x, z);
  }

  /** CPU: 怪獣討伐モードの行動。戻り値は移動速度 */
  aiKaiju(f: Fighter, dt: number): number {
    const ai = f.ai;
    const k = this.kaiju!;
    // 予告の範囲内なら逃げる（よけるかどうかは攻撃ごとに抽選）
    const dg = this.kaijuDanger(f.pos.x, f.pos.z);
    if (dg && (f.id * 7 + this.kaijuSerial * 13) % 100 < 80) {
      ai.mode = 'dodge';
      ai.tx = f.pos.x + dg.x * 8;
      ai.tz = f.pos.z + dg.z * 8;
      return 6.2;
    }
    if (!k.alive) {
      ai.mode = 'idle';
      ai.tx = f.pos.x;
      ai.tz = f.pos.z;
      return 0;
    }
    const hasWeapon = f.inv.some((i) => !isFood(i.def) && !i.def.weapon);
    if (ai.thinkT <= 0) {
      ai.thinkT = 0.5 + Math.random() * 0.4;
      // 武器が無いCPUは近くの日用品を拾いに行く
      if (!hasWeapon && f.inv.length < f.slotMax - 1) {
        let bp: Pickup | null = null,
          bd = 70 * 70;
        for (const p of this.pickups) {
          if (p.taken || p.kind !== 'item' || p.def!.weapon) continue;
          const d = (p.pos.x - f.pos.x) ** 2 + (p.pos.z - f.pos.z) ** 2;
          if (d < bd) {
            bd = d;
            bp = p;
          }
        }
        if (bp) {
          ai.mode = 'loot';
          ai.tx = bp.pos.x;
          ai.tz = bp.pos.z;
          return 5.2;
        }
      }
      ai.mode = 'kfight';
    }
    if (ai.mode === 'loot') return 5.2;
    ai.mode = 'kfight';
    const rg = this.held(f)?.def.ranged;
    const pt = k.nearestPoint(f.pos, rg ? Infinity : 5);
    const dx = pt.x - f.pos.x,
      dz = pt.z - f.pos.z;
    const d = Math.hypot(dx, dz);
    const aim = Math.atan2(dx, dz);
    // 一人ひとり違う角度から囲む
    const slot = f.id * 2.399;
    if (rg) {
      const want = clamp(rg.range * 0.6, 8, 16);
      f.yaw += angDiff(f.yaw, aim) * Math.min(1, dt * 6);
      if (ai.atkCd <= 0 && f.atkT <= 0 && d < rg.range * 0.9 && Math.abs(angDiff(f.yaw, aim)) < 0.4) {
        const from = new THREE.Vector3(f.pos.x, f.pos.y + 1.3, f.pos.z);
        if (this.clearLine(from, pt)) {
          this.startAttack(f, f.spCd <= 0 && Math.random() < CPU_SPECIAL_RATE);
          ai.atkCd = rg.rate + CPU_RANGED_CD[0] + Math.random() * CPU_RANGED_CD[1];
        } else ai.atkCd = 0.4;
      }
      ai.tx = pt.x - Math.sin(aim + Math.sin(slot) * 0.6) * want;
      ai.tz = pt.z - Math.cos(aim + Math.sin(slot) * 0.6) * want;
      return Math.abs(d - want) < 3 ? 0 : CPU_CHASE_SPEED;
    }
    // 近接: 足元まで近づいて殴る
    const reachD = d - (k.spheres.find((s) => s.c === pt)?.r ?? 2);
    if (reachD < 2.4) {
      f.yaw += angDiff(f.yaw, aim) * Math.min(1, dt * 7);
      if (ai.atkCd <= 0 && f.atkT <= 0 && Math.abs(angDiff(f.yaw, aim)) < 0.6) {
        this.startAttack(f, !!this.held(f) && f.spCd <= 0 && Math.random() < CPU_SPECIAL_RATE);
        ai.atkCd = CPU_ATK_CD[0] + Math.random() * CPU_ATK_CD[1];
      }
      ai.tx = f.pos.x;
      ai.tz = f.pos.z;
      return 0;
    }
    ai.tx = pt.x + Math.sin(slot) * 1.5;
    ai.tz = pt.z + Math.cos(slot) * 1.5;
    return CPU_CHASE_SPEED;
  }

  // ====== 更新 ======
  buildGrid() {
    const g = this.fgrid;
    g.clear();
    for (const f of this.fighters) {
      if (!f.alive) continue;
      const k = gkey(Math.floor(f.pos.x / 4), Math.floor(f.pos.z / 4));
      let a = g.get(k);
      if (!a) g.set(k, (a = []));
      a.push(f);
    }
  }
  /** (x,z) の周り3×3マスにいるファイター */
  near(x: number, z: number, out: Fighter[]) {
    out.length = 0;
    const ix = Math.floor(x / 4),
      iz = Math.floor(z / 4);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = this.fgrid.get(gkey(ix + a, iz + b));
        if (l) for (const f of l) out.push(f);
      }
    return out;
  }

  step(dt: number) {
    this.clock += dt;
    this.frameNo++;
    this.buildGrid();
    // フェーズ時間
    if (this.mode === 'trial') this.trialTick(dt);
    else if (this.phase !== 'ended') {
      this.tLeft -= dt;
      if (this.tLeft <= 0) {
        if (this.phase === 'prep') this.startMain();
        else this.endMatch();
      }
    }
    for (const f of this.fighters) {
      if (!f.isPlayer && f.alive && this.phase !== 'ended' && this.mode !== 'trial') this.aiUpdate(f, dt);
    }
    this.playerInput(dt);
    for (const f of this.fighters) this.updateFighter(f, dt);
    this.combatTick(dt);
    if (this.kaiju) this.kaijuTick(dt);
    // ピックアップ
    this.pickupTick(dt);
    this.updatePickups(dt, true);
    this.world.animated.forEach((fn) => fn(this.clock, dt));
    this.updateCamera(dt);
    updatePropLod(this.camera.position);
    // 影の追従
    const c = this.camFocus();
    this.sun.position.set(c.x + 28, c.y + 55, c.z + 18);
    this.sun.target.position.set(c.x, c.y, c.z);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      this.emitHud();
    }
  }

  playerInput(dt: number) {
    const p = this.player;
    // キーボードだけで視点操作（矢印キー）
    let lx = 0,
      ly = 0;
    // 左矢印＝左を向く／右矢印＝右を向く（マウスを左右に動かしたときと同じ向き）
    if (this.keys.has('ArrowLeft')) lx -= 1;
    if (this.keys.has('ArrowRight')) lx += 1;
    // 上矢印＝上を見る／下矢印＝下を見る（マウスを上下に動かしたときと同じ向き）
    if (this.keys.has('ArrowUp')) ly -= 1;
    if (this.keys.has('ArrowDown')) ly += 1;
    if (lx || ly) {
      const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.4 : 1;
      this.mouseDX += lx * 900 * fast * dt;
      this.mouseDY += ly * 560 * fast * dt;
    }
    const atkHeld = this.attackHeld || this.mouseAttack || this.keys.has('KeyJ') || this.keys.has('Enter') || this.keys.has('NumpadEnter');
    if (!p.alive) {
      // 幽霊カメラ操作（キーボードとタッチ操作の両方に対応）
      const g = this.ghost;
      g.yaw -= this.mouseDX * 0.0025;
      g.pitch = clamp(g.pitch - this.mouseDY * 0.0025, -1.4, 1.4);
      this.mouseDX = this.mouseDY = 0;
      if (g.free) {
        const sp = (this.keys.has('ShiftLeft') || this.touchSprint ? 40 : 14) * dt;
        const fw = new THREE.Vector3(Math.sin(g.yaw) * Math.cos(g.pitch), Math.sin(g.pitch), Math.cos(g.yaw) * Math.cos(g.pitch));
        const rt = new THREE.Vector3(-Math.cos(g.yaw), 0, Math.sin(g.yaw));
        let mx = this.touchMX,
          mz = this.touchMZ;
        if (this.keys.has('KeyW')) mz += 1;
        if (this.keys.has('KeyS')) mz -= 1;
        if (this.keys.has('KeyD')) mx += 1;
        if (this.keys.has('KeyA')) mx -= 1;
        const len = Math.hypot(mx, mz);
        if (len > 0) {
          mx /= len;
          mz /= len;
          g.pos.addScaledVector(fw, mz * sp);
          g.pos.addScaledVector(rt, mx * sp);
        }
        if (this.keys.has('Space')) g.pos.y += sp;
        if (this.keys.has('ControlLeft')) g.pos.y -= sp;
        const gh = this.world.terrain(g.pos.x, g.pos.z);
        g.pos.y = Math.max(g.pos.y, gh + 0.5);
      }
      return;
    }
    this.camYaw -= this.mouseDX * 0.0025;
    this.camPitch = clamp(this.camPitch + this.mouseDY * 0.0022, -0.6, 1.2);
    this.mouseDX = this.mouseDY = 0;
    if (atkHeld) this.startAttack(p, false);
    // 遠距離型を構えて撃っている間はカメラの向きを向く
    if (p.atkT > 0 && this.held(p)?.def.ranged) p.yaw = this.camYaw;
    let mx = this.touchMX,
      mz = this.touchMZ;
    if (this.keys.has('KeyW')) mz += 1;
    if (this.keys.has('KeyS')) mz -= 1;
    if (this.keys.has('KeyD')) mx += 1;
    if (this.keys.has('KeyA')) mx -= 1;
    const len = Math.hypot(mx, mz);
    const fx = Math.sin(this.camYaw),
      fz = Math.cos(this.camYaw);
    const rx = -Math.cos(this.camYaw),
      rz = Math.sin(this.camYaw);
    let wx = 0,
      wz = 0;
    if (len > 0) {
      wx = (fx * mz + rx * mx) / len;
      wz = (fz * mz + rz * mx) / len;
    }
    const sprint = this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.moveFighter(p, wx, wz, sprint ? 8.2 : 5.4, dt, true);
    if (this.keys.has('Space') && p.onGround) {
      p.vy = 8.2;
      p.onGround = false;
    }
  }

  moveFighter(f: Fighter, wx: number, wz: number, speed: number, dt: number, turn: boolean) {
    const slow = f.slowT > 0 ? 0.55 : 1;
    const water = this.world.water && this.world.water.test(f.pos.x, f.pos.z) && f.pos.y < this.world.water.y - 0.2 ? 0.6 : 1;
    const atkSlow = f.atkT > 0 ? (this.held(f)?.def.ranged ? 0.8 : 0.35) : 1;
    // 琵琶湖クッキーで速く、琵琶湖クッキーの箱が当たると遅く
    const buff = (f.spdT > 0 ? 1 + f.spdK : 1) * (f.boxSlowT > 0 ? f.boxSlowK : 1) * (f.char.id === 'neko' && f.skillT > 0 ? NEKO.speed : 1);
    const sp = speed * slow * water * atkSlow * buff;
    const moving = wx !== 0 || wz !== 0;
    if (moving) {
      const d = sp * dt;
      if (d > 0.3) {
        // 速すぎて壁をすり抜けないよう細かく分けて押し戻す
        const n = Math.ceil(d / 0.3);
        for (let i = 0; i < n; i++) {
          f.pos.x += (wx * d) / n;
          f.pos.z += (wz * d) / n;
          this.world.pushOut(f.pos, R, HGT, STEP);
        }
      } else {
        f.pos.x += wx * d;
        f.pos.z += wz * d;
      }
      if (turn && f.atkT <= 0) {
        const ty = Math.atan2(wx, wz);
        f.yaw += angDiff(f.yaw, ty) * Math.min(1, dt * 14);
      }
    }
    f.speed += ((moving ? clamp(sp / 8, 0.25, 1) : 0) - f.speed) * Math.min(1, dt * 10);
    if (moving) f.phase += dt * (6 + sp * 0.9);
  }

  updateFighter(f: Fighter, dt: number) {
    if (f.alive || f.deadT > 0) {
      // 重力・接地
      const w = this.world;
      w.pushOut(f.pos, R, HGT, STEP);
      f.vy -= G * dt;
      f.pos.y += f.vy * dt;
      if (f.vy > 0) {
        const c = w.ceilingAt(f.pos.x, f.pos.z, f.pos.y + HGT);
        if (f.pos.y + HGT + f.vy * dt >= c) f.vy = 0;
      }
      const gr = w.groundAt(f.pos.x, f.pos.z, f.pos.y, STEP);
      if (f.pos.y <= gr + 0.001) {
        f.pos.y = gr;
        f.vy = Math.max(0, f.vy < -2 ? 0 : f.vy);
        f.onGround = true;
      } else if (f.pos.y - gr > 0.08) f.onGround = false;
      else f.onGround = true;
      // 死亡地点の落下防止
      if (f.pos.y < -30) f.pos.y = 0;
    }
    // タイマー
    f.spCd = Math.max(0, f.spCd - dt);
    f.skillCd = Math.max(0, f.skillCd - dt);
    if (f.skillT > 0) {
      f.skillT -= dt;
      if (f.skillT <= 0) {
        f.skillCd = f.char.active.cd;
        if (f.rig.aura && (f.char.id === 'chaos' || f.char.id === 'minori')) f.rig.aura.userData.on = false;
      }
    }
    f.slowT = Math.max(0, f.slowT - dt);
    f.spdT = Math.max(0, f.spdT - dt);
    f.boxSlowT = Math.max(0, f.boxSlowT - dt);
    f.defT = Math.max(0, f.defT - dt);
    // 強い攻撃ほど長くよろける
    f.hitT = Math.max(0, f.hitT - dt * (3.2 - f.hitPow * 1.2));
    f.guardT = Math.max(0, f.guardT - dt);
    if (f.skillAnim > 0) f.skillAnim += dt * 2.2;
    if (f.skillAnim > 1) f.skillAnim = 0;
    if (f.alive) {
      // 継続ダメージ
      if (f.dotT > 0 && this.phase === 'main') {
        f.dotT -= dt;
        f.hp -= f.dotDps * dt;
        if (f.hp <= 0) this.eliminate(f, f.dotSrc, f.dotSrc ? `${f.dotSrc.name}の継続ダメージ` : '継続ダメージ');
      }
      if (f.pend) {
        f.pend.t -= dt;
        if (f.pend.t <= 0) {
          // 最後の一撃: コインドロップ (所持の5%)
          if (f.coins > 0) {
            const v = Math.max(1, Math.round(f.coins * 0.05));
            f.coins -= v;
            this.dropCoins(f.pos, v);
            if (f.isPlayer) this.addFeed(`攻撃を受けて🪙${v}落とした！`, 'warn');
          }
          f.pend = null;
        }
      }
      if (f.atkT > 0) {
        f.atkT += dt / f.atkDur;
        const k = f.atkKind;
        const u = f.atkT;
        if (f.atkSpecial && this.held(f)?.def.special.kind === 'combo') {
          const n = Math.floor(u * 3.2);
          if (n > f.atkHit && n <= 3) this.doHit(f);
        } else if (f.atkHit === 0 && u >= (k === 'special' ? 0.6 : k === 'punch' ? 0.35 : k === 'shake' ? 0.52 : 0.46)) this.doHit(f);
        if (f.atkT >= 1) {
          f.atkT = 0;
          if (f.atkSpecial && f.atkHit === 0) this.doHit(f);
          const hi = this.held(f);
          if (hi && hi.def.motion === 'shake' && hi.dur <= 0) this.breakHeld(f, `${hi.def.name}を使い切った！`);
        }
      }
      // 継続スキル（カオス）
      if (f.char.id === 'chaos' && f.skillT > 0 && this.phase === 'main') {
        for (const o of this.fighters) {
          if (o === f || !o.alive) continue;
          if (o.pos.distanceTo(f.pos) < 8) this.hurt(o, 3 * dt, f, { direct: false });
        }
      }
    }
    // ポーズ
    const st: PoseState = {
      t: this.clock + f.id,
      phase: f.phase,
      speed: f.alive ? f.speed : 0,
      air: f.onGround ? 0 : f.vy > 0 ? 1 : -1,
      atk: f.atkT,
      atkKind: f.atkKind,
      hit: f.hitT,
      hitX: f.hitX,
      hitZ: f.hitZ,
      hitPow: f.hitPow,
      dead: f.deadT,
      skill: f.skillAnim,
    };
    if (!f.alive && f.deadT > 0) f.deadT = Math.min(2, f.deadT + dt * 1.8);
    // 遠くのキャラは描画もアニメーション更新もしない（100人でも軽く）
    let vis = true;
    if (!this.debugCam && !f.isPlayer) {
      const c = this.camera.position;
      const dx = f.pos.x - c.x,
        dz = f.pos.z - c.z;
      vis = dx * dx + dz * dz < 160 * 160;
      f.rig.root.visible = vis;
    }
    if (vis) pose(f.rig, st);
    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.yaw;
    if (vis && f.rig.held) {
      const hi = this.held(f);
      if (hi?.def.ranged) this.aimHeld(f, f.rig.held, hi.def);
      else if (hi?.def.motion === 'shake') this.sprayHeld(f, f.rig.held, hi.def, dt);
    }
    if (f.nameplate) {
      // 名札は近くの人だけ（遠くの名札は読めないうえ描画回数が増える）
      const c = this.camera.position;
      f.nameplate.visible = f.alive && this.world.group.visible && (f.pos.x - c.x) ** 2 + (f.pos.z - c.z) ** 2 < 45 * 45;
      this.updatePlate(f);
    }
    // 他の人と衝突(押し合い)
    if (f.alive) {
      for (const o of this.near(f.pos.x, f.pos.z, nearBuf)) {
        if (o === f || !o.alive) continue;
        const dx = o.pos.x - f.pos.x,
          dz = o.pos.z - f.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < R * 2 && Math.abs(o.pos.y - f.pos.y) < 1.5 && d > 0.001) {
          const push = (R * 2 - d) * 0.5;
          f.pos.x -= (dx / d) * push;
          f.pos.z -= (dz / d) * push;
          // カオスパーク: ぶつかると20%で体力を削る
          if (f.char.id === 'chaos' && this.phase === 'main') {
            const cd = f.contactCd.get(o.id) || 0;
            if (cd <= this.clock) {
              f.contactCd.set(o.id, this.clock + 1);
              if (Math.random() < 0.2) {
                this.hurt(o, 4, f, { direct: false });
                if (f.isPlayer) this.addFeed('カオスパーク！ 相手の体力を削った', 'good');
              }
            }
          }
        }
      }
    }
  }

  combatTick(dt: number) {
    this.projTick(dt);
    if (this.drops.length) this.dropTick(dt);
  }

  pickupTick(_dt: number) {
    void _dt;
    // コインごとに近くのファイターだけ調べる（100人×コイン千個でも軽い）
    for (const p of this.pickups) {
      if (p.taken || p.kind !== 'coin') continue;
      for (const f of this.near(p.pos.x, p.pos.z, nearBuf)) {
        if (!f.alive) continue;
        const dx = p.pos.x - f.pos.x,
          dz = p.pos.z - f.pos.z;
        if (dx * dx + dz * dz < 1.7 * 1.7 && Math.abs(p.pos.y - (f.pos.y + 0.9)) < 1.8) {
          this.pickup(f, p);
          if (p.taken) break;
        }
      }
    }
  }

  nearestPickupItem(f: Fighter, range = 3.0): Pickup | null {
    let best: Pickup | null = null,
      bd = range * range;
    for (const p of this.pickups) {
      if (p.taken || p.kind !== 'item') continue;
      const dx = p.pos.x - f.pos.x,
        dz = p.pos.z - f.pos.z,
        dy = p.pos.y - f.pos.y;
      if (dy > 2.8 || dy < -1.5) continue;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  // ====== CPU AI ======
  aiUpdate(f: Fighter, dt: number) {
    const ai = f.ai;
    ai.thinkT -= dt;
    ai.atkCd -= dt;
    // スタック検出（0.6秒ごとに、進もうとしているのに動けていないか調べる）
    ai.stuckT += dt;
    if (ai.stuckT > 0.6) {
      const moved = Math.hypot(f.pos.x - ai.lastX, f.pos.z - ai.lastZ);
      const trying = f.speed > 0.2 && ai.mode !== 'idle';
      if (moved < 0.6 && trying) {
        ai.stuckN++;
        ai.avoidT = 0; // 次のフレームで向きを選び直す
        ai.jumpT = 0.05;
        if (ai.stuckN >= 3) {
          // 何度も引っかかる → 今の目的地はあきらめて、来た方向の反対側へ
          const fx = Math.sin(f.yaw),
            fz = Math.cos(f.yaw);
          const side = (Math.random() - 0.5) * 2;
          ai.gx = f.pos.x - fx * 18 + fz * side * 14;
          ai.gz = f.pos.z - fz * 18 - fx * side * 14;
          ai.giveT = 2.2 + Math.random() * 1.5;
          ai.stuckN = 0;
          if (ai.mode === 'fight') {
            ai.target = null;
            ai.mode = 'wander';
          }
          ai.thinkT = Math.max(ai.thinkT, ai.giveT);
        }
      } else if (moved > 1.5) ai.stuckN = 0;
      ai.lastX = f.pos.x;
      ai.lastZ = f.pos.z;
      ai.stuckT = 0;
    }
    let tx = ai.tx,
      tz = ai.tz;
    let speed = 5.0;
    if (this.phase === 'prep') {
      if (ai.thinkT <= 0) {
        ai.thinkT = 0.8 + Math.random();
        if (f.inv.length >= ai.wantItems) {
          ai.mode = 'idle';
          // 入口付近で待機
          ai.tx = f.pos.x + (Math.random() - 0.5) * 6;
          ai.tz = clamp(f.pos.z + (Math.random() - 0.5) * 6, -25, 27);
        } else {
          // 近くの日用品へ(凶器は避ける)
          let best: Pickup | null = null,
            bd = 1e9;
          for (const p of this.pickups) {
            if (p.taken || p.kind !== 'item' || p.def!.weapon) continue;
            const d = (p.pos.x - f.pos.x) ** 2 + (p.pos.z - f.pos.z) ** 2 + (Math.abs(p.pos.y - f.pos.y) > 3 ? 900 : 0) + Math.random() * 80;
            if (d < bd) {
              bd = d;
              best = p;
            }
          }
          if (best) {
            ai.mode = 'item';
            ai.tx = best.pos.x;
            ai.tz = best.pos.z + 0.7;
          }
        }
      }
      if (ai.mode === 'item') {
        const p = this.nearestPickupItem(f, 2.4);
        if (p && !p.def!.weapon && f.inv.length < f.slotMax && f.inv.length < ai.wantItems) {
          this.pickup(f, p);
          ai.thinkT = 0;
        }
      }
      speed = 5.2;
    } else {
      // 本編
      const hpLow = f.hp < f.maxHp * 0.45;
      if (hpLow) {
        const hi = f.inv.findIndex((i) => i.def.heal);
        if (hi >= 0) this.equip(f, hi);
        else if (f.inv.length < f.slotMax) {
          const aff = HEALS.filter((h) => this.shopPrice(f, h) <= f.coins);
          if (aff.length) this.buy(f, aff[aff.length - 1].id);
        }
      }
      // 琵琶湖クッキー: 相手を追うときや逃げるときに食べる
      if (f.spdT <= 0 && (ai.target || hpLow) && Math.random() < dt * 0.6) {
        const ci = f.inv.findIndex((i) => i.def.speedBuff);
        if (ci >= 0) this.equip(f, ci);
      }
      // 装備選択
      if (this.held(f) === null && f.eq === -1 && ai.thinkT <= 0) {
        let bi = -1,
          bs = 0;
        f.inv.forEach((it, i) => {
          if (it.def.weapon || isFood(it.def)) return;
          const s = it.def.atk * Math.min(8, it.dur);
          if (s > bs) {
            bs = s;
            bi = i;
          }
        });
        if (bi >= 0) this.equip(f, bi);
      }
      if (this.kaiju) {
        speed = this.aiKaiju(f, dt);
      } else if (ai.thinkT <= 0) {
        ai.thinkT = 0.4 + Math.random() * 0.4;
        // ターゲット探索
        let best: Fighter | null = null,
          bd = 42;
        const onPlayer = this.fighters.filter((x) => x !== f && x.alive && !x.isPlayer && x.ai.target === this.player).length;
        const prevTarget = ai.target;
        for (const o of this.fighters) {
          if (o === f || !o.alive) continue;
          if (o.isPlayer && prevTarget !== o && onPlayer >= MAX_CPU_ON_PLAYER) continue;
          const d = o.pos.distanceTo(f.pos);
          if (d < bd && Math.abs(o.pos.y - f.pos.y) < 6) {
            bd = d;
            best = o;
          }
        }
        ai.target = best && f.hp > f.maxHp * 0.25 ? best : null;
        // 新しい相手を見つけたら、すぐには殴らず反応時間を置く
        if (ai.target && ai.target !== prevTarget) ai.atkCd = Math.max(ai.atkCd, CPU_REACT[0] + Math.random() * CPU_REACT[1]);
        if (ai.target) ai.mode = 'fight';
        else {
          // コイン/アイテムを探す
          let bp: Pickup | null = null,
            bpd = 55 * 55;
          for (const p of this.pickups) {
            if (p.taken) continue;
            if (p.kind === 'item' && (p.def!.weapon || f.inv.length >= f.slotMax - 2 || Math.random() < 0.5)) continue;
            const d = (p.pos.x - f.pos.x) ** 2 + (p.pos.z - f.pos.z) ** 2 + Math.random() * 300;
            if (d < bpd) {
              bpd = d;
              bp = p;
            }
          }
          if (bp) {
            ai.mode = 'loot';
            ai.tx = bp.pos.x;
            ai.tz = bp.pos.z;
          } else if (ai.wait <= 0) {
            ai.mode = 'wander';
            const rc = CITY.RCS;
            const lim = CITY.EXT - 30;
            const rx = rc[Math.floor(Math.random() * rc.length)] + (Math.random() - 0.5) * 8;
            const rz = f.pos.z + (Math.random() - 0.5) * 120;
            if (Math.random() < 0.5) {
              ai.tx = rx;
              ai.tz = clamp(rz, -lim, lim);
            } else {
              ai.tx = clamp(f.pos.x + (Math.random() - 0.5) * 120, -lim, lim);
              ai.tz = rc[Math.floor(Math.random() * rc.length)] + (Math.random() - 0.5) * 8;
            }
            if (ai.tz > 96 && ai.tz < 144 && Math.abs(ai.tz - 120) < 20) ai.tz = 80;
          }
        }
        // スキル
        if (f.char.id === 'kusa' || f.char.id === 'chaos') {
          if (ai.target && f.skillCd <= 0 && f.skillT <= 0) this.useSkill(f);
          if (f.char.id === 'kusa' && f.skillCd <= 0 && f.skillT <= 0 && f.coins > 5) this.useSkill(f);
        }
        if (f.char.id === 'minori' && f.skillCd <= 0 && f.skillT <= 0 && ai.target && f.pos.distanceTo(ai.target.pos) < 12) this.useSkill(f);
        if (f.char.id === 'neko' && f.skillCd <= 0 && f.skillT <= 0 && ai.target && f.pos.distanceTo(ai.target.pos) < 14) this.useSkill(f);
        if (f.char.id === 'yagyu' && f.skillCd <= 0 && ai.target && ai.target.coins > 3 && f.pos.distanceTo(ai.target.pos) < 9) this.useSkill(f);
        if ((f.char.id === 'takeshi' || f.char.id === 'god') && !f.toggle && ai.target) {
          if (f.char.id === 'takeshi') this.useSkill(f);
        }
      }
      if (ai.mode === 'fight' && ai.target && ai.target.alive) {
        const o = ai.target;
        tx = o.pos.x;
        tz = o.pos.z;
        const d = Math.hypot(tx - f.pos.x, tz - f.pos.z);
        const aim = Math.atan2(tx - f.pos.x, tz - f.pos.z);
        const rg = this.held(f)?.def.ranged;
        if (rg && d > 2.2) {
          // 遠距離型: 距離を取って撃つ
          const want = clamp(rg.range * 0.45, 5, 13);
          f.yaw += angDiff(f.yaw, aim) * Math.min(1, dt * 7);
          if (d < rg.range * 0.85 && ai.atkCd <= 0 && f.atkT <= 0 && Math.abs(angDiff(f.yaw, aim)) < 0.35) {
            const from = new THREE.Vector3(f.pos.x, f.pos.y + 1.3, f.pos.z);
            if (this.clearLine(from, new THREE.Vector3(o.pos.x, o.pos.y + 1.0, o.pos.z))) {
              const sp = f.spCd <= 0 && Math.random() < CPU_SPECIAL_RATE;
              this.startAttack(f, sp);
              ai.atkCd = rg.rate + CPU_RANGED_CD[0] + Math.random() * CPU_RANGED_CD[1];
            } else ai.atkCd = 0.3;
          }
          if (d > 48) ai.mode = 'wander';
          const ux = (tx - f.pos.x) / (d || 1),
            uz = (tz - f.pos.z) / (d || 1);
          if (d > want + 3) {
            speed = CPU_CHASE_SPEED;
            ai.tx = tx;
            ai.tz = tz;
          } else if (d < want - 3) {
            speed = CPU_CHASE_SPEED * 0.7;
            ai.tx = f.pos.x - ux * 4;
            ai.tz = f.pos.z - uz * 4;
          } else {
            // 横に動いて的をしぼらせない
            if (Math.random() < dt * 0.5) ai.sideDir = -ai.sideDir || 1;
            speed = 3;
            ai.tx = f.pos.x - uz * 4 * (ai.sideDir || 1);
            ai.tz = f.pos.z + ux * 4 * (ai.sideDir || 1);
          }
        } else {
        if (d < 2.6) {
          f.yaw += angDiff(f.yaw, aim) * Math.min(1, dt * 7);
          // 相手の方を向ききってから攻撃
          if (ai.atkCd <= 0 && f.atkT <= 0 && Math.abs(angDiff(f.yaw, aim)) < 0.5) {
            const it = this.held(f);
            const sp = it && f.spCd <= 0 && Math.random() < CPU_SPECIAL_RATE;
            this.startAttack(f, !!sp);
            ai.atkCd = CPU_ATK_CD[0] + Math.random() * CPU_ATK_CD[1];
          }
        }
        if (d > 48) ai.mode = 'wander';
        speed = d < 2.2 ? 0 : CPU_CHASE_SPEED;
        ai.tx = tx;
        ai.tz = tz;
        }
      } else if (ai.mode === 'fight') ai.mode = 'wander';
      if (ai.mode === 'loot') {
        const p = this.nearestPickupItem(f, 2.4);
        if (p && !p.def!.weapon && f.inv.length < f.slotMax - 2) this.pickup(f, p);
        if (Math.hypot(ai.tx - f.pos.x, ai.tz - f.pos.z) < 1.5) ai.thinkT = 0;
      }
    }
    // 移動
    tx = ai.tx;
    tz = ai.tz;
    // 目的地をあきらめている間は別の方向へ（怪獣の攻撃をよけるときは除く）
    if (ai.giveT > 0) {
      ai.giveT -= dt;
      if (ai.mode !== 'dodge' && Math.hypot(ai.gx - f.pos.x, ai.gz - f.pos.z) > 1.5) {
        tx = ai.gx;
        tz = ai.gz;
        speed = Math.max(speed, 4.6);
      } else ai.giveT = 0;
    }
    let dx = tx - f.pos.x,
      dz = tz - f.pos.z;
    const d = Math.hypot(dx, dz);
    if (ai.mode === 'idle' && d < 1) speed = 0;
    if (d < 1.0 && ai.mode !== 'fight') {
      speed = 0;
      if (ai.mode === 'wander') ai.thinkT = Math.min(ai.thinkT, 0.2);
    }
    if (d > 0.001) {
      dx /= d;
      dz /= d;
    }
    // 壁よけ: 進む先を何本か調べて、ふさがっていたら通れる向きを探してそちらを向く
    let avoiding = false;
    if (speed > 0 && d > 0.001) {
      const probe = (this.frameNo + f.id) % 2 === 0;
      if (ai.avoidT > 0) {
        ai.avoidT -= dt;
        // 本来の向きが空いたら、すぐに戻る
        if (probe && this.pathClear(f, dx, dz, 2.4) === 'clear') ai.avoidT = 0;
        else {
          dx = ai.avoidX;
          dz = ai.avoidZ;
          avoiding = true;
        }
      } else if (probe || ai.stuckN > 0) {
        const c = this.pathClear(f, dx, dz, 2.4);
        if (c === 'low') {
          // 低い段差は飛び越える
          if (f.onGround) ai.jumpT = 0.01;
        } else if (c === 'blocked') {
          const dir = this.findOpenDir(f, dx, dz);
          ai.avoidX = dir.x;
          ai.avoidZ = dir.z;
          ai.avoidT = dir.back ? 0.9 : 0.45 + Math.random() * 0.35;
          dx = dir.x;
          dz = dir.z;
          avoiding = true;
        }
      }
    }
    if (ai.jumpT > 0) {
      ai.jumpT -= dt;
      if (f.onGround && ai.jumpT <= 0) {
        f.vy = 8;
        f.onGround = false;
      }
    }
    if (f.atkT > 0 && f.atkKind === 'special') speed = 0;
    // 戦闘中は相手の方を向いたまま動くが、壁よけ中・あきらめ中は進む方向を向く
    const faceMove = avoiding || ai.giveT > 0 || (ai.mode !== 'fight' && ai.mode !== 'kfight');
    this.moveFighter(f, dx * (speed > 0 ? 1 : 0), dz * (speed > 0 ? 1 : 0), speed, dt, faceMove);
  }

  /** CPUの進路チェック: 向き(dx,dz)へ dist m 先までに壁があるか。低い段差なら 'low' */
  pathClear(f: Fighter, dx: number, dz: number, dist: number): 'clear' | 'low' | 'blocked' {
    const w = this.world;
    const y0 = f.pos.y + STEP,
      y1 = f.pos.y + HGT;
    let low = false;
    for (const t of [0.75, dist * 0.55, dist]) {
      const top = w.blockTop(f.pos.x + dx * t, f.pos.z + dz * t, y0, y1, R);
      if (top === -Infinity) continue;
      if (top - f.pos.y <= 1.15 && t > 0.5) low = true;
      else return 'blocked';
    }
    return low ? 'low' : 'clear';
  }

  /** 壁にぶつかったときに通れる向きを探す（左右交互に角度を広げ、同じ側を優先して壁沿いに回り込む） */
  findOpenDir(f: Fighter, dx: number, dz: number): { x: number; z: number; back: boolean } {
    const ai = f.ai;
    const base = Math.atan2(dx, dz);
    const sd = ai.sideDir || 1;
    for (const mag of [0.55, 1.0, 1.45, 1.9, 2.4]) {
      for (const sgn of [sd, -sd]) {
        const a = base + mag * sgn;
        const x = Math.sin(a),
          z = Math.cos(a);
        if (this.pathClear(f, x, z, 2.6) !== 'blocked') {
          ai.sideDir = sgn;
          return { x, z, back: false };
        }
      }
    }
    // どこもふさがっている → 振り返る
    ai.sideDir = -sd;
    return { x: -dx, z: -dz, back: true };
  }

  // ====== カメラ ======
  debugCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  __bld = placedBuildings;
  debugGallery(defs: ItemDef[], cols: number, y = 30) {
    const grp = new THREE.Group();
    const plat = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.6 }));
    plat.position.set(0, y - 0.1, 0);
    grp.add(plat);
    defs.forEach((d, i) => {
      const o = itemTemplate(d).clone();
      const c = i % cols,
        r = Math.floor(i / cols);
      o.position.set((c - (cols - 1) / 2) * 0.62, y, -r * 0.7 + 1.0);
      o.rotation.y = -0.5;
      grp.add(o);
    });
    this.scene.add(grp);
    this.phase = 'ended';
    this.player.rig.root.visible = false;
    this.debugCam = { pos: new THREE.Vector3(0, y + 1.9, 3.3), look: new THREE.Vector3(0, y + 0.2, -0.6) };
  }
  debugLineup() {
    this.phase = 'ended';
    const y = 30;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.6 }));
    plat.position.set(0, y - 0.1, 0);
    this.scene.add(plat);
    const fs = [this.player, ...this.fighters.filter((f) => !f.isPlayer)].slice(0, 5);
    const ids = ['takeshi', 'kusa', 'chaos', 'yagyu', 'god', 'minori', 'neko'];
    const picks = ids.map((id) => this.fighters.find((f) => f.char.id === id && !f.isPlayer) || this.makeFighter(CHARS.find((c) => c.id === id)!, id, false));
    void fs;
    picks.forEach((f, i) => {
      f.pos.set((i - 2) * 1.5, y, 0);
      f.vy = 0;
      f.yaw = 0.25 * (2 - i) * 0.5;
      f.rig.root.visible = true;
      f.speed = 0;
      f.alive = true;
      if (i === 1) {
        f.atkT = 0.4;
        f.atkKind = 'swing';
      }
      if (i === 2) f.speed = 1;
      if (i === 3) {
        const d = ITEMS.find((it) => it.model === 'pan')!;
        f.inv.push({ def: d, dur: 10 });
        f.eq = 0;
        this.refreshHeld(f);
      }
      if (i === 4) {
        const d = ITEMS.find((it) => it.model === 'umbrella')!;
        f.inv.push({ def: d, dur: 10 });
        f.eq = 0;
        this.refreshHeld(f);
      }
    });
    this.world.pushOut = () => {};
    this.world.groundAt = () => y;
    this.debugCam = { pos: new THREE.Vector3(0, y + 1.5, 4.2), look: new THREE.Vector3(0, y + 0.95, 0) };
  }
  updateCamera(dt: number) {
    const cam = this.camera;
    if (this.debugCam) {
      cam.position.copy(this.debugCam.pos);
      cam.lookAt(this.debugCam.look);
      return;
    }
    const p = this.player;
    const w = this.world;
    if (p.alive) {
      const h = p.char.height;
      this.camSmoothY += (p.pos.y - this.camSmoothY) * Math.min(1, dt * 10);
      if (Math.abs(this.camSmoothY - p.pos.y) > 3) this.camSmoothY = p.pos.y;
      const target = new THREE.Vector3(p.pos.x, this.camSmoothY + h * 0.88, p.pos.z);
      // 右肩越し
      const rx = -Math.cos(this.camYaw),
        rz = Math.sin(this.camYaw);
      target.x += rx * -0.5;
      target.z += rz * -0.5;
      const cp = Math.cos(this.camPitch);
      const dir = new THREE.Vector3(-Math.sin(this.camYaw) * cp, Math.sin(this.camPitch), -Math.cos(this.camYaw) * cp);
      let dist = this.camDist;
      const hit = w.raycast(target, dir, dist + 0.4);
      dist = Math.min(dist, Math.max(0.6, hit - 0.35));
      // 地形（丘の斜面など）がカメラと自分の間に入ったら手前に寄せる（地面の裏側が見えるバグ対策）
      for (let k = 1; k <= 8; k++) {
        const t = (dist * k) / 8;
        const sx = target.x + dir.x * t,
          sz = target.z + dir.z * t;
        if (target.y + dir.y * t < w.terrain(sx, sz) + 0.35) {
          dist = Math.max(0.6, t - dist / 8);
          break;
        }
      }
      cam.position.copy(target).addScaledVector(dir, dist);
      const gy = w.terrain(cam.position.x, cam.position.z) + 0.3;
      if (cam.position.y < gy) cam.position.y = gy;
      if (this.shake > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake));
      cam.lookAt(target.x + Math.sin(this.camYaw) * 6 * 0, target.y, target.z);
      cam.lookAt(new THREE.Vector3(target.x, target.y - Math.sin(this.camPitch) * 0.2, target.z));
    } else {
      const g = this.ghost;
      if (g.free) {
        cam.position.copy(g.pos);
        cam.rotation.order = 'YXZ';
        cam.rotation.set(g.pitch, g.yaw + Math.PI, 0);
        cam.rotation.y = g.yaw + Math.PI;
        cam.rotation.x = g.pitch;
      } else {
        const t = this.spectateTarget();
        const tp = t ? t.pos : p.pos;
        const target = new THREE.Vector3(tp.x, tp.y + 1.4, tp.z);
        const cp = Math.cos(-g.pitch);
        const dir = new THREE.Vector3(-Math.sin(g.yaw) * cp, Math.sin(-g.pitch), -Math.cos(g.yaw) * cp);
        let dist = 6;
        const hit = w.raycast(target, dir, dist + 0.4);
        dist = Math.min(dist, Math.max(0.8, hit - 0.35));
        cam.position.copy(target).addScaledVector(dir, dist);
        cam.lookAt(target);
      }
    }
  }

  // ====== 入力 ======
  setTouchMove(x: number, z: number) {
    this.touchMX = x;
    this.touchMZ = z;
  }

  setTouchSprint(on: boolean) {
    this.touchSprint = on;
  }

  touchJump() {
    const p = this.player;
    if (p?.alive && p.onGround) {
      p.vy = 8.2;
      p.onGround = false;
    }
  }

  touchInteract() {
    const p = this.player;
    if (!p?.alive) return;
    const it = this.nearestPickupItem(p);
    if (it) this.pickup(p, it);
  }

  resetTouch() {
    this.touchMX = 0;
    this.touchMZ = 0;
    this.touchSprint = false;
    this.attackHeld = false;
    this.mouseAttack = false;
  }

  onKey(e: KeyboardEvent, down: boolean) {
    if (down) this.keys.add(e.code);
    else this.keys.delete(e.code);
    if (!down) return;
    const p = this.player;
    if (!p.alive) {
      if (e.code === 'KeyE') this.ghost.target++;
      if (e.code === 'KeyQ') this.ghost.target--;
      if (e.code === 'KeyV') {
        this.ghost.free = !this.ghost.free;
        if (!this.ghost.free) this.ghost.yaw = this.camYaw;
        else {
          const t = this.spectateTarget();
          if (t) this.ghost.pos.copy(t.pos).add(new THREE.Vector3(0, 4, 0));
        }
      }
      return;
    }
    if (e.code === 'KeyE') {
      const it = this.nearestPickupItem(p);
      if (it) this.pickup(p, it);
    }
    if (e.code === 'KeyR') this.useSkill(p);
    if (e.code === 'KeyF' || e.code === 'KeyK') this.startAttack(p, true);
    if (e.code === 'KeyQ') this.equip(p, -1);
    if (e.code === 'KeyG') this.dropItem(p, p.eq);
    if (/^Digit[0-9]$/.test(e.code)) {
      const n = e.code === 'Digit0' ? 9 : parseInt(e.code.slice(5)) - 1;
      this.equip(p, p.eq === n ? -1 : n);
    }
  }
  onMouse(e: MouseEvent, down: boolean) {
    if (e.button === 0) this.mouseAttack = down;
    if (e.button === 2 && down && this.player.alive) this.startAttack(this.player, true);
  }

  // ====== HUD ======
  emitHud() {
    const p = this.player;
    if (!p) {
      this.onHud({ ...this.emptyHud(), loading: this.loading });
      return;
    }
    const near = p.alive ? this.nearestPickupItem(p) : null;
    const act = p.char.active;
    let skillState = '準備OK',
      skillFrac = 1;
    if (p.char.id === 'takeshi' || p.char.id === 'god') {
      skillState = p.toggle ? 'ON' : 'OFF';
      skillFrac = p.toggle ? 1 : 0;
    } else if (p.skillT > 0) {
      skillState = `発動中 ${p.skillT.toFixed(0)}s`;
      skillFrac = p.skillT / act.dur;
    } else if (p.skillCd > 0) {
      skillState = `CT ${p.skillCd.toFixed(0)}s`;
      skillFrac = 1 - p.skillCd / act.cd;
    }
    const ranking = this.mode === 'kaiju'
      ? [...this.fighters].sort((a, b) => b.kdmg - a.kdmg).map((f) => ({ name: f.name, coins: Math.round(f.kdmg), alive: f.alive, me: f === p }))
      : [...this.fighters]
          .sort((a, b) => (a.alive === b.alive ? b.coins - a.coins : a.alive ? -1 : 1))
          .map((f) => ({ name: f.name, coins: f.coins, alive: f.alive, me: f === p }));
    const k = this.kaiju;
    const boss = k ? { name: `${k.species.emoji} ${k.name}`, hp: Math.max(0, k.hp), maxHp: k.maxHp, x: k.pos.x - this.camFocus().x, z: k.pos.z - this.camFocus().z, enraged: k.enraged, warn: k.state === 'windup' && k.atk ? k.atkName(k.atk) : '' } : null;
    const dots: HudState['dots'] = [];
    const c = this.camFocus();
    for (const o of this.fighters) if (o !== p && o.alive && Math.hypot(o.pos.x - c.x, o.pos.z - c.z) < 70) dots.push({ x: o.pos.x - c.x, z: o.pos.z - c.z, e: true, c: false });
    for (const k of this.pickups) if (!k.taken && k.kind === 'coin' && Math.hypot(k.pos.x - c.x, k.pos.z - c.z) < 60) dots.push({ x: k.pos.x - c.x, z: k.pos.z - c.z, e: false, c: true });
    const sp = this.held(p);
    const spec = this.spectateTarget();
    this.onHud({
      phase: this.phase,
      timeLeft: Math.max(0, this.tLeft),
      hp: Math.max(0, p.hp),
      maxHp: p.maxHp,
      coins: p.coins,
      slotMax: p.slotMax,
      inv: p.inv.map((i) => ({ name: i.def.name, attr: i.def.attr, type: i.def.type, dur: i.dur, maxDur: i.def.maxDur, atk: i.def.atk, special: i.def.special.name, heal: i.def.heal || 0, buff: i.def.speedBuff?.k ?? 0, model: i.def.model, color: i.def.color, ranged: !!i.def.ranged })),
      mode: this.mode,
      ranged: !!sp?.def.ranged,
      hitMark: this.hitMark,
      eq: p.eq,
      skillName: act.name,
      skillState,
      skillReady: (p.char.id === 'takeshi' || p.char.id === 'god') ? true : p.skillCd <= 0 && p.skillT <= 0 && this.phase === 'main',
      skillFrac,
      spFrac: sp ? 1 - p.spCd / 6 : 0,
      toggle: p.toggle,
      alive: p.alive,
      aliveCount: this.fighters.filter((f) => f.alive).length,
      total: this.fighters.length,
      ranking,
      feed: this.feed.filter((f) => this.clock - f.t < 12),
      prompt: near ? `E：拾う  ${near.def!.name} ${near.def!.attr}／${near.def!.type}` : '',
      hurt: this.hurtFlash,
      specName: sp ? sp.def.special.name : '',
      spectating: this.ghost.free ? '自由カメラ' : spec ? spec.name : '',
      freeCam: this.ghost.free,
      px: c.x,
      pz: c.z,
      yaw: p.alive ? this.camYaw : this.ghost.yaw,
      dots,
      shop: HEALS.map((h) => ({ id: h.id, name: h.name, price: this.shopPrice(p, h), heal: h.heal || 0, desc: h.heal_desc || '', model: h.model, color: h.color })),
      winner: this.winner,
      place: this.place,
      inWater: !!(this.world.water && this.world.water.test(p.pos.x, p.pos.z) && p.pos.y < this.world.water.y),
      locked: this.locked,
      loading: this.loading,
      boss,
      result: this.result,
      buffs: [
        ...(p.spdT > 0 ? [{ icon: '💨', label: `移動速度+${Math.round(p.spdK * 100)}%`, t: p.spdT, good: true }] : []),
        ...(p.boxSlowT > 0 ? [{ icon: '🐢', label: `移動速度-${Math.round((1 - p.boxSlowK) * 100)}%`, t: p.boxSlowT, good: false }] : []),
        ...(p.defT > 0 ? [{ icon: '🧴', label: `防御力-${Math.round(p.defK * 100)}%`, t: p.defT, good: false }] : []),
      ],
      trialName: this.trialDef?.name ?? '',
    });
  }
  emptyHud(): HudState {
    return { phase: 'prep', timeLeft: 0, hp: 100, maxHp: 100, coins: 0, slotMax: 10, inv: [], eq: -1, skillName: '', skillState: '', skillReady: false, skillFrac: 0, spFrac: 0, toggle: false, alive: true, aliveCount: 0, total: 0, ranking: [], feed: [], prompt: '', hurt: 0, specName: '', spectating: '', freeCam: false, px: 0, pz: 0, yaw: 0, dots: [], shop: [], winner: '', place: 0, inWater: false, locked: false, loading: '', mode: this.mode, ranged: false, hitMark: 0, boss: null, result: '', buffs: [], trialName: '' };
  }

  dispose() {
    this.disposed = true;
    this.kaiju?.dispose();
    cancelAnimationFrame(this.raf);
    // 使い回す街を次のゲームへ渡せるよう、このシーンから外しておく
    if (this.city) this.scene.remove(this.city.group);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
