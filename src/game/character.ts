import * as THREE from 'three';
import { Builder } from './builder';
import { solid, fabricMat } from './textures';
import type { CharDef } from './data';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getCharacterAsset, type ClipKey, type CharacterEntry } from './assets';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeCatHead, makeCatTail, wagTail, removeHead } from './neko';

const PI = Math.PI;
const LG = (pts: number[][], seg = 20) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(p[0], p[1])),
    seg,
  );
function ell(rx: number, ry: number, rz: number, ws = 20, hs = 14) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  return g;
}
function rrect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
function extG(s: THREE.Shape, depth: number, bev = 0.002) {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function tubeG(pts: number[][], r: number, seg = 16) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), seg, r, 8, false);
}

function headGeo() {
  const g = new THREE.SphereGeometry(1, 36, 26);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = y < 0 ? 1 - 0.28 * Math.pow(-y, 1.3) : 1;
    x *= 0.088 * k;
    z *= 0.1 * (y < 0 ? 1 - 0.12 * -y : 1);
    // 顎の形
    if (y < -0.75) {
      const t = (-y - 0.75) / 0.25;
      x *= 1 - 0.25 * t;
    }
    p.setXYZ(i, x, y * 0.115, z);
  }
  g.computeVertexNormals();
  return g;
}
/** 顔の表面のZ座標 (頭中心基準) */
function fz(x: number, y: number) {
  const yy = y / 0.115;
  const k = yy < 0 ? 1 - 0.28 * Math.pow(-yy, 1.3) : 1;
  const xx = x / (0.088 * k);
  const zz = Math.sqrt(Math.max(0, 1 - xx * xx - yy * yy));
  return zz * 0.1 * (yy < 0 ? 1 - 0.12 * -yy : 1);
}

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  b: Record<string, THREE.Group>;
  hold: THREE.Group;
  held: THREE.Object3D | null;
  def: CharDef;
  height: number;
  aura?: THREE.Mesh;
  halo?: THREE.Object3D;
  /** ネコ田のしっぽ */
  tail?: THREE.Object3D;
  glow?: THREE.PointLight;
  /** GLBモデル使用時 */
  glb?: {
    mixer: THREE.AnimationMixer;
    actions: Partial<Record<ClipKey, THREE.AnimationAction>>;
    weights: Record<ClipKey, number>;
    lastT: number;
    /** 被ダメージモーションで動かすボーン（アニメーションで毎フレーム上書きされるものだけ） */
    hb?: { torso?: THREE.Object3D; spine?: THREE.Object3D; neck?: THREE.Object3D; head?: THREE.Object3D; armL?: THREE.Object3D; armR?: THREE.Object3D; legL?: THREE.Object3D; legR?: THREE.Object3D; knL?: THREE.Object3D; knR?: THREE.Object3D };
  };
}

const CLIP_KEYS: ClipKey[] = ['idle', 'walk', 'run', 'jump', 'punch', 'slash', 'death', 'cheer'];
const DEFAULT_CLIPS: Record<ClipKey, string[]> = {
  idle: ['Idle', 'Man_Idle', 'Female_Idle'],
  walk: ['Walk', 'Man_Walk', 'Female_Walk'],
  run: ['Run', 'Man_Run', 'Female_Run'],
  jump: ['Jump', 'Man_Jump', 'Female_Jump'],
  punch: ['Punch', 'Man_Punch', 'Female_Punch'],
  slash: ['SwordSlash', 'Man_SwordSlash', 'Female_SwordSlash', 'Sword_Slash'],
  death: ['Death', 'Man_Death', 'Female_Death'],
  cheer: ['Clapping', 'Man_Clapping', 'Female_Clapping'],
};

const glbMatCache = new Map<string, Map<string, THREE.Material>>();
function glbMaterial(def: CharDef, entry: CharacterEntry, src: THREE.Material): THREE.Material {
  let byName = glbMatCache.get(def.id);
  if (!byName) glbMatCache.set(def.id, (byName = new Map()));
  const hit = byName.get(src.uuid);
  if (hit) return hit;
  const m = (src as THREE.MeshStandardMaterial).clone();
  const name = src.name || '';
  const col = entry.colors?.[name];
  if (col) m.color.set(col);
  const em = entry.emissive?.[name];
  if (em) {
    m.emissive = new THREE.Color(em);
    m.emissiveIntensity = 0.8;
  }
  m.metalness = /gold|metal|details/i.test(name) && col ? m.metalness : 0;
  m.roughness = /skin/i.test(name) ? 0.55 : /eye/i.test(name) ? 0.2 : 0.82;
  byName.set(src.uuid, m);
  return m;
}

/** three.js はノード名の「.」等を取り除くので、比較用に正規化する */
const normBone = (n: string) => n.replace(/[^a-z0-9]/gi, '').toLowerCase();

/** 読み込んだGLBからキャラクターを作る（スキンメッシュ＋アニメーション） */
function makeGlbRig(def: CharDef, entry: CharacterEntry, gltf: GLTF): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const model = cloneSkinned(gltf.scene) as THREE.Group;
  // 身長に合わせてスケール
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const h = Math.max(0.1, box.max.y - box.min.y);
  const sc = def.height / h;
  model.scale.multiplyScalar(sc);
  model.position.y -= box.min.y * sc;
  body.add(model);
  const bones: Record<string, THREE.Object3D> = {};
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[normBone(o.name)] = o;
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((mm) => glbMaterial(def, entry, mm)) : glbMaterial(def, entry, mesh.material);
    }
  });
  if (def.id === 'neko') {
    // ネコ田: 人の頭と髪と目を外して、猫の頭に付け替える
    model.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const nm = (mesh.material as THREE.Material).name || '';
      if (/hair|eye/i.test(nm)) mesh.visible = false;
      else removeHead(mesh);
    });
  }
  root.updateMatrixWorld(true);
  // ボーンのワールドスケールを打ち消して、取り付け物を実寸で扱えるようにする
  const attach = (boneName: string | undefined, fallbacks: string[]) => {
    const bone = (boneName && bones[normBone(boneName)]) || fallbacks.map((n) => bones[normBone(n)]).find(Boolean) || body;
    const g = new THREE.Group();
    const ws = new THREE.Vector3();
    bone.getWorldScale(ws);
    g.scale.setScalar(1 / (ws.x || 1));
    bone.add(g);
    return g;
  };
  const hold = attach(entry.hold?.bone, ['Palm.R', 'MiddleHand.R', 'hand_r', 'RightHand', 'mixamorigRightHand']);
  const hp = entry.hold?.position ?? [0, 0.1, 0.02];
  const hr = entry.hold?.rotation ?? [PI / 2, 0, 0];
  const holdInner = new THREE.Group();
  holdInner.position.set(hp[0], hp[1], hp[2]);
  holdInner.rotation.set(hr[0], hr[1], hr[2]);
  hold.add(holdInner);
  const headG = attach(entry.headBone, ['Head', 'head', 'mixamorigHead']);
  const b: Record<string, THREE.Group> = { body, head: headG };
  let tail: THREE.Object3D | undefined;
  if (def.id === 'neko') {
    // 取り付け時の姿勢でキャラの向きにそろえる
    const align = (g: THREE.Object3D) => g.quaternion.copy(g.parent!.getWorldQuaternion(new THREE.Quaternion()).invert());
    const head = makeCatHead();
    const hg = new THREE.Group();
    headG.add(hg);
    align(hg);
    head.position.set(0, 0.085, 0.012);
    hg.add(head);
    const hips = attach(undefined, ['Hips', 'hips', 'mixamorigHips', 'pelvis']);
    align(hips);
    tail = makeCatTail();
    tail.position.set(0, -0.02, -0.1);
    hips.add(tail);
  }

  const mixer = new THREE.AnimationMixer(model);
  const actions: Partial<Record<ClipKey, THREE.AnimationAction>> = {};
  for (const k of CLIP_KEYS) {
    const names = entry.clips?.[k] ? [entry.clips[k]!] : DEFAULT_CLIPS[k];
    const clip = gltf.animations.find((a) => names.includes(a.name)) || gltf.animations.find((a) => names.some((n) => a.name.toLowerCase().includes(n.toLowerCase())));
    if (!clip) continue;
    const a = mixer.clipAction(clip);
    a.enabled = true;
    a.setEffectiveWeight(0);
    if (k === 'death' || k === 'jump' || k === 'punch' || k === 'slash' || k === 'cheer') {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    a.play();
    actions[k] = a;
  }
  const weights = Object.fromEntries(CLIP_KEYS.map((k) => [k, k === 'idle' ? 1 : 0])) as Record<ClipKey, number>;
  actions.idle?.setEffectiveWeight(1);
  // 走りと歩きはランダムな位相から（群衆がシンクロしないように）
  for (const k of ['idle', 'walk', 'run'] as ClipKey[]) {
    const a = actions[k];
    if (a) a.time = Math.random() * a.getClip().duration;
  }

  // アニメーションのトラックがあるボーンだけ被ダメージモーションに使う（上書きされないボーンは揺れが溜まるため）
  const tracked = new Set<string>();
  for (const a of Object.values(actions)) for (const t of a!.getClip().tracks) tracked.add(normBone(t.name.split('.').slice(0, -1).join('.')));
  const pick = (...names: string[]) => {
    for (const n of names) {
      const k = normBone(n);
      if (bones[k] && tracked.has(normBone(bones[k].name))) return bones[k];
    }
    return undefined;
  };
  const hb = {
    torso: pick('Torso', 'Spine2', 'mixamorigSpine2', 'chest'),
    spine: pick('Abdomen', 'Spine', 'mixamorigSpine', 'spine'),
    neck: pick('Neck', 'mixamorigNeck', 'neck'),
    head: pick('Head', 'mixamorigHead', 'head'),
    armL: pick('UpperArm.L', 'mixamorigLeftArm', 'upperarm_l'),
    armR: pick('UpperArm.R', 'mixamorigRightArm', 'upperarm_r'),
    legL: pick('UpperLeg.L', 'mixamorigLeftUpLeg', 'thigh_l'),
    legR: pick('UpperLeg.R', 'mixamorigRightUpLeg', 'thigh_r'),
    knL: pick('LowerLeg.L', 'mixamorigLeftLeg', 'calf_l'),
    knR: pick('LowerLeg.R', 'mixamorigRightLeg', 'calf_r'),
  };
  const rig: Rig = { root, body, b, hold: holdInner, held: null, def, height: def.height, tail, glb: { mixer, actions, weights, lastT: -1, hb } };
  addSpecialFx(rig, def, headG, body);
  return rig;
}

/** 神の輪っか・オーラ、カオスのオーラ */
/** みのりのバリアの見た目を更新 */
function minoriShield(aura: THREE.Mesh, on: boolean, t: number) {
  aura.visible = on;
  if (!on) return;
  (aura.material as THREE.MeshBasicMaterial).opacity = 0.09 + 0.04 * Math.sin(t * 5);
  const fr = aura.children[0] as THREE.LineSegments | undefined;
  if (fr) (fr.material as THREE.LineBasicMaterial).opacity = 0.45 + 0.2 * Math.sin(t * 7);
  aura.rotation.y = t * 0.7;
}

function addSpecialFx(rig: Rig, def: CharDef, headG: THREE.Object3D, body: THREE.Object3D) {
  if (def.id === 'god') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 36), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    halo.position.set(0, rig.glb ? 0.33 : 0.32, -0.02);
    halo.rotation.x = PI / 2 - 0.2;
    headG.add(halo);
    rig.halo = halo;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.set(0.75, 1.1, 0.75);
    aura.position.y = 0.95;
    body.add(aura);
    rig.aura = aura;
  }
  if (def.id === 'chaos') {
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc020f0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.set(1.8, 1.2, 1.8);
    aura.position.y = 0.9;
    body.add(aura);
    rig.aura = aura;
  }
  if (def.id === 'minori') {
    // ディスフィールド: 六角形のバリア（半透明の殻＋光るフレーム）
    const aura = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0x6ad8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.005, 1)), new THREE.LineBasicMaterial({ color: 0xbff0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.add(frame);
    aura.scale.set(0.95, 1.12, 0.95);
    aura.position.y = 0.88;
    aura.visible = false;
    body.add(aura);
    rig.aura = aura;
  }
}

/** 被ダメージの揺れの大きさ: 一瞬でのけぞって、ゆっくり戻る */
function hitEnv(p: PoseState) {
  const h = p.hit;
  const e = h > 0.84 ? (1 - h) / 0.16 : h / 0.84;
  return ease(Math.min(1, e)) * (p.hitPow ?? 0.5);
}
/** 押された向き（キャラ基準） */
function hitDirOf(p: PoseState) {
  let x = p.hitX ?? 0,
    z = p.hitZ ?? -1;
  const l = Math.hypot(x, z);
  if (l < 1e-4) return { x: 0, z: -1 };
  x /= l;
  z /= l;
  return { x, z };
}
const _ax = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _Y = new THREE.Vector3(0, 1, 0);
/** キャラ基準の軸まわりにボーンを回す（アニメーションの上に重ねる） */
function turnBone(bone: THREE.Object3D | undefined, yaw: number, ax: number, ay: number, az: number, ang: number) {
  if (!bone || !bone.parent || Math.abs(ang) < 1e-4) return;
  _ax.set(ax, ay, az).applyAxisAngle(_Y, yaw);
  bone.parent.getWorldQuaternion(_pq);
  _ax.applyQuaternion(_pq.invert()).normalize();
  bone.quaternion.premultiply(_q.setFromAxisAngle(_ax, ang));
}
/** GLBキャラの被ダメージモーション: 押された方へのけぞり、頭が振られ、腕が浮き、膝が抜ける */
function hitReactGlb(rig: Rig, p: PoseState) {
  const hb = rig.glb?.hb;
  const e = hitEnv(p);
  const d = hitDirOf(p);
  // 押された向き d へ上半身が倒れる回転軸 = 上 × d
  const ax = d.z,
    az = -d.x;
  const yaw = rig.root.rotation.y;
  const wob = Math.sin((1 - p.hit) * PI * 4) * (1 - p.hit) * 0.25;
  if (hb) {
    turnBone(hb.spine, yaw, ax, 0, az, e * 0.32);
    turnBone(hb.torso, yaw, ax, 0, az, e * 0.4 + wob * e);
    // 横から当たると体がねじれる
    turnBone(hb.torso, yaw, 0, 1, 0, -d.x * e * 0.35);
    turnBone(hb.neck, yaw, ax, 0, az, e * 0.3);
    turnBone(hb.head, yaw, ax, 0, az, e * 0.45 - wob * e * 1.5);
    turnBone(hb.head, yaw, 0, 0, 1, Math.sin((1 - p.hit) * PI * 3) * e * 0.25);
    // 腕は勢いで外へ跳ね上がる
    turnBone(hb.armL, yaw, 0, 0, 1, e * 0.9);
    turnBone(hb.armR, yaw, 0, 0, 1, -e * 0.9);
    turnBone(hb.armL, yaw, ax, 0, az, e * 0.5);
    turnBone(hb.armR, yaw, ax, 0, az, e * 0.5);
    // 膝が抜けて腰が落ちる
    turnBone(hb.legL, yaw, 1, 0, 0, -e * 0.35);
    turnBone(hb.legR, yaw, 1, 0, 0, -e * 0.35);
    turnBone(hb.knL, yaw, 1, 0, 0, e * 0.6);
    turnBone(hb.knR, yaw, 1, 0, 0, e * 0.6);
  }
  // 体全体も押された方へ少しずれて傾く
  rig.body.position.x += d.x * e * 0.1;
  rig.body.position.z += d.z * e * 0.1;
  rig.body.position.y -= e * 0.07;
  rig.body.rotation.x += d.z * e * 0.12;
  rig.body.rotation.z += -d.x * e * 0.12;
}

/** GLBキャラのアニメーション制御（ゲームの状態 → クリップの重みと再生位置） */
function poseGlb(rig: Rig, p: PoseState) {
  const g = rig.glb!;
  const dt = g.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, p.t - g.lastT));
  g.lastT = p.t;
  const A = g.actions;
  const target = Object.fromEntries(CLIP_KEYS.map((k) => [k, 0])) as Record<ClipKey, number>;
  let manual: ClipKey | null = null;
  let manualT = 0;
  let rate = 10;
  if (p.dead > 0 && A.death) {
    manual = 'death';
    manualT = Math.min(1, p.dead * 0.9);
    rate = 25;
  } else if (p.atk > 0 && (A.punch || A.slash)) {
    manual = (p.atkKind === 'punch' || p.atkKind === 'shake') && A.punch ? 'punch' : A.slash ? 'slash' : 'punch';
    manualT = Math.min(0.999, p.atk);
    if (p.atkKind === 'shake') {
      // 振っている間はパンチの前半を行ったり来たりさせて激しく振る動きに
      manualT = p.atk < 0.5 ? 0.18 + (0.5 + 0.5 * Math.sin(p.atk * PI * 2 * 7)) * 0.22 : p.atk < 0.92 ? 0.42 : 0.42 + ((p.atk - 0.92) / 0.08) * 0.55;
    }
    rate = 30;
  } else if (p.air !== 0 && A.jump) {
    manual = 'jump';
    manualT = p.air > 0 ? 0.32 : 0.5;
    rate = 14;
  } else if (p.skill > 0 && A.cheer) {
    manual = 'cheer';
    manualT = Math.min(0.999, p.skill);
  }
  if (manual) target[manual] = 1;
  else {
    const s = p.speed;
    const move = Math.min(1, s / 0.3);
    const runK = Math.min(1, Math.max(0, (s - 0.42) / 0.2));
    target.idle = 1 - move;
    target.walk = move * (1 - runK);
    target.run = move * runK;
    if (A.walk) A.walk.timeScale = 0.7 + s * 0.9;
    if (A.run) A.run.timeScale = 0.7 + s * 0.45;
  }
  if (!A.walk) target.run += target.walk;
  const k = Math.min(1, dt * rate);
  for (const key of CLIP_KEYS) {
    const a = A[key];
    if (!a) continue;
    g.weights[key] += (target[key] - g.weights[key]) * (dt === 0 ? 1 : k);
    a.setEffectiveWeight(g.weights[key]);
    if (key === manual) {
      a.paused = false;
      a.timeScale = 0;
      a.time = manualT * a.getClip().duration;
    } else if (key === 'death' || key === 'jump' || key === 'punch' || key === 'slash' || key === 'cheer') {
      a.timeScale = 0;
    }
  }
  g.mixer.update(dt);
  // 回転攻撃・被弾のリアクション
  rig.body.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  if (p.atk > 0 && p.atkKind === 'spin') rig.body.rotation.y = Math.min(1, p.atk) * PI * 4;
  if (p.atk > 0 && p.atkKind === 'side') rig.body.rotation.y = Math.sin(Math.min(1, p.atk) * PI) * 0.6 - 0.25;
  if (p.atk > 0 && p.atkKind === 'shake' && p.atk < 0.5) rig.body.position.y = Math.abs(Math.sin(p.atk * PI * 2 * 7)) * 0.03;
  if (p.atk > 0 && p.atkKind === 'special') rig.body.position.y = Math.sin(Math.min(1, p.atk / 0.6) * PI) * 0.25;
  if (p.hit > 0 && p.dead <= 0) hitReactGlb(rig, p);
  rig.root.rotation.x = 0;
  if (rig.aura) {
    const m = rig.aura.material as THREE.MeshBasicMaterial;
    if (rig.def.id === 'god') m.opacity = 0.045 + 0.02 * Math.sin(p.t * 4);
    else if (rig.def.id === 'minori') minoriShield(rig.aura, !!rig.aura.userData.on, p.t);
    else m.opacity = p.skill > 0 || (rig.aura.userData.on as boolean) ? 0.22 + 0.1 * Math.sin(p.t * 9) : 0;
  }
  if (rig.halo) rig.halo.rotation.z = p.t * 1.5;
  if (rig.tail) wagTail(rig.tail, p.t, p.speed, p.skill > 0 || p.atk > 0);
}

export function makeRig(def: CharDef): Rig {
  const asset = getCharacterAsset(def.id);
  if (asset) {
    try {
      return makeGlbRig(def, asset.entry, asset.gltf);
    } catch (e) {
      console.warn('[character] GLBキャラの生成に失敗。手続き生成モデルを使います', e);
    }
  }
  const sc = def.height / 1.75;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(sc);
  const b: Record<string, THREE.Group> = {};
  const mk = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    b[name] = g;
    return g;
  };
  b.body = body;
  mk('hips', body, 0, 0.98, 0);
  mk('spine', b.hips, 0, 0.04, 0);
  mk('neck', b.spine, 0, 0.43, 0);
  mk('head', b.neck, 0, 0.05, 0);
  for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) {
    mk('sh' + n, b.spine, s * 0.2, 0.37, 0);
    mk('el' + n, b['sh' + n], 0, -0.3, 0);
    mk('hd' + n, b['el' + n], 0, -0.27, 0);
    mk('th' + n, b.hips, s * 0.095, -0.065, 0);
    mk('kn' + n, b['th' + n], 0, -0.44, 0);
    mk('ft' + n, b['kn' + n], 0, -0.4, 0);
  }

  const B: Record<string, Builder> = {};
  const P = (bone: string) => (B[bone] ||= new Builder(null));
  const add = (bone: string, g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => P(bone).geo(g, mat, x, y, z, rx, ry, rz);

  // ===== マテリアル =====
  const skin = solid(def.skin, 0.5, 0, { });
  const hairM = solid(def.hair, 0.55, 0.05);
  const shirt = fabricMat(def.shirt);
  const pants = fabricMat(def.pants, 0.9);
  const accent = fabricMat(def.accent, 0.85);
  const leather = solid(def.id === 'yagyu' ? 0x15100c : def.id === 'chaos' ? 0x111114 : def.id === 'god' ? 0xd8a820 : 0xf2f2f0, 0.35, def.id === 'god' ? 0.8 : 0.05);
  const shoeAcc = solid(def.id === 'takeshi' ? 0xd8382c : def.id === 'kusa' ? 0x8a5a2a : def.id === 'chaos' ? 0xe82ad8 : def.id === 'god' ? 0xd8201c : 0x2a2a2a, 0.4);
  const sole = solid(0xe8e4dc, 0.9);
  const white = solid(0xfafaf8, 0.15);
  const dark = solid(0x16161a, 0.6);
  const metal = solid(0xc4c9cd, 0.2, 0.95);
  const gold = solid(0xf0c030, 0.25, 1);
  const lip = solid(0xb04a4a, 0.4);
  const eyeC = def.id === 'chaos' ? 0xff40e0 : def.id === 'kusa' ? 0x3a8a2a : def.id === 'god' ? 0xd8201c : def.id === 'yagyu' ? 0x3a2a1a : 0x2a1a10;
  const iris = solid(eyeC, 0.2, 0, def.id === 'chaos' ? { emissive: new THREE.Color(0xff20d0), emissiveIntensity: 0.9 } : {});
  const sleeveLong = def.id === 'chaos' || def.id === 'yagyu' || def.id === 'kusa' || def.id === 'god';
  const jacketMat = def.id === 'yagyu' ? fabricMat(0x1c1f27, 0.85) : shirt;

  // ===== 胴体 (楕円断面の回転体) =====
  const torso = LG([[0, -0.07], [0.12, -0.07], [0.135, -0.02], [0.14, 0.05], [0.155, 0.17], [0.165, 0.27], [0.17, 0.34], [0.155, 0.4], [0.1, 0.44], [0.055, 0.46], [0, 0.46]], 32);
  torso.scale(1.18, 1, 0.74);
  add('spine', torso, jacketMat);
  // 胸筋・背中のライン
  add('spine', ell(0.075, 0.05, 0.03), jacketMat, -0.075, 0.3, 0.115);
  add('spine', ell(0.075, 0.05, 0.03), jacketMat, 0.075, 0.3, 0.115);
  add('spine', ell(0.17, 0.12, 0.06), jacketMat, 0, 0.32, -0.1);
  // シャツのシワ(帯)
  for (const [y, rr] of [[0.06, 0.153], [0.12, 0.16]] as number[][]) {
    const t = new THREE.TorusGeometry(rr, 0.006, 6, 32);
    t.scale(1.18, 0.74, 1);
    add('spine', t, jacketMat, 0, y, 0, PI / 2);
  }
  // 襟
  const collarMat = def.id === 'yagyu' ? white : def.id === 'takeshi' ? accent : jacketMat;
  const col = new THREE.TorusGeometry(0.058, 0.014, 8, 20);
  add('neck', col, collarMat, 0, -0.005, 0, PI / 2);
  if (def.id === 'yagyu' || def.id === 'god' || def.id === 'chaos') {
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.07 * s, 0.01);
      sh.lineTo(0.03 * s, -0.09);
      sh.lineTo(0, -0.03);
      add('spine', extG(sh, 0.006, 0.002), collarMat, 0.0, 0.445, 0.085, -0.25, 0, 0);
    }
  }
  if (def.id === 'yagyu') {
    // ネクタイ・ベスト・ジャケット前合わせ
    const tie = new THREE.Shape();
    tie.moveTo(-0.014, 0);
    tie.lineTo(0.014, 0);
    tie.lineTo(0.026, -0.2);
    tie.lineTo(0, -0.235);
    tie.lineTo(-0.026, -0.2);
    add('spine', extG(tie, 0.006, 0.002), accent, 0, 0.43, 0.106, -0.05, 0, 0);
    add('spine', ell(0.02, 0.02, 0.015), accent, 0, 0.43, 0.108);
    add('spine', ell(0.045, 0.2, 0.01), white, 0, 0.3, 0.115);
    for (const s of [-1, 1]) {
      const l = new THREE.Shape();
      l.moveTo(0, 0);
      l.lineTo(0.05 * s, 0.0);
      l.lineTo(0.09 * s, -0.12);
      l.lineTo(0.03 * s, -0.27);
      l.lineTo(0, -0.27);
      add('spine', extG(l, 0.008, 0.003), jacketMat, 0, 0.45, 0.112, -0.12, 0, 0);
    }
    for (let i = 0; i < 3; i++) add('spine', ell(0.01, 0.01, 0.006), dark, 0.0, 0.22 - i * 0.07, 0.125);
    add('spine', ell(0.026, 0.002, 0.014), accent, -0.1, 0.32, 0.098);
  }
  if (def.id === 'takeshi') {
    // 胸のプリント(星)
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + PI / 2,
        r = i % 2 ? 0.02 : 0.045;
      i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    add('spine', extG(star, 0.004, 0.001), accent, 0, 0.28, 0.123);
  }
  if (def.id === 'kusa') {
    // パーカーのフード・ポケット・紐
    const hood = new THREE.TorusGeometry(0.085, 0.032, 10, 22, PI * 1.5);
    add('spine', hood, shirt, 0, 0.47, -0.02, PI / 2.4, 0, PI * 0.75);
    add('spine', extG(rrect(0.16, 0.075, 0.02), 0.012, 0.004), shirt, 0, 0.07, 0.117, -0.25, 0, 0);
    for (const s of [-1, 1]) add('spine', tubeG([[s * 0.03, 0.42, 0.108], [s * 0.032, 0.34, 0.123], [s * 0.03, 0.26, 0.122]], 0.004), accent);
    const leaf = new THREE.Shape();
    leaf.moveTo(0, -0.04);
    leaf.quadraticCurveTo(0.05, 0, 0, 0.05);
    leaf.quadraticCurveTo(-0.05, 0, 0, -0.04);
    add('spine', extG(leaf, 0.004, 0.001), accent, 0, 0.27, 0.123, 0, 0, 0.5);
  }
  if (def.id === 'chaos') {
    // ジャケットのストライプ・ベルト鎖
    for (const s of [-1, 1]) add('spine', extG(rrect(0.012, 0.36, 0.004), 0.004, 0.001), solid(def.accent, 0.4, 0.2, { emissive: new THREE.Color(def.accent), emissiveIntensity: 0.4 }), s * 0.075, 0.22, 0.127, 0, 0, 0);
    add('spine', tubeG([[-0.15, 0.0, 0.1], [0, -0.04, 0.14], [0.15, 0.0, 0.1], [0.16, 0.02, 0.0]], 0.005), metal);
  }
  if (def.id === 'god') {
    // 黄金の胸当て・肩当て
    add('spine', ell(0.16, 0.11, 0.075), gold, 0, 0.3, 0.06);
    for (const s of [-1, 1]) {
      add('spine', ell(0.085, 0.045, 0.085), gold, s * 0.205, 0.41, 0);
      add('spine', new THREE.ConeGeometry(0.018, 0.09, 8), gold, s * 0.215, 0.47, 0, 0, 0, -s * 0.3);
    }
    add('spine', new THREE.TorusGeometry(0.06, 0.01, 8, 20), solid(0xd8201c, 0.3, 0.2), 0, 0.3, 0.134);
  }
  // 腰・ベルト
  const pelvis = LG([[0, -0.12], [0.1, -0.12], [0.145, -0.07], [0.158, 0.0], [0.145, 0.06], [0, 0.06]], 28);
  pelvis.scale(1.1, 1, 0.78);
  add('hips', pelvis, pants);
  const belt = new THREE.TorusGeometry(0.15, 0.011, 8, 32);
  belt.scale(1.12, 0.78, 1);
  add('hips', belt, leather === shoeAcc ? dark : dark, 0, 0.055, 0, PI / 2);
  add('hips', extG(rrect(0.04, 0.03, 0.004), 0.008, 0.002), def.id === 'god' ? gold : metal, 0, 0.055, 0.124);
  for (let i = 0; i < 6; i++) {
    const a = -1.0 + i * 0.4;
    add('hips', new THREE.BoxGeometry(0.02, 0.026, 0.012), dark, Math.sin(a) * 0.15 * 1.12, 0.055, Math.cos(a) * 0.15 * 0.78 - 0.0, 0, a, 0);
  }

  // ===== 首・頭 =====
  add('neck', LG([[0, 0], [0.045, 0], [0.046, 0.04], [0.04, 0.09], [0, 0.09]], 14), skin, 0, -0.03, 0);
  add('neck', ell(0.038, 0.05, 0.03), skin, 0, 0.0, -0.015);
  const hg = headGeo();
  add('head', hg, skin, 0, 0.1, 0);
  const hy = 0.1;
  // 目
  for (const s of [-1, 1]) {
    const ex = s * 0.036,
      ey = 0.025;
    const z = fz(ex, ey);
    add('head', ell(0.0165, 0.0135, 0.01), white, ex, hy + ey, z - 0.004);
    add('head', new THREE.CircleGeometry(0.0085, 16), iris, ex, hy + ey - 0.0005, z + 0.0058);
    add('head', new THREE.CircleGeometry(0.0045, 12), dark, ex, hy + ey - 0.0005, z + 0.0062);
    add('head', new THREE.CircleGeometry(0.0022, 8), white, ex + s * -0.003, hy + ey + 0.004, z + 0.0066);
    // まぶた・まつげ
    const lid = new THREE.TorusGeometry(0.0165, 0.0017, 5, 14, PI);
    add('head', lid, dark, ex, hy + ey + 0.0015, z + 0.001, 0.15, 0, 0);
    // 眉
    const brow = new THREE.CapsuleGeometry(0.0035, 0.026, 4, 6);
    add('head', brow, hairM, ex, hy + ey + 0.03, fz(ex, ey + 0.03) + 0.001, 0, 0, PI / 2 + s * (def.id === 'chaos' ? 0.35 : 0.12));
    // 耳
    add('head', ell(0.011, 0.024, 0.017), skin, s * 0.087, hy - 0.005, -0.005);
    add('head', ell(0.004, 0.015, 0.009), solid(0xc88a70, 0.6), s * 0.091, hy - 0.005, -0.003);
  }
  // 鼻
  add('head', new THREE.ConeGeometry(0.011, 0.03, 10), skin, 0, hy - 0.008, fz(0, -0.008) + 0.004, -0.35, 0, 0);
  add('head', ell(0.01, 0.007, 0.008), skin, 0, hy - 0.025, fz(0, -0.025) + 0.004);
  for (const s of [-1, 1]) add('head', ell(0.004, 0.003, 0.004), solid(0x8a5a4a, 0.7), s * 0.006, hy - 0.029, fz(0, -0.029) + 0.009);
  // 口
  const mz = fz(0, -0.056);
  add('head', tubeG([[-0.022, hy - 0.052, mz - 0.004], [-0.01, hy - 0.06, mz + 0.001], [0.01, hy - 0.06, mz + 0.001], [0.022, hy - 0.052, mz - 0.004]], 0.0026, 10), lip);
  add('head', tubeG([[-0.012, hy - 0.066, mz - 0.003], [0, hy - 0.068, mz], [0.012, hy - 0.066, mz - 0.003]], 0.0022, 8), lip);
  // 髪型
  const cap = new THREE.SphereGeometry(0.108, 28, 18, 0, PI * 2, 0, PI * 0.58);
  cap.scale(0.9, 1.12, 1.02);
  const spike = (len: number, r: number) => new THREE.ConeGeometry(r, len, 8);
  const spikes = (n: number, ring: number, lenMin: number, lenMax: number, up: number, y: number, mat: THREE.Material, seed = 1) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + seed;
      const l = lenMin + ((i * 37) % 10) / 10 * (lenMax - lenMin);
      const tilt = 0.6 + ((i * 13) % 7) / 20;
      const g = spike(l, 0.026);
      g.translate(0, l / 2, 0);
      add('head', g, mat, Math.cos(a) * ring, y, Math.sin(a) * ring * 0.95, Math.sin(a) * tilt * up, 0, -Math.cos(a) * tilt * up);
    }
  };
  if (def.id === 'takeshi') {
    add('head', cap, hairM, 0, hy + 0.012, -0.008, -0.12, 0, 0);
    spikes(11, 0.075, 0.07, 0.12, 1, hy + 0.07, hairM, 0.3);
    for (let i = 0; i < 5; i++) {
      const g = spike(0.06, 0.016);
      g.translate(0, 0.03, 0);
      add('head', g, hairM, -0.05 + i * 0.025, hy + 0.092, 0.085, 1.9, 0, 0);
    }
    add('head', extG(rrect(0.188, 0.012, 0.005), 0.012, 0.002), accent, 0, hy + 0.062, 0.0, 0, 0, 0); // 鉢巻風バンド
  } else if (def.id === 'kusa') {
    add('head', cap, solid(0x3a2a1a, 0.7), 0, hy + 0.01, -0.01, -0.1, 0, 0);
    const greens = [0x3a8a2a, 0x58b83a, 0x2a6a1a, 0x78c84a];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * PI * 2 * 3.1,
        rr = 0.015 + (i / 34) * 0.07;
      const len = 0.12 + ((i * 17) % 10) / 100;
      const g = tubeG([[0, 0, 0], [0.01, len * 0.5, 0], [0.04, len * 0.9, 0], [0.09, len * 0.95, 0]], 0.007 - (i % 3) * 0.001, 8);
      add('head', g, solid(greens[i % 4], 0.7, 0, { side: THREE.DoubleSide }), Math.cos(a) * rr, hy + 0.095, Math.sin(a) * rr, 0, -a + PI / 2, 0);
    }
    add('head', new THREE.SphereGeometry(0.014, 10, 8), solid(0xf0d020, 0.5), 0.05, hy + 0.14, 0.05);
    for (let i = 0; i < 5; i++) add('head', ell(0.012, 0.004, 0.02), solid(0xf8f0f0, 0.5), 0.05 + Math.cos((i / 5) * PI * 2) * 0.02, hy + 0.14, 0.05 + Math.sin((i / 5) * PI * 2) * 0.02, 0, (i / 5) * -PI * 2, 0.3);
  } else if (def.id === 'chaos') {
    add('head', cap, hairM, 0, hy + 0.012, -0.01, -0.18, 0, 0);
    const bang = new THREE.Shape();
    bang.moveTo(0, 0);
    bang.quadraticCurveTo(0.05, -0.02, 0.08, -0.11);
    bang.quadraticCurveTo(0.03, -0.06, -0.02, -0.02);
    add('head', extG(bang, 0.012, 0.004), hairM, -0.01, hy + 0.1, 0.088, 0.2, 0, 0.1);
    add('head', extG(bang, 0.012, 0.004), hairM, -0.045, hy + 0.1, 0.082, 0.2, 0.2, 0.55);
    spikes(12, 0.07, 0.1, 0.2, -1, hy + 0.05, hairM, 0);
    spikes(7, 0.05, 0.08, 0.14, 1, hy + 0.1, solid(0xe82ad8, 0.4, 0.1, { emissive: new THREE.Color(0xe82ad8), emissiveIntensity: 0.5 }), 0.5);
  } else if (def.id === 'yagyu') {
    add('head', cap, hairM, 0, hy + 0.008, -0.012, -0.28, 0, 0);
    add('head', ell(0.1, 0.06, 0.1), hairM, 0, hy + 0.1, -0.03);
    add('head', ell(0.07, 0.025, 0.05), hairM, -0.02, hy + 0.12, 0.04, 0.1, 0, 0.2);
    // 眼鏡
    const gm = solid(0x2a2a2e, 0.3, 0.8);
    for (const s of [-1, 1]) {
      add('head', new THREE.TorusGeometry(0.02, 0.0018, 6, 18), gm, s * 0.036, hy + 0.025, fz(s * 0.036, 0.025) + 0.012);
      add('head', tubeG([[s * 0.056, hy + 0.03, fz(0.05, 0.03) + 0.005], [s * 0.075, hy + 0.028, 0.04], [s * 0.088, hy + 0.01, -0.01]], 0.0016, 8), gm);
    }
    add('head', tubeG([[-0.016, hy + 0.028, 0.105], [0, hy + 0.034, 0.108], [0.016, hy + 0.028, 0.105]], 0.0016, 6), gm);
  } else {
    add('head', cap, hairM, 0, hy + 0.012, -0.008, -0.12, 0, 0);
    spikes(16, 0.06, 0.18, 0.3, 1, hy + 0.08, hairM, 0.1);
    spikes(8, 0.08, 0.12, 0.2, 1, hy + 0.03, hairM, 0.4);
    for (let i = 0; i < 4; i++) {
      const g = spike(0.1, 0.018);
      g.translate(0, 0.05, 0);
      add('head', g, hairM, -0.04 + i * 0.027, hy + 0.1, 0.085, 1.5, 0, 0);
    }
  }

  // ===== 腕 =====
  const sleeveMat = def.id === 'yagyu' ? jacketMat : shirt;
  for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) {
    const sh = 'sh' + n,
      el = 'el' + n,
      hd = 'hd' + n;
    add(sh, ell(0.052, 0.05, 0.05), sleeveLong ? jacketMat : shirt, 0, 0.0, 0);
    // 上腕（袖）
    const up = LG([[0, 0.02], [0.05, 0.0], [0.056, -0.06], [0.05, -0.16], [0.041, -0.27], [0.0395, -0.3], [0, -0.3]], 18);
    up.scale(1, 1, 0.92);
    add(sh, up, def.id === 'yagyu' ? jacketMat : sleeveMat);
    add(sh, new THREE.TorusGeometry(0.0455, 0.007, 6, 16), accent, 0, def.id === 'yagyu' ? -0.27 : -0.205, 0, PI / 2); // 袖口
    add(el, ell(0.036, 0.036, 0.036), sleeveLong ? sleeveMat : skin, 0, 0, 0);
    // 前腕
    const fa = LG([[0, 0.0], [0.038, -0.005], [0.04, -0.05], [0.034, -0.15], [0.028, -0.24], [0.026, -0.27], [0, -0.27]], 16);
    fa.scale(1, 1, 0.9);
    add(el, fa, sleeveLong ? sleeveMat : skin);
    if (sleeveLong) {
      add(el, LG([[0.042, 0], [0.044, -0.1], [0.036, -0.215], [0.034, -0.22], [0.03, -0.215]], 16), sleeveMat);
      add(el, new THREE.TorusGeometry(0.035, 0.0065, 6, 16), def.id === 'yagyu' ? white : accent, 0, -0.213, 0, PI / 2);
      if (def.id === 'god') add(el, new THREE.CylinderGeometry(0.043, 0.04, 0.07, 12), gold, 0, -0.18, 0);
    } else add(el, ell(0.02, 0.02, 0.018), skin, 0, -0.002, -0.015);
    if (def.id === 'yagyu') add(el, new THREE.CylinderGeometry(0.031, 0.031, 0.008, 14), metal, 0, -0.245, 0); // 腕時計
    // 手: 手のひら+指(軽く握る)
    add(hd, ell(0.03, 0.042, 0.017), skin, 0, -0.05, 0);
    add(hd, ell(0.02, 0.027, 0.017), skin, s * -0.018, -0.03, 0.006);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0165,
        len = i === 1 || i === 2 ? 0.032 : 0.028;
      add(hd, new THREE.CapsuleGeometry(0.0082, len, 4, 8), skin, x, -0.098, 0.006, -0.55, 0, 0);
      add(hd, new THREE.CapsuleGeometry(0.0075, len * 0.9, 4, 8), skin, x, -0.1, 0.034, -1.9, 0, 0);
    }
    add(hd, new THREE.CapsuleGeometry(0.0092, 0.03, 4, 8), skin, s * -0.036, -0.045, 0.03, -0.5, 0, s * 0.5);
  }

  // ===== 脚 =====
  const pantMat = def.id === 'kusa' ? pants : pants;
  for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) {
    const th = 'th' + n,
      kn = 'kn' + n,
      ft = 'ft' + n;
    add(th, ell(0.082, 0.06, 0.08), pantMat, 0, 0.0, 0);
    const t = LG([[0, 0.03], [0.082, 0.0], [0.086, -0.1], [0.07, -0.26], [0.056, -0.38], [0.052, -0.44], [0, -0.44]], 20);
    t.scale(1, 1, 0.95);
    add(th, t, pantMat);
    add(kn, ell(0.05, 0.045, 0.05), pantMat, 0, 0, 0);
    const sn = LG([[0, 0.0], [0.052, 0.0], [0.056, -0.08], [0.05, -0.18], [0.042, -0.3], [0.04, -0.38], [0.048, -0.4], [0, -0.4]], 18);
    add(kn, sn, pantMat);
    add(kn, ell(0.044, 0.09, 0.034), pantMat, 0, -0.11, -0.02); // ふくらはぎ
    add(kn, new THREE.TorusGeometry(0.047, 0.007, 6, 18), accent === pantMat ? dark : solid(def.pants, 0.9), 0, -0.375, 0, PI / 2);
    // ポケット (ジーンズ)
    if (s === 1) add(th, extG(rrect(0.06, 0.07, 0.012), 0.006, 0.002), pantMat, 0.04, -0.07, 0.085, -0.15, 0.3, 0);
    // 靴
    const outline = new THREE.Shape();
    outline.moveTo(-0.037, -0.07);
    outline.bezierCurveTo(-0.045, 0.02, -0.047, 0.12, -0.04, 0.17);
    outline.bezierCurveTo(-0.03, 0.23, 0.03, 0.23, 0.04, 0.17);
    outline.bezierCurveTo(0.047, 0.12, 0.045, 0.02, 0.037, -0.07);
    outline.bezierCurveTo(0.02, -0.08, -0.02, -0.08, -0.037, -0.07);
    const so = extG(outline, 0.022, 0.004);
    add(ft, so, sole, 0, -0.063, 0.0, PI / 2, 0, 0);
    const upper = new THREE.CapsuleGeometry(0.043, 0.1, 6, 14);
    upper.scale(1, 1, 0.78);
    add(ft, upper, leather, 0, -0.025, 0.05, PI / 2 - 0.12, 0, 0);
    add(ft, ell(0.042, 0.032, 0.05), leather, 0, -0.032, 0.14);
    add(ft, ell(0.044, 0.03, 0.045), shoeAcc, 0, -0.04, 0.16); // トゥキャップ
    add(ft, ell(0.046, 0.05, 0.045), leather, 0, -0.02, -0.01); // かかと
    add(ft, new THREE.CylinderGeometry(0.047, 0.05, 0.05, 14), leather, 0, 0.0, 0); // 足首のカラー
    for (let i = 0; i < 4; i++) add(ft, new THREE.CapsuleGeometry(0.0035, 0.05, 3, 6), white, 0, 0.012 - i * 0.0, 0.032 + i * 0.022, 0, 0, PI / 2);
    add(ft, new THREE.TorusGeometry(0.045, 0.004, 6, 16, PI), shoeAcc, 0, -0.045, 0.0, PI / 2, 0, 0);
    if (def.id === 'chaos') for (let i = 0; i < 3; i++) add(ft, new THREE.ConeGeometry(0.008, 0.03, 6), metal, 0, -0.02, 0.07 + i * 0.03, 0, 0, s * PI / 2);
  }

  // ===== 特殊装飾 =====
  if (def.id === 'god') {
    // マント
    const cape = new THREE.Shape();
    cape.moveTo(-0.18, 0);
    cape.lineTo(0.18, 0);
    cape.quadraticCurveTo(0.26, -0.45, 0.24, -0.95);
    cape.lineTo(-0.24, -0.95);
    cape.quadraticCurveTo(-0.26, -0.45, -0.18, 0);
    add('spine', extG(cape, 0.012, 0.004), fabricMat(0xd8201c, 0.7), 0, 0.43, -0.13, 0.12, 0, 0);
    add('spine', new THREE.TorusGeometry(0.17, 0.014, 8, 24, PI), gold, 0, 0.43, -0.03, 0, 0, 0);
  }

  // === マージしてボーンに追加 ===
  for (const [bone, bld] of Object.entries(B)) {
    const g = bld.build(true, false);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
      }
    });
    b[bone].add(g);
  }

  const hold = new THREE.Group();
  hold.position.set(0, -0.09, 0.035);
  hold.rotation.x = PI / 2;
  b.hdR.add(hold);

  const rig: Rig = { root, body, b, hold, held: null, def, height: def.height };
  if (def.id === 'neko') {
    b.head.clear();
    const head = makeCatHead();
    head.position.set(0, 0.1, 0.01);
    b.head.add(head);
    rig.tail = makeCatTail();
    rig.tail.position.set(0, -0.02, -0.1);
    b.hips.add(rig.tail);
  }
  if (def.id === 'god') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 36), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    halo.position.set(0, 0.32, -0.02);
    halo.rotation.x = PI / 2 - 0.2;
    b.head.add(halo);
    rig.halo = halo;
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.set(0.75, 1.1, 0.75);
    aura.position.y = 0.95;
    body.add(aura);
    rig.aura = aura;
  }
  if (def.id === 'chaos') {
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc020f0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.set(1.8, 1.2, 1.8);
    aura.position.y = 0.9;
    body.add(aura);
    rig.aura = aura;
  }
  return rig;
}

export function setHeld(rig: Rig, obj: THREE.Object3D | null, grip = 0) {
  if (rig.held) rig.hold.remove(rig.held);
  rig.held = obj;
  if (obj) {
    obj.position.set(0, -grip, 0);
    rig.hold.add(obj);
  }
}

export interface PoseState {
  t: number;
  phase: number; // 歩行位相
  speed: number; // 0..1
  air: number; // -1..1 (上昇/落下) 0=接地
  atk: number; // 攻撃進行 0..1 (0=なし)
  atkKind: 'swing' | 'special' | 'spin' | 'punch' | 'shake' | 'side';
  hit: number; // 0..1
  /** 押された向き（+Xが左、+Zが前）と強さ 0..1 */
  hitX?: number;
  hitZ?: number;
  hitPow?: number;
  dead: number; // 0..1 (倒れ具合)
  skill: number; // スキル発動ポーズ
}

const ease = (x: number) => x * x * (3 - 2 * x);
const L = (a: number, b: number, t: number) => a + (b - a) * t;

export function pose(rig: Rig, p: PoseState) {
  if (rig.glb) return poseGlb(rig, p);
  const b = rig.b;
  const ph = p.phase;
  const sp = p.speed;
  const sw = Math.sin(ph),
    cs = Math.cos(ph);
  const breathe = Math.sin(p.t * 2.2) * 0.012;
  // 歩行
  const A = 0.95 * sp;
  for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) {
    const sn = Math.sin(ph + (s === 1 ? 0 : PI)),
      cn = Math.cos(ph + (s === 1 ? 0 : PI));
    b['th' + n].rotation.set(-sn * A + 0.04, 0, s * 0.03);
    b['kn' + n].rotation.set(Math.max(0, cn) * 1.15 * sp + 0.05 + (sp > 0.05 ? Math.max(0, -sn) * 0.15 : 0), 0, 0);
    b['ft' + n].rotation.set(-Math.max(0, cn) * 0.4 * sp + sn * 0.2 * sp, 0, 0);
    b['sh' + n].rotation.set(sn * 0.75 * sp + breathe * 3, 0, s * (0.06 + 0.02 * Math.sin(p.t * 2)));
    b['el' + n].rotation.set(-(0.25 + 0.55 * sp) - Math.max(0, -sn) * 0.4 * sp, 0, 0);
    b['hd' + n].rotation.set(0, 0, 0);
  }
  b.hips.rotation.set(0.05 * sp, -sw * 0.14 * sp, sw * 0.04 * sp);
  b.spine.rotation.set(0.04 + 0.1 * sp, sw * 0.2 * sp, -sw * 0.03 * sp);
  b.neck.rotation.set(-0.03 - 0.05 * sp, -sw * 0.08 * sp, 0);
  b.head.rotation.set(0, 0, 0);
  b.body.position.y = Math.abs(cs) * 0.035 * sp + breathe * 0.5;
  b.body.position.z = 0;
  b.body.rotation.set(0, 0, 0);
  rig.root.rotation.x = 0;
  b.hips.position.y = 0.98;
  b.spine.scale.set(1 + breathe * 0.5, 1 + breathe, 1 + breathe * 0.5);

  // 空中
  if (p.air !== 0) {
    const a = Math.min(1, Math.abs(p.air));
    for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) {
      b['th' + n].rotation.x = L(b['th' + n].rotation.x, p.air > 0 ? -0.9 + (s === 1 ? 0.2 : -0.1) : -0.3 - (s === 1 ? 0.2 : 0), a);
      b['kn' + n].rotation.x = L(b['kn' + n].rotation.x, p.air > 0 ? 1.3 : 0.5, a);
      b['sh' + n].rotation.x = L(b['sh' + n].rotation.x, -0.4, a);
      b['sh' + n].rotation.z = s * (0.5 + a * 0.5);
    }
  }
  // スキル発動(両腕を広げて気合)
  if (p.skill > 0) {
    const k = Math.sin(p.skill * PI);
    b.shL.rotation.z = L(b.shL.rotation.z, 1.3, k);
    b.shR.rotation.z = L(b.shR.rotation.z, -1.3, k);
    b.shL.rotation.x = L(b.shL.rotation.x, -0.3, k);
    b.elL.rotation.x = L(b.elL.rotation.x, -0.4, k);
    b.spine.rotation.x -= 0.2 * k;
    b.head.rotation.x = -0.25 * k;
  }
  // 攻撃
  b.shR.rotation.order = 'XYZ';
  if (p.atk > 0) {
    const u = p.atk;
    if (p.atkKind === 'swing') {
      // 溜め(0~0.35) → 振り下ろし(0.35~0.6) → 戻し
      let sh: number, el: number, tw: number, lean: number;
      if (u < 0.35) {
        const k = ease(u / 0.35);
        sh = L(0, -2.7, k);
        el = L(-0.4, -1.3, k);
        tw = L(0, 0.55, k);
        lean = L(0, -0.18, k);
      } else if (u < 0.62) {
        const k = ease((u - 0.35) / 0.27);
        sh = L(-2.7, -0.5, k);
        el = L(-1.3, -0.25, k);
        tw = L(0.55, -0.65, k);
        lean = L(-0.18, 0.35, k);
      } else {
        const k = ease((u - 0.62) / 0.38);
        sh = L(-0.5, 0, k);
        el = L(-0.25, -0.4, k);
        tw = L(-0.65, 0, k);
        lean = L(0.35, 0, k);
      }
      b.shR.rotation.set(sh, 0, -0.15);
      b.elR.rotation.set(el, 0, 0);
      b.spine.rotation.y += tw;
      b.spine.rotation.x += lean;
      b.shL.rotation.set(-0.6 * Math.sin(u * PI), 0, 0.3);
      b.thL.rotation.x = -0.5 * Math.sin(u * PI);
      b.thR.rotation.x = 0.4 * Math.sin(u * PI);
      b.knR.rotation.x = 0.4 * Math.sin(u * PI);
      b.hips.rotation.y -= tw * 0.5;
    } else if (p.atkKind === 'punch') {
      const k = Math.sin(Math.min(1, u * 1.1) * PI);
      b.shR.rotation.set(-1.45 * k, 0, -0.1);
      b.elR.rotation.set(-0.15 * k, 0, 0);
      b.spine.rotation.y += 0.5 * k;
      b.shL.rotation.set(-0.9, 0, 0.3);
    } else if (p.atkKind === 'special') {
      // 両手上げ → 叩きつけ
      let k: number;
      if (u < 0.45) {
        k = ease(u / 0.45);
        b.shR.rotation.set(L(0, -3.0, k), 0, -0.2);
        b.shL.rotation.set(L(0, -3.0, k), 0, 0.2);
        b.elR.rotation.set(L(-0.3, -0.4, k), 0, 0);
        b.elL.rotation.set(L(-0.3, -0.4, k), 0, 0);
        b.spine.rotation.x += -0.35 * k;
        b.body.position.y += 0.15 * k;
        b.thL.rotation.x = -0.2 * k;
        b.thR.rotation.x = -0.2 * k;
      } else {
        k = ease(Math.min(1, (u - 0.45) / 0.3));
        const back = ease(Math.max(0, (u - 0.8) / 0.2));
        b.shR.rotation.set(L(-3.0, -0.7, k) * (1 - back), 0, -0.2);
        b.shL.rotation.set(L(-3.0, -0.7, k) * (1 - back), 0, 0.2);
        b.elR.rotation.set(-0.3, 0, 0);
        b.elL.rotation.set(-0.3, 0, 0);
        b.spine.rotation.x += L(-0.35, 0.6, k) * (1 - back);
        b.thL.rotation.x = -0.6 * k * (1 - back);
        b.thR.rotation.x = 0.3 * k * (1 - back);
        b.knL.rotation.x = 0.9 * k * (1 - back);
        b.knR.rotation.x = 0.5 * k * (1 - back);
        b.body.position.y -= 0.12 * k * (1 - back);
      }
    } else if (p.atkKind === 'shake') {
      // ボトルを高く掲げて思い切り上下に振る → 前に突き出して噴き出す → 戻す
      if (u < 0.5) {
        const k = ease(Math.min(1, u / 0.12));
        const w = Math.sin(u * PI * 2 * 7) * k;
        b.shR.rotation.set(L(0, -2.2, k) + w * 0.55, 0, -0.25 * k);
        b.elR.rotation.set(L(-0.4, -0.9, k) + w * 0.6, 0, 0);
        b.hdR.rotation.set(w * 0.5, 0, 0);
        b.spine.rotation.y += 0.25 * k + w * 0.06;
        b.spine.rotation.z += w * 0.04;
        b.body.position.y += Math.abs(w) * 0.03;
        b.shL.rotation.set(-0.5 * k, 0, 0.35);
        b.head.rotation.x += w * 0.05;
      } else if (u < 0.92) {
        const k = ease(Math.min(1, (u - 0.5) / 0.08));
        const j = Math.sin(u * 90) * 0.04;
        b.shR.rotation.set(L(-2.2, -1.25, k) + j, 0, -0.1);
        b.elR.rotation.set(L(-0.9, -0.15, k), 0, 0);
        b.spine.rotation.x += 0.18 * k;
        b.spine.rotation.y += L(0.25, -0.15, k);
        b.shL.rotation.set(-0.4, 0, 0.35);
        b.thL.rotation.x = -0.35 * k;
        b.knR.rotation.x = 0.25 * k;
      } else {
        const k = ease((u - 0.92) / 0.08);
        b.shR.rotation.set(L(-1.25, 0, k), 0, -0.1 * (1 - k));
        b.elR.rotation.set(L(-0.15, -0.4, k), 0, 0);
        b.spine.rotation.y += -0.15 * (1 - k);
      }
    } else if (p.atkKind === 'side') {
      // 横から振り抜くサイドスロー
      let sw: number, tw: number;
      if (u < 0.4) {
        const k = ease(u / 0.4);
        sw = L(0, -1.3, k);
        tw = L(0, -0.8, k);
      } else if (u < 0.65) {
        const k = ease((u - 0.4) / 0.25);
        sw = L(-1.3, 1.1, k);
        tw = L(-0.8, 0.7, k);
      } else {
        const k = ease((u - 0.65) / 0.35);
        sw = L(1.1, 0, k);
        tw = L(0.7, 0, k);
      }
      b.shR.rotation.order = 'YXZ';
      b.shR.rotation.set(-1.35, sw, -0.2);
      b.elR.rotation.set(-0.25, 0, 0);
      b.spine.rotation.y += tw;
      b.hips.rotation.y += tw * 0.4;
      b.spine.rotation.z += -0.12 * Math.sin(u * PI);
      b.shL.rotation.set(-0.5 * Math.sin(u * PI), 0, 0.4);
      b.thL.rotation.x = -0.45 * Math.sin(u * PI);
      b.knR.rotation.x = 0.3 * Math.sin(u * PI);
    } else if (p.atkKind === 'spin') {
      const k = Math.min(1, u);
      b.hips.rotation.y += k * PI * 4;
      b.shR.rotation.set(-1.45, 0, -1.2);
      b.shL.rotation.set(-0.3, 0, 1.4);
      b.elR.rotation.set(-0.1, 0, 0);
      b.spine.rotation.x += 0.15;
    }
  }
  // 被弾: 押された方へのけぞり、頭が振られ、腕が浮き、膝が抜ける
  if (p.hit > 0 && p.dead <= 0) {
    const e = hitEnv(p);
    const d = hitDirOf(p);
    const wob = Math.sin((1 - p.hit) * PI * 4) * (1 - p.hit) * 0.25;
    b.spine.rotation.x += d.z * (e * 0.75 + wob * e);
    b.spine.rotation.z += -d.x * e * 0.6;
    b.spine.rotation.y += -d.x * e * 0.35;
    b.neck.rotation.x += d.z * e * 0.3;
    b.head.rotation.x += d.z * (e * 0.45 - wob * e * 1.5);
    b.head.rotation.z += Math.sin((1 - p.hit) * PI * 3) * e * 0.25;
    b.shL.rotation.z += e * 0.9;
    b.shR.rotation.z -= e * 0.9;
    b.shL.rotation.x += d.z * e * 0.5;
    b.shR.rotation.x += d.z * e * 0.5;
    b.thL.rotation.x -= e * 0.35;
    b.thR.rotation.x -= e * 0.35;
    b.knL.rotation.x += e * 0.6;
    b.knR.rotation.x += e * 0.6;
    b.body.position.x += d.x * e * 0.1;
    b.body.position.z += d.z * e * 0.1;
    b.body.position.y -= e * 0.07;
  }
  // 死亡
  if (p.dead > 0) {
    const k = ease(Math.min(1, p.dead));
    rig.root.rotation.x = -k * (PI / 2 - 0.05);
    b.shL.rotation.z = 0.9 * k;
    b.shR.rotation.z = -0.7 * k;
    b.thL.rotation.z = 0.2 * k;
    b.thR.rotation.z = -0.3 * k;
    b.head.rotation.z = 0.3 * k;
  }
  if (rig.aura) {
    const m = rig.aura.material as THREE.MeshBasicMaterial;
    if (rig.def.id === 'god') m.opacity = 0.045 + 0.02 * Math.sin(p.t * 4);
    else if (rig.def.id === 'minori') minoriShield(rig.aura, !!rig.aura.userData.on, p.t);
    else m.opacity = p.skill > 0 || (rig.aura.userData.on as boolean) ? 0.22 + 0.1 * Math.sin(p.t * 9) : 0;
  }
  if (rig.halo) rig.halo.rotation.z = p.t * 1.5;
  if (rig.tail) wagTail(rig.tail, p.t, p.speed, p.skill > 0 || p.atk > 0);
}
