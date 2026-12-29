// @ts-nocheck
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHARS, ITEMS, ITEM_MAP } from './data';
import { buildCharacter } from './chars3d';
import { buildCity } from './city';
import { nuGeometry, glowTexture, clamp, lerp, rng, FONT } from './gfx';
import { SKILLS } from './skills';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const DAY = 105, DUSK = 10, NIGHT = 45, DAWN = 10, CYCLE = DAY + DUSK + NIGHT + DAWN;
const NEG = new Set(['stun', 'slow', 'burn', 'blind', 'silence', 'root', 'confuse', 'provoke', 'fear', 'atkDown', 'defDown', 'down']);
const ST_ICON: any = { stun: '💫', slow: '🐌', burn: '🔥', blind: '😵', silence: '🤐', root: '⛓', confuse: '❓', provoke: '💢', fear: '😱', atkDown: '⬇ATK', defDown: '⬇DEF', down: '💤', mark: '🎯' };
const BF_ICON: any = { atkUp: '⬆ATK', spdUp: '⬆SPD', itemAtk: '💪', itemSpd: '⚡', itemDef: '🛡', henshin: '🦸', shield: '🔰', guard: '🛡', cdFast: '⏩', stealth: '🗑', reflect: '🪞', mob150: '🐱', poseGuard: '🧍', umbrella: '☂', shutter: '📸' };
const ang = (a: number) => { while (a > PI) a -= PI * 2; while (a < -PI) a += PI * 2; return a; };

export class Game {
  o: any; renderer: any; scene: any; camera: any; city: any; world: any;
  fighters: any[] = []; teams: any[] = []; active: any; human: any;
  time = 0; clock = 0; day = 1; started = false; paused = false; ended = false; shopOpen = false; graceT = 3.5;
  inv: any = {}; itemTarget = 'self'; log: any[] = []; banner: any = null; stats = { kills: 0, ni: 0, nuBroken: 0, earned: 0 };
  keys = new Set<string>(); inp = { mx: 0, mz: 0, atk: false, skill: false, jump: false, tmx: 0, tmz: 0 };
  camYaw = 0; camPitch = 0.28; camDist = 4.6; shakeT = 0; locked = false; isTouch = false;
  projs: any[] = []; zones: any[] = []; rings: any[] = []; beams: any[] = []; texts: any[] = []; nuObjs: any[] = [];
  nightF = 0; prevNight = false; lastPhaseLabel = ''; hudT = 0; raf = 0; lastTs = 0; flashT = 0; vioFlash = 0;
  audio: any = null; miniBg: any = null; nuGeos: any = {}; R = rng(Date.now() & 0xffff);
  particles: any; sky: any; sun: any; hemi: any; stars: any; moon: any; sunSprite: any; clouds: any[] = [];
  binMesh: any; outlineLOD = new Map();
  steamT = 0;

  constructor(o: any) {
    this.o = o; this.isTouch = matchMedia('(pointer: coarse)').matches;
    const c = o.container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isTouch ? 1.5 : 1.75));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    c.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.25, 900);
    this.scene.fog = new THREE.Fog(0xbfe0ff, 90, 520);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.35;
    this.city = buildCity(); this.world = this.city.world; this.scene.add(this.city.group);
    this.setupLights(); this.setupSky(); this.setupFx(); this.buildNu(); this.buildMiniBg();
    this.spawnFighters(o.team);
    this.bind(); this.resize();
    this.msg('試合開始！ 17チーム・34人の中から最後の1チームを目指せ', 'info', 4);
    this.started = true; this.lastTs = performance.now();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  // ---------------- セットアップ ----------------
  setupLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x9a8f80, 1.0); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.6); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(this.isTouch ? 1024 : 2048, this.isTouch ? 1024 : 2048);
    s.camera.left = -48; s.camera.right = 48; s.camera.top = 48; s.camera.bottom = -48; s.camera.near = 1; s.camera.far = 320; s.bias = -0.0005; s.normalBias = 0.05;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.lamp = new THREE.PointLight(0xffd9a0, 0, 26, 1.6); this.scene.add(this.lamp);
  }
  lamp: any;
  setupSky() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x3f86e6) }, hor: { value: new THREE.Color(0xbfe0ff) }, sunDir: { value: V(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff0c0) } },
      vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vd; void main(){ float h = clamp(vd.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.55)); float s = max(dot(normalize(vd), normalize(sunDir)),0.0); c += sunCol*(pow(s,48.0)*0.55 + pow(s,6.0)*0.18); if(vd.y<0.0) c = hor*0.8; gl_FragColor = vec4(c,1.0); }',
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 14), mat); this.sky.renderOrder = -10; this.scene.add(this.sky);
    const sp = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) { const a = Math.random() * PI * 2, e = Math.random() * 1.3 + 0.1; const r = 760; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.scene.add(this.stars);
    const mk = (col: number, s: number) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, fog: false, depthWrite: false, transparent: true })); m.scale.set(s, s, 1); this.scene.add(m); return m; };
    this.sunSprite = mk(0xfff2c0, 140); this.moon = mk(0xdfe8ff, 70);
    const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; const x = cc.getContext('2d')!;
    for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(40 + i * 12, 64 + Math.sin(i) * 16, 0, 40 + i * 12, 64 + Math.sin(i) * 16, 38); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); }
    const ct = new THREE.CanvasTexture(cc);
    for (let i = 0; i < 12; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, fog: false, depthWrite: false, transparent: true, opacity: 0.9 })); const a = i * 0.52 + Math.random(); m.position.set(Math.cos(a) * 520, 150 + Math.random() * 90, Math.sin(a) * 520); m.scale.set(300 + Math.random() * 200, 110, 1); m.userData.a = a; m.userData.sp = 0.003 + Math.random() * 0.004; this.scene.add(m); this.clouds.push(m); }
  }
  setupFx() {
    const cap = 2500; this.P = { n: 0, cap, pos: new Float32Array(cap * 3), col: new Float32Array(cap * 3), base: new Float32Array(cap * 3), vel: new Float32Array(cap * 3), life: new Float32Array(cap), max: new Float32Array(cap) };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.P.col, 3));
    g.setDrawRange(0, 0);
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.42, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.particles.frustumCulled = false; this.scene.add(this.particles);
    // ゴミ箱
    const bg = new THREE.Group(); const bm = new THREE.MeshStandardMaterial({ color: 0x4a6a58, roughness: 0.8 });
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 1.25, 14), bm); b1.position.y = 0.65; const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0x35503f })); b2.position.y = 1.32;
    b1.castShadow = true; bg.add(b1, b2); this.binMesh = bg;
  }
  P: any;
  buildNu() {
    const cols = [0xc060ff, 0x40c8ff, 0xff7ab0, 0xffc830];
    cols.forEach((c, i) => { this.nuGeos[i] = nuGeometry(c, i === 3 ? 0.085 : 0.075, 0.7); });
    const types = [
      { hp: 40, n: 25, s: 1.5, c: 0 }, { hp: 70, n: 45, s: 1.9, c: 1 }, { hp: 110, n: 80, s: 2.3, c: 2 }, { hp: 190, n: 250, s: 3.0, c: 3 },
    ];
    this.city.nuSpots.forEach((p: number[], i: number) => {
      const t = types[i % 19 === 7 || i % 23 === 11 ? 3 : i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0];
      const grp = new THREE.Group(); grp.position.set(p[0], 0, p[1]);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: t.c === 3 ? 0.8 : 0.05, emissive: cols[t.c], emissiveIntensity: 0.28 });
      const gl = new THREE.Mesh(this.nuGeos[t.c], mat); gl.scale.setScalar(t.s); gl.position.y = 0.55 + t.s * 0.55; gl.castShadow = true; grp.add(gl);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(t.s * 0.42, t.s * 0.5, 0.5, 10), new THREE.MeshStandardMaterial({ color: t.c === 3 ? 0xd0a030 : 0x55525e, roughness: 0.6, metalness: 0.4 })); base.position.y = 0.25; grp.add(base);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.5, 16, 8, 1, true), new THREE.MeshBasicMaterial({ color: cols[t.c], transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); beam.position.y = 8; grp.add(beam);
      this.scene.add(grp);
      const ob = { x: p[0], z: p[1], hp: t.hp, maxHp: t.hp, n: t.n, alive: true, grp, gl, t, respawn: 0, hit: 0, size: t.s };
      this.world.add({ x0: p[0] - 0.55, x1: p[0] + 0.55, z0: p[1] - 0.55, z1: p[1] + 0.55, y0: 0, y1: 0.5, tag: 'nu' });
      this.nuObjs.push(ob);
    });
  }
  buildMiniBg() {
    const S = 480, k = S / 320; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
    x.fillStyle = '#2a3040'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#4a5060'; for (const r of [-55, 55]) { x.fillRect((r - 10 + 160) * k, 0, 20 * k, S); x.fillRect(0, (r - 10 + 160) * k, S, 20 * k); }
    x.fillStyle = '#586070'; x.fillRect((-15 + 160) * k, (-45 + 160) * k, 30 * k, 90 * k); x.fillRect((-45 + 160) * k, (-15 + 160) * k, 90 * k, 30 * k);
    for (const b of this.world.boxes) { if (b.y1 < 3) continue; x.fillStyle = b.y1 > 30 ? '#8a94a8' : b.y1 > 12 ? '#727c90' : '#5f6a7c'; x.fillRect((b.x0 + 160) * k, (b.z0 + 160) * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); }
    this.miniBg = c; this.miniK = k;
  }
  miniK = 1.5;

  spawnFighters(pair: string[]) {
    const ids = CHARS.map((c) => c.id); const mine = pair.slice(0, 2);
    const rest = ids.filter((i) => !mine.includes(i)); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.R() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const pairs = [mine]; for (let i = 0; i < rest.length; i += 2) pairs.push([rest[i], rest[i + 1]]);
    const sp = this.city.spawns.slice(0, 17).sort(() => this.R() - 0.5);
    pairs.forEach((pr, ti) => {
      const team: any = { id: ti, human: ti === 0, n: ti === 0 ? 60 : 40, members: [], name: ti === 0 ? 'あなたのチーム' : 'チーム' + ti, out: false };
      this.teams.push(team);
      pr.forEach((id, k) => {
        const def = CHARS.find((c) => c.id === id)!; const model = buildCharacter(def);
        const f: any = { id, def, team, model, controlled: false, alive: true, hp: 0, maxHp: 100 + Math.round(def.def * 2.4), pos: V(sp[ti][0] + k * 2.4, 0, sp[ti][1]), vel: V(), kv: V(), mv: V(), vy: 0, onGround: true, yaw: this.R() * PI * 2,
          st: {}, bf: {}, cd: { atk: 0, skill: 4 }, atk: null, cast: -1, chan: null, dash: null, vuln: 0, noAct: 0, poseT: 0, combo: 0, comboT: 0, hurtT: 0, downK: 0, deadT: 0, harassT: 0, vioT: 0, vioN: 0,
          intent: { dx: 0, dz: 0, atk: false, skill: false, jump: false }, ai: { t: this.R() * 0.5, target: null, dest: null, strafe: this.R() < 0.5 ? 1 : -1, strafeT: 0, flee: 0, nu: null, side: 1, stuck: 0, lastPos: V() }, say: null, wallT: 0, wallV: false, tapedFx: 0, kills: 0, shutterT: 0, outl: [] };
        f.hp = f.maxHp; f.pos.y = this.world.ground(f.pos.x, f.pos.z, 2, 0.5);
        if (!this.world.free(f.pos.x, f.pos.z, 0.6)) { f.pos.x += 3; }
        team.members.push(f); this.fighters.push(f); this.scene.add(model.root);
        model.root.traverse((c: any) => { if (c.userData.outline) f.outl.push(c); });
      });
      team.members[0].partner = team.members[1]; team.members[1].partner = team.members[0];
    });
    this.human = this.teams[0]; this.active = this.human.members[0]; this.active.controlled = true;
    this.camYaw = this.active.yaw;
  }

  // ---------------- 入力 ----------------
  bind() {
    const el = this.renderer.domElement;
    const kd = (e: KeyboardEvent) => {
      if (this.ended) return; const c = e.code;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
      if (this.keys.has(c)) return; this.keys.add(c);
      if (c === 'Tab' || c === 'KeyC' || c === 'KeyX') this.swap();
      if (c === 'KeyB' || c === 'KeyF') this.o.onShop && this.o.onShop();
      if (c === 'KeyT') { this.itemTarget = this.itemTarget === 'self' ? 'partner' : 'self'; }
      if (c.startsWith('Digit')) { const n = +c.slice(5) - 1; if (ITEMS[n]) this.useItem(ITEMS[n].id); }
      this.initAudio();
    };
    const ku = (e: KeyboardEvent) => { this.keys.delete(e.code); };
    const mm = (e: MouseEvent) => { if (this.locked) { this.camYaw -= e.movementX * 0.0024; this.camPitch = clamp(this.camPitch + e.movementY * 0.0024, -0.45, 1.1); } else if (e.buttons & 2) { this.camYaw -= e.movementX * 0.005; this.camPitch = clamp(this.camPitch + e.movementY * 0.005, -0.45, 1.1); } };
    const md = (e: MouseEvent) => {
      this.initAudio(); if (this.isTouch || this.shopOpen || this.paused) return;
      if (e.button === 0) { this.inp.atk = true; if (!this.locked && el.requestPointerLock) { try { const p: any = el.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (_) { /* */ } } }
      if (e.button === 2 && this.locked) this.inp.skill = true;
    };
    const mu = (e: MouseEvent) => { if (e.button === 0) this.inp.atk = false; if (e.button === 2) this.inp.skill = false; };
    const pl = () => { this.locked = document.pointerLockElement === el; if (!this.locked && this.started && !this.ended && !this.shopOpen && !this.isTouch && this.lockedBefore) { this.paused = true; this.o.onPause && this.o.onPause(true); } this.lockedBefore = this.locked; };
    const ctx = (e: Event) => e.preventDefault();
    const rs = () => this.resize();
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('mousemove', mm); window.addEventListener('mousedown', md); window.addEventListener('mouseup', mu);
    document.addEventListener('pointerlockchange', pl); window.addEventListener('contextmenu', ctx); window.addEventListener('resize', rs);
    this.unbind = () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('mousemove', mm); window.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); document.removeEventListener('pointerlockchange', pl); window.removeEventListener('contextmenu', ctx); window.removeEventListener('resize', rs); };
  }
  unbind: any; lockedBefore = false;
  // タッチ用
  setMove(x: number, y: number) { this.inp.tmx = x; this.inp.tmz = y; }
  look(dx: number, dy: number) { this.camYaw -= dx * 0.006; this.camPitch = clamp(this.camPitch + dy * 0.006, -0.45, 1.1); }
  press(name: string, down = true) {
    this.initAudio();
    if (name === 'atk') this.inp.atk = down; else if (name === 'skill') this.inp.skill = down; else if (name === 'jump') this.inp.jump = down;
    else if (down && name === 'swap') this.swap();
  }
  resume() { this.paused = false; this.lastTs = performance.now(); const el = this.renderer.domElement; if (!this.isTouch && el.requestPointerLock) { try { const p: any = el.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (_) { /* */ } } this.lockedBefore = true; this.o.onPause && this.o.onPause(false); }
  setShop(v: boolean) { this.shopOpen = v; if (v) { this.inp.atk = false; this.inp.skill = false; this.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); this.lockedBefore = false; } else { this.lastTs = performance.now(); } }
  resize() {
    const c = this.o.container; const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 1 ? 74 : 62; this.camera.updateProjectionMatrix();
    const ov = this.o.overlay; if (ov) { ov.width = w; ov.height = h; }
  }
  initAudio() { if (this.audio) return; try { this.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { this.audio = null; } }
  sfx(kind: string) {
    const a = this.audio; if (!a || a.state === 'closed') return; if (a.state === 'suspended') a.resume();
    const t = a.currentTime; const tone = (f0: number, f1: number, d: number, type: any, v: number) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d); };
    if (kind === 'hit') tone(220, 80, 0.1, 'square', 0.05); else if (kind === 'crit') { tone(420, 90, 0.16, 'sawtooth', 0.07); } else if (kind === 'boom') tone(120, 30, 0.45, 'sawtooth', 0.12);
    else if (kind === 'coin') { tone(880, 1320, 0.12, 'triangle', 0.06); } else if (kind === 'warn') { tone(300, 200, 0.4, 'sawtooth', 0.08); } else if (kind === 'skill') tone(300, 900, 0.25, 'triangle', 0.06); else if (kind === 'break') tone(500, 120, 0.2, 'square', 0.05);
  }

  // ---------------- ステータス ----------------
  isNight() { return this.clock >= DAY + DUSK; }
  stat(f: any, k: string) {
    const d = f.def, b = f.bf; let v = d[k];
    const pochi = f.id === 'pochi' && this.fighters.some((e) => e.id === 'tama' && e.alive);
    if (k === 'atk') {
      v *= (b.atkUp?.v || 1) * (b.itemAtk?.v || 1) * (b.henshin?.v || 1);
      if (f.st.atkDown) v *= 1 - f.st.atkDown.v;
      if (f.team.members.some((m: any) => m.id === 'yui' && m.alive)) v *= 1.15;
      if (f.id === 'redA' && f.hp <= f.maxHp * 0.3) v *= 1.25;
      if (f.id === 'momiji' && f.partner && f.partner.alive && (f.partner.def.gender === 'f' || f.partner.hp < f.partner.maxHp * 0.4)) v *= 1.3;
      if (f.id === 'senshain') v *= 1 + 0.1 * this.foesNear(f, f.pos, 10).length;
      if (pochi) v *= 1.2;
      for (const w of this.fighters) if (w.id === 'wakako' && w.alive && w.team !== f.team && w.pos.distanceTo(f.pos) < 8) { v *= 0.9; break; }
    } else if (k === 'def') {
      v *= (b.itemDef?.v || 1) * (b.henshin?.v || 1); if (f.st.defDown) v *= 1 - f.st.defDown.v; if (f.st.provoke) v *= 0.9;
      if (f.id === 'redA' && f.hp <= f.maxHp * 0.3) v *= 1.25;
      if (f.id === 'ayatsugu' && this.nearWall(f)) v *= 1.2;
      if (f.shutterT > 0) v *= 1.2; if (pochi) v *= 1.2;
    } else if (k === 'mob') {
      if (b.mob150) v = 150; if (f.id === 'shiro') v += 10; if (f.id === 'gari' && f.hp <= f.maxHp * 0.3) v += 40;
      v *= (b.henshin?.v ? 1.35 : 1) * (f.shutterT > 0 ? 1.2 : 1) * (pochi ? 1.2 : 1);
    } else if (pochi) v *= 1.2;
    return v;
  }
  nearWall(f: any) {
    if (f.wallT > 0) return f.wallV; f.wallT = 0.3; let r = false;
    for (const b of this.world.near(f.pos.x - 2.5, f.pos.z - 2.5, f.pos.x + 2.5, f.pos.z + 2.5)) { if (b.y1 < 3) continue; const cx = clamp(f.pos.x, b.x0, b.x1), cz = clamp(f.pos.z, b.z0, b.z1); if (Math.hypot(cx - f.pos.x, cz - f.pos.z) < 2.3) { r = true; break; } }
    f.wallV = r; return r;
  }
  speedOf(f: any) {
    let s = 3.9 + this.stat(f, 'mob') * 0.052; s *= (f.bf.spdUp?.v || 1) * (f.bf.itemSpd?.v || 1);
    if (f.st.slow) s *= 1 - Math.min(0.85, f.st.slow.v); return s;
  }
  atkInterval(f: any) {
    let t = Math.max(0.28, 0.95 - this.stat(f, 'mob') * 0.0065);
    if (f.id === 'baka') t *= 0.8; if (f.id === 'hina' && f.partner && f.partner.alive && f.partner.pos.distanceTo(f.pos) < 7) t *= 0.8;
    return t;
  }
  skillCd(f: any) { let c = f.def.cd * (1.25 - f.def.think * 0.0085); if (f.id === 'murayama') c *= 0.85; return Math.max(3, c); }
  detectR(f: any) { return 45 + this.stat(f, 'land') * 1.1; }

  status(v: any, key: string, dur: number, val = 0, src: any = null) {
    if (!v.alive) return false; const neg = NEG.has(key);
    if (neg) {
      if (this.isNight() && src && src.team !== v.team) return false;
      if (v.id === 'yuumi' && ['blind', 'provoke', 'fear'].includes(key)) { return false; }
      if (v.id === 'yumea' && key === 'blind') return false;
      if (v.id === 'redB' && Math.random() < 0.2) return false;
      if (v.id === 'wakamatsu' && Math.random() < 0.3) { this.say(v, 'わからん'); return false; }
      if (v.id === 'tama') dur *= 0.8;
      if (src && src.id === 'kanno' && ['root', 'slow', 'stun'].includes(key)) dur *= 1.3;
      if (key === 'down' && v.id === 'shiro') dur *= 0.5;
      if (src && src.team !== v.team) src.harassT = 12;
      if (key === 'blind' && v.controlled) this.flashT = Math.max(this.flashT, Math.min(dur, 2.5));
    }
    const cur = v.st[key]; if (cur && cur.t > dur && cur.v >= val) return true;
    v.st[key] = { t: dur, v: val, src }; return true;
  }
  buff(f: any, k: string, dur: number, v = 1) { f.bf[k] = { t: dur, v }; }
  heal(f: any, amt: number) { if (!f.alive) return; const a = Math.min(amt, f.maxHp - f.hp); f.hp += a; if (a > 0.5) this.floatText(f.pos, '+' + Math.round(a), '#6dff9a'); }
  cleanse(f: any) { for (const k of Object.keys(f.st)) if (NEG.has(k)) delete f.st[k]; }

  // ---------------- ダメージ ----------------
  hurt(att: any, vic: any, mul: number, o: any = {}) {
    if (!vic.alive || (att && att.team === vic.team)) return 0;
    if (this.graceT > 0 && att) return 0;
    if (att && this.isNight() && o.kind !== 'dot') { if (att.team.human) this.violation(att); return 0; }
    const kind = o.kind || 'melee'; const R = Math.random;
    if (att && kind !== 'dot') {
      if (att.st.blind && R() < 0.6) { this.floatText(vic.pos, 'MISS', '#ffffff'); return 0; }
      if (att.st.provoke && R() < 0.15) { this.floatText(vic.pos, 'MISS', '#ffffff'); return 0; }
      if (vic.id === 'ukki' && o.ranged && R() < 0.3) { this.floatText(vic.pos, 'ひらり！', '#ffe070'); this.say(vic, 'ウキッ！'); return 0; }
      if (vic.id === 'gari' && R() < 0.2) { this.floatText(vic.pos, 'ひらり', '#ffffff'); return 0; }
      if (vic.id === 'period' && !vic.st.down && R() < 0.2) { this.floatText(vic.pos, '転んで回避！', '#d8b0ff'); this.say(vic, 'きゃあっ！'); this.status(vic, 'down', 1.0, 0, null); this.aoe(vic, vic.pos, 3.2, 0.5, { kb: 3, kbUp: 1.5 }); return 0; }
    }
    const pierce = !!o.pierce || (att && att.id === 'tsumori');
    let dmg = att ? this.stat(att, 'atk') * 0.34 * mul : mul;
    let crit = false;
    if (att) {
      if (att.id === 'yamamoto' && vic.vuln > 0) dmg *= 1.3;
      if (att.id === 'sugano' && vic.def.atk < att.def.atk) dmg *= 1.2;
      if (att.id === 'kounosuke') { const to = att.pos.clone().sub(vic.pos).setY(0).normalize(); if (to.x * Math.sin(vic.yaw) + to.z * Math.cos(vic.yaw) < -0.25) { dmg *= 1.4; this.floatText(vic.pos, 'BACKSTAB', '#ffb0ff'); } }
      if (att.id === 'elise') dmg *= 1 + 0.25 * clamp((att.pos.distanceTo(vic.pos) - 5) / 20, 0, 1);
      if (att.id === 'suzu' && (vic.harassT > 0 || vic.id === 'yurine')) dmg *= 1.25;
      if (vic.st.mark && vic.st.mark.src === att) dmg *= 1.5;
      let cc = 0.04 + this.stat(att, 'think') * 0.003; if (att.id === 'mito') cc += 0.2; if (att.id === 'hina' && att.partner && att.partner.alive && att.partner.pos.distanceTo(att.pos) < 7) cc += 0.25;
      if (kind !== 'dot' && R() < cc) { crit = true; dmg *= 1.7; }
    }
    if (!o.ignoreDef && !pierce) { const d = this.stat(vic, 'def'); dmg *= 1 - d / (d + 100); } else if (!o.ignoreDef && pierce) { const d = this.stat(vic, 'def'); dmg *= 1 - d / (d + 100); }
    if (!pierce) {
      if (vic.id === 'yasuo') dmg *= 0.9;
      if (vic.bf.guard) dmg *= vic.bf.guard.v; if (vic.bf.poseGuard) dmg *= vic.bf.poseGuard.v;
      if (vic.bf.umbrella && att && att.pos.clone().sub(vic.pos).setY(0).normalize().dot(V(Math.sin(vic.yaw), 0, Math.cos(vic.yaw))) > 0.1) dmg *= vic.bf.umbrella.v;
      if (vic.partner && vic.partner.alive && vic.partner.id === 'hibiki' && vic.partner.pos.distanceTo(vic.pos) < 14) dmg *= 0.85;
      if (vic.id === 'chin' && o.basic && att && att.pos.clone().sub(vic.pos).setY(0).normalize().dot(V(Math.sin(vic.yaw), 0, Math.cos(vic.yaw))) > 0.35) { dmg *= 0.75; this.floatText(vic.pos, 'ガード', '#ffd080'); }
      if (vic.bf.shield) { const a = Math.min(vic.bf.shield.v, dmg); vic.bf.shield.v -= a; dmg -= a; if (vic.bf.shield.v <= 0) delete vic.bf.shield; if (dmg <= 0) { this.floatText(vic.pos, 'BLOCK', '#8ad0ff'); return 0; } }
    }
    dmg = Math.max(1, dmg);
    vic.hp -= dmg; vic.hurtT = 0.25;
    this.floatText(vic.pos, String(Math.round(dmg)), crit ? '#ffd23d' : (att && att.team.human ? '#ffffff' : '#ff8a8a'), crit);
    this.burst(vic.pos.clone().setY(vic.pos.y + 1.2), crit ? 0xffd23d : 0xffffff, crit ? 14 : 7, 4, 2, 0.4);
    if (att && att.team.human) this.sfx(crit ? 'crit' : 'hit');
    if (o.kb && kind !== 'dot' && att) {
      let kb = o.kb; if (vic.id === 'shiro') kb *= 0.5; if (vic.id === 'yasuo') kb *= 0.5;
      const dir = vic.pos.clone().sub(att.pos).setY(0); if (dir.lengthSq() < 1e-6) dir.set(Math.sin(att.yaw), 0, Math.cos(att.yaw)); dir.normalize();
      vic.kv.copy(dir).multiplyScalar(kb * 4); vic.vy = Math.max(vic.vy, (o.kbUp || 0) * (vic.id === 'shiro' ? 0.5 : 1) * 1.6); if ((o.kbUp || 0) > 0) vic.onGround = false;
      if (kb > 8 && vic.id !== 'yasuo') this.status(vic, 'down', vic.id === 'shiro' ? 0.8 : 1.4, 0, null);
    }
    if (vic.poseT > 0 && vic.id === 'redB' && att && (vic.counterT || 0) <= 0) { vic.counterT = 0.5; this.aoe(vic, vic.pos, 5, 0.6, { kb: 6, kbUp: 2 }); this.ring(vic.pos, 0xffa030, 5, 0.3); }
    if (att && att.id === 'yurine') { this.status(vic, 'provoke', 5, 0, att); this.status(vic, 'defDown', 5, 0.12, att); }
    if (vic.id === 'tsumori' || true) { /* noop */ }
    if (vic.hp <= 0) this.kill(vic, att);
    return dmg;
  }
  dot(f: any, dmg: number, src: any) { if (!f.alive) return; f.hp -= dmg; if (f.hp <= 0) this.kill(f, src); }
  violation(f: any) {
    if (f.vioT > 0) return; f.vioT = 2.2; f.vioN++; this.stats.ni++;
    this.say(f, '…！'); this.sfx('warn');
    if (f.vioN === 1) this.msg('ニ・ホンジン「夜は戦闘禁止です。今回は警告にとどめます」', 'warn', 3.5);
    else {
      const lose = Math.min(this.human.n, 40 * (f.vioN - 1)); this.human.n -= lose;
      f.hp = Math.max(1, f.hp - f.maxHp * 0.12); this.status(f, 'stun', 1.6, 0, null); this.lightning(f.pos); this.vioFlash = 0.6;
      this.msg(`ニ・ホンジン「違反${f.vioN}回目！天罰です。（-${lose}N / 体力ダメージ）」`, 'warn', 4);
    }
  }
  kill(v: any, att: any) {
    if (!v.alive) return; v.alive = false; v.hp = 0; v.chan = null; v.dash = null; v.atk = null; v.deadT = 0; v.st = {}; v.bf = {};
    this.ring(v.pos, 0xffffff, 3, 0.6); this.burst(v.pos.clone().setY(v.pos.y + 1), 0xffffff, 40, 6, 4, 1.0); this.sfx('boom');
    if (att) { att.kills++; att.team.n += 60; if (att.team.human) { this.stats.kills++; this.stats.earned += 60; } }
    this.pushLog(`${att ? att.def.name : '運営'} が ${v.def.name} を撃破！`, att && att.team.human ? 'good' : v.team.human ? 'bad' : '');
    if (v.team.human) { this.msg(`${v.def.name} がリタイア…`, 'bad', 3); if (v.controlled) { const p = v.partner; v.controlled = false; if (p && p.alive) { p.controlled = true; this.active = p; this.msg(`${p.def.name} の操作に切り替わった！`, 'info', 3); } } }
    if (v.partner && !v.partner.alive) { v.team.out = true; this.pushLog(`${v.team.name} が全滅！ 残り${this.teamsLeft()}チーム`, ''); }
    const left = this.teams.filter((t) => t.members.some((m: any) => m.alive));
    if (!this.human.members.some((m: any) => m.alive)) this.finish(false);
    else if (left.length === 1) this.finish(true);
  }
  teamsLeft() { return this.teams.filter((t) => t.members.some((m: any) => m.alive)).length; }
  finish(win: boolean) {
    if (this.ended) return; this.ended = true; if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => this.o.onEnd && this.o.onEnd({ win, ...this.stats, day: this.day, teamsLeft: this.teamsLeft(), time: this.time, members: this.human.members.map((m: any) => m.def.name) }), win ? 1200 : 1800);
  }

  // ---------------- 検索ヘルパー ----------------
  foes(f: any) { return this.fighters.filter((e) => e.alive && e.team !== f.team); }
  foesNear(f: any, pos: any, r: number, coneDeg = 360, dir: any = null) {
    const out = []; const cs = coneDeg < 360 ? Math.cos((coneDeg / 2) * PI / 180) : -2;
    for (const e of this.fighters) {
      if (!e.alive || e.team === f.team || e.bf.stealth && false) continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, d = Math.hypot(dx, dz); if (d > r + 0.4 || Math.abs(e.pos.y - pos.y) > 4.5) continue;
      if (cs > -2) { const dd = dir || this.fwd(f); if (d > 0.5 && (dx * dd.x + dz * dd.z) / d < cs) continue; }
      out.push(e);
    }
    return out;
  }
  fwd(f: any) { return V(Math.sin(f.yaw), 0, Math.cos(f.yaw)); }
  frontFoe(f: any, range: number, cone: number) { const es = this.foesNear(f, f.pos, range, cone); let b = null, bd = 1e9; for (const e of es) { const d = e.pos.distanceTo(f.pos); if (d < bd) { bd = d; b = e; } } return b; }
  camDirV() { return V(Math.sin(this.camYaw) * Math.cos(this.camPitch), -Math.sin(this.camPitch) * 0.5, Math.cos(this.camYaw) * Math.cos(this.camPitch)).normalize(); }
  bestFoe(f: any, range: number, cone: number) {
    if (!f.controlled && f.ai.target && f.ai.target.alive && f.ai.target.pos.distanceTo(f.pos) <= range) return f.ai.target;
    const base = f.controlled ? V(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)) : this.fwd(f);
    let b = null, bs = 1e9; const cs = Math.cos((cone / 2) * PI / 180);
    for (const e of this.foes(f)) {
      if (e.bf.stealth) continue; const dx = e.pos.x - f.pos.x, dz = e.pos.z - f.pos.z, d = Math.hypot(dx, dz); if (d > range) continue;
      const c = d < 0.5 ? 1 : (dx * base.x + dz * base.z) / d; if (c < cs && d > 3) continue;
      if (this.world.blocked(f.pos.x, f.pos.y + 1.3, f.pos.z, e.pos.x, e.pos.y + 1.2, e.pos.z)) continue;
      const s = (1 - c) * 30 + d * 0.3; if (s < bs) { bs = s; b = e; }
    }
    return b;
  }
  aimDir(f: any, range = 30, flat = false) {
    const eye = V(f.pos.x, f.pos.y + 1.3, f.pos.z);
    if (f.controlled) {
      const t = this.bestFoe(f, range, 52);
      if (t) { const d = V(t.pos.x, t.pos.y + 1.15, t.pos.z).sub(eye).normalize(); return d; }
      const d = this.camDirV(); d.y *= 0.5; return d.normalize();
    }
    const t = f.ai.target && f.ai.target.alive ? f.ai.target : null;
    if (t) { const err = (1 - f.def.think / 100) * 0.12; const d = V(t.pos.x, t.pos.y + 1.15, t.pos.z).sub(eye).normalize(); d.x += (Math.random() - 0.5) * err; d.z += (Math.random() - 0.5) * err; return d.normalize(); }
    void flat; return this.fwd(f);
  }
  say(f: any, text: string) { f.say = { text, t: 2.2 }; }

  // ---------------- 攻撃 ----------------
  startAttack(f: any) {
    if (f.cd.atk > 0 || f.atk || f.chan || f.dash || f.noAct > 0 || f.st.stun || f.st.down || f.cast >= 0 || this.graceT > 0) return false;
    const iv = this.atkInterval(f); f.cd.atk = iv; const cont = f.comboT > 0; f.comboT = 1.1; f.combo = cont ? (f.combo + 1) % 3 : 0;
    const type = f.def.type; let d = null;
    if (f.controlled) { const t = this.bestFoe(f, type === 'melee' ? 4.5 : type === 'mid' ? 8 : 40, type === 'melee' ? 130 : 70); if (t) d = V(t.pos.x - f.pos.x, 0, t.pos.z - f.pos.z); f.yaw = d && d.lengthSq() > 0.01 ? Math.atan2(d.x, d.z) : this.camYaw; }
    else if (f.ai.target) { const t = f.ai.target; f.yaw = Math.atan2(t.pos.x - f.pos.x, t.pos.z - f.pos.z); }
    f.atk = { t: 0, dur: Math.min(0.68, Math.max(0.22, iv * 0.92)), hit: false, combo: f.combo };
    if (f.def.id === 'redB') f.poseT = Math.max(f.poseT, 0.01);
    return true;
  }
  doHit(f: any) {
    const def = f.def, type = def.type, cm = f.atk.combo; const mul = cm === 2 ? 1.35 : 1; const kb = cm === 2 ? 4 : 1.4;
    const fw = this.fwd(f); const base = f.pos.clone().setY(f.pos.y + 1.0);
    if (type === 'melee') {
      const hs = this.foesNear(f, f.pos, 2.9, 150);
      for (const e of hs) this.hurt(f, e, mul, { kind: 'melee', basic: true, kb });
      this.nuHit(f, 3.0, 150, f.def.atk * 0.5 * mul);
      this.slash(f, def.fx, 2.8, cm); if (hs.length) { this.shakeT = Math.max(this.shakeT, 0.08); }
    } else if (type === 'mid') {
      const hs = this.foesNear(f, f.pos, 6.6, 50).filter((e) => !this.world.blocked(f.pos.x, f.pos.y + 1.2, f.pos.z, e.pos.x, e.pos.y + 1.1, e.pos.z)).sort((a, b) => a.pos.distanceTo(f.pos) - b.pos.distanceTo(f.pos));
      const tgt = hs[0]; const end = tgt ? tgt.pos.clone().setY(tgt.pos.y + 1.1) : base.clone().addScaledVector(fw, 5.5);
      this.beam(base, end, def.fx, 0.18, 0.07);
      if (tgt) this.hurt(f, tgt, mul, { kind: 'melee', basic: true, kb: kb * 0.8 });
      this.nuHit(f, 6.2, 36, f.def.atk * 0.5 * mul);
    } else {
      const d = this.aimDir(f, 40); const p = def.proj || { shape: 'bolt', color: 0xffffff, size: 0.2 };
      this.shoot(f, d, { speed: 32, mul, r: 0.35, shape: p.shape, color: p.color, size: p.size, life: 1.3, basic: true, kb: kb * 0.6 });
    }
    if (f.controlled) this.sfx('hit');
  }
  shoot(f: any, dir: any, o: any) {
    const start = f.pos.clone().setY(f.pos.y + 1.3).addScaledVector(V(dir.x, 0, dir.z).normalize(), 0.7);
    const geoMap: any = { toast: new THREE.BoxGeometry(0.3, 0.05, 0.3), mist: new THREE.SphereGeometry(1, 8, 6), bolt: new THREE.SphereGeometry(1, 8, 6), ink: new THREE.SphereGeometry(1, 10, 8), wafer: new THREE.CylinderGeometry(1, 1, 5, 6), steam: new THREE.SphereGeometry(1, 8, 6) };
    this._pg = this._pg || geoMap; const g = this._pg[o.shape] || this._pg.bolt;
    const mat = new THREE.MeshBasicMaterial({ color: o.color, transparent: o.shape === 'mist' || o.shape === 'steam', opacity: o.shape === 'mist' ? 0.7 : o.shape === 'steam' ? 0.8 : 1 });
    const m = new THREE.Mesh(g, mat); const sc = o.size || 0.2; m.scale.setScalar(o.shape === 'toast' ? 1 : sc); if (o.shape === 'toast') m.scale.setScalar(1);
    if (o.shape === 'wafer') { m.scale.set(sc * 0.2, sc * 0.2, sc * 0.2); m.lookAt(dir); m.rotateX(PI / 2); }
    m.position.copy(start); this.scene.add(m);
    this.projs.push({ m, pos: start, vel: dir.clone().normalize().multiplyScalar(o.speed), owner: f, mul: o.mul, r: o.r || 0.35, life: o.life || 1.2, o, trail: 0 });
  }
  _pg: any;
  aoe(f: any, pos: any, r: number, mul: number, o: any = {}) {
    const dir = o.cone ? this.fwd(f) : null; const es = this.foesNear(f, pos, r, o.cone || 360, dir);
    for (const e of es) { this.hurt(f, e, mul, { kind: 'skill', kb: o.kb || 0, kbUp: o.kbUp || 0, pierce: o.pierce }); if (o.burn) this.status(e, 'burn', o.burn[0], o.burn[1], f); }
    this.nuHit(f, r, o.cone || 360, f.def.atk * 0.5 * mul * 1.2, pos);
    return es;
  }
  nuHit(f: any, range: number, cone: number, dmg: number, pos: any = null) {
    const p = pos || f.pos; const fw = this.fwd(f); const cs = Math.cos((cone / 2) * PI / 180);
    for (const n of this.nuObjs) {
      if (!n.alive) continue; const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); if (d > range + n.size * 0.5 || Math.abs(f.pos.y - 0) > 6) continue;
      if (cone < 360 && d > 0.8 && (dx * fw.x + dz * fw.z) / d < cs) continue;
      this.hurtNu(f, n, dmg * 1.4);
    }
  }
  hurtNu(f: any, n: any, dmg: number) {
    if (!n.alive) return; n.hp -= dmg; n.hit = 0.25; this.burst(V(n.x, 1 + n.size * 0.5, n.z), n.t.c === 3 ? 0xffd040 : 0xd8a0ff, 6, 4, 2, 0.4);
    if (f.team.human) this.sfx('break');
    if (n.hp <= 0) {
      n.alive = false; n.respawn = 75; n.grp.visible = false; this.burst(V(n.x, 1.5, n.z), 0xffd040, 40, 6, 5, 1.0); this.ring(V(n.x, 0, n.z), 0xffe070, 3, 0.5);
      f.team.n += n.n; this.floatText(V(n.x, 2.2, n.z), '+' + n.n + 'N', '#ffe070', true);
      if (f.team.human) { this.stats.nuBroken++; this.stats.earned += n.n; this.sfx('coin'); }
      this.world.boxes.forEach((b: any) => { if (b.tag === 'nu' && b.x0 === n.x - 0.55 && b.z0 === n.z - 0.55) { b._h = b.y1; b.y1 = 0; } });
    }
  }
  useSkill(f: any) {
    if (f.cd.skill > 0 || f.chan || f.dash || f.noAct > 0 || f.st.stun || f.st.down || f.st.silence || f.cast >= 0 || this.graceT > 0) { if (f.controlled && f.st.silence) this.msg('必殺技を封印されている！', 'warn', 1.5); return false; }
    if (f.controlled) { const t = this.bestFoe(f, 26, 70); const d = t ? V(t.pos.x - f.pos.x, 0, t.pos.z - f.pos.z) : null; f.yaw = d && d.lengthSq() > 0.01 && d.length() < 14 ? Math.atan2(d.x, d.z) : this.camYaw; }
    const fn = SKILLS[f.id]; if (!fn) return false;
    const ok = fn(this, f);
    if (!ok) { f.cd.skill = Math.max(f.cd.skill, 1.5); return false; }
    f.cd.skill = this.skillCd(f); f.cast = 0; f.atk = null;
    if (f.partner && f.partner.alive && f.partner.id === 'himena') f.partner.shutterT = 6;
    if (f.team.human) this.sfx('skill');
    return true;
  }

  // ---------------- エフェクト ----------------
  ring(pos: any, color: number, r: number, dur: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -PI / 2; m.position.set(pos.x, pos.y + 0.12, pos.z); m.scale.setScalar(0.1); this.scene.add(m); this.rings.push({ m, t: 0, dur, r });
  }
  slash(f: any, color: number, range: number, combo: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 20, 1, -1.0, 2.0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(f.pos.x, f.pos.y + 1.1, f.pos.z); m.rotation.order = 'YXZ'; m.rotation.y = f.yaw - PI / 2; m.rotation.x = -PI / 2 + (combo % 2 ? 0.7 : -0.6) * (combo === 2 ? 0.0 : 1); m.rotation.z = 0;
    m.scale.setScalar(range * 0.6); this.scene.add(m); this.rings.push({ m, t: 0, dur: 0.2, r: range * 0.62, slash: true });
  }
  beam(a: any, b: any, color: number, dur: number, w: number) {
    const len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); this.scene.add(m); this.beams.push({ m, t: 0, dur });
  }
  lightning(pos: any) { const a = pos.clone().add(V(0, 40, 0)); this.beam(a, pos.clone(), 0xffffff, 0.45, 0.5); this.burst(pos, 0xfff0a0, 50, 8, 5, 0.8); this.ring(pos, 0xfff0a0, 5, 0.4); this.shake(0.5); this.sfx('boom'); }
  flash(pos: any) { this.burst(pos.clone().setY(pos.y + 1.4), 0xffffff, 30, 7, 1, 0.5); }
  zone(z: any) {
    const g = new THREE.Group(); g.position.set(z.pos.x, this.world.ground(z.pos.x, z.pos.z, z.pos.y + 1, 1.5) + 0.07, z.pos.z);
    if (z.kind === 'banana') { const p = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.14, 5), new THREE.MeshStandardMaterial({ color: 0xffe040, roughness: 0.6 })); p.rotation.y = Math.random() * 6; g.add(p); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: 0xf2d640 })); q.rotation.y = i * 2.1; q.position.y = 0.05; g.add(q); } }
    else { const c = new THREE.Mesh(new THREE.CircleGeometry(z.r, 28), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); c.rotation.x = -PI / 2; g.add(c);
      if (z.kind === 'tape') for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(z.r * 2, 0.45), new THREE.MeshBasicMaterial({ color: 0x2ab85a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); s.rotation.x = -PI / 2; s.rotation.z = i * PI / 6; s.position.y = 0.01; g.add(s); } }
    this.scene.add(g); z.g = g; z.tick = 0; this.zones.push(z);
  }
  burst(pos: any, color: number, n: number, speed: number, up: number, life: number) {
    const P = this.P; const c = new THREE.Color(color);
    for (let i = 0; i < n && P.n < P.cap; i++) {
      const k = P.n++; const a = Math.random() * PI * 2, s = Math.random() * speed, u = Math.random() * up;
      P.pos[k * 3] = pos.x; P.pos[k * 3 + 1] = pos.y; P.pos[k * 3 + 2] = pos.z;
      P.vel[k * 3] = Math.cos(a) * s; P.vel[k * 3 + 1] = u + 0.5; P.vel[k * 3 + 2] = Math.sin(a) * s;
      P.base[k * 3] = c.r; P.base[k * 3 + 1] = c.g; P.base[k * 3 + 2] = c.b; P.life[k] = P.max[k] = life * (0.6 + Math.random() * 0.6);
    }
  }
  floatText(pos: any, text: string, color: string, big = false) { this.texts.push({ pos: pos.clone().setY(pos.y + 2.0 + Math.random() * 0.3), text, color, t: 0, big, dx: (Math.random() - 0.5) * 30 }); if (this.texts.length > 60) this.texts.shift(); }
  shake(v: number) { this.shakeT = Math.max(this.shakeT, v); }
  msg(text: string, kind = 'info', dur = 3) { this.banner = { text, kind, t: dur, id: Math.random() }; }
  pushLog(text: string, kind: string) { this.log.unshift({ text, kind, t: 7 }); if (this.log.length > 6) this.log.pop(); }

  // ---------------- 時計・昼夜 ----------------
  updateClock(dt: number) {
    const prevC = this.clock; this.clock += dt; if (this.clock >= CYCLE) { this.clock -= CYCLE; this.day++; this.msg(`${this.day}日目の朝。戦闘再開！`, 'info', 3.5); this.pushLog(`${this.day}日目・昼：戦闘可能`, ''); }
    if (prevC < DAY + DUSK && this.clock >= DAY + DUSK) { this.msg('夜になった。戦闘禁止タイム！ぬを壊して稼ぎ、Nショップで準備しよう', 'night', 5); this.pushLog('夜：戦闘禁止（ニ・ホンジンが監視中）', ''); }
    if (prevC < DAY && this.clock >= DAY) this.msg('日が暮れてきた…まもなく戦闘禁止', 'info', 3);
    const c = this.clock; let nf = 0;
    if (c < DAY) nf = 0; else if (c < DAY + DUSK) nf = (c - DAY) / DUSK; else if (c < DAY + DUSK + NIGHT) nf = 1; else nf = 1 - (c - DAY - DUSK - NIGHT) / DAWN;
    this.nightF = nf;
  }
  phaseInfo() {
    const c = this.clock;
    if (c < DAY) return { label: '昼', sub: '戦闘OK', left: DAY - c, night: false };
    if (c < DAY + DUSK) return { label: '夕方', sub: 'まもなく戦闘禁止', left: DAY + DUSK - c, night: false };
    if (c < DAY + DUSK + NIGHT) return { label: '夜', sub: '戦闘禁止', left: DAY + DUSK + NIGHT - c, night: true };
    return { label: '夜明け', sub: '戦闘禁止', left: CYCLE - c, night: true };
  }
  updateSky(dt: number) {
    const n = this.nightF, dusk = Math.max(0, 1 - Math.abs(n * 2 - 1)) * ((this.clock > 60 && this.clock < DAY + DUSK + 5) || this.clock > CYCLE - DAWN - 1 ? 1 : 0);
    const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    const top = mix(0x3f86e6, 0x050818, n).lerp(new THREE.Color(0x3a4a8a), dusk * 0.5);
    const hor = mix(0xbfe0ff, 0x1a2650, n).lerp(new THREE.Color(0xff9a60), dusk * 0.75);
    this.sky.material.uniforms.top.value.copy(top); this.sky.material.uniforms.hor.value.copy(hor);
    this.scene.fog.color.copy(hor); this.scene.fog.near = lerp(90, 50, n); this.scene.fog.far = lerp(520, 380, n);
    const ph = clamp(this.clock / (DAY + DUSK), 0, 1); const elev = lerp(1.05, 0.06, Math.pow(ph, 1.4)); const az = 0.7 + ph * 1.6;
    const sd = V(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
    const md = V(-0.35, 0.8, 0.45).normalize();
    const ld = sd.clone().lerp(md, n).normalize();
    const camp = this.active.pos;
    this.sun.position.copy(camp).addScaledVector(ld, 130); this.sun.target.position.copy(camp);
    this.sun.color.copy(mix(0xfff1d6, 0x7f94e0, n).lerp(new THREE.Color(0xff9a50), dusk * 0.7));
    this.sun.intensity = lerp(2.7, 0.5, n) * (1 - dusk * 0.25);
    this.hemi.color.copy(mix(0xcfe3ff, 0x5a6aa8, n)); this.hemi.groundColor.copy(mix(0x9a8f80, 0x2a2a3a, n)); this.hemi.intensity = lerp(1.0, 0.4, n);
    this.scene.environmentIntensity = lerp(0.35, 0.1, n);
    this.renderer.toneMappingExposure = lerp(1.0, 1.05, n);
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position); this.stars.material.opacity = clamp(n * 1.2 - 0.1, 0, 1);
    this.sky.material.uniforms.sunDir.value.copy(sd.clone().lerp(md, n)); this.sky.material.uniforms.sunCol.value.copy(mix(0xfff0c0, 0xaac0ff, n).lerp(new THREE.Color(0xff8040), dusk));
    this.sunSprite.position.copy(this.camera.position).addScaledVector(sd, 700); this.sunSprite.material.opacity = clamp(1 - n * 1.4, 0, 1); this.sunSprite.material.color.copy(mix(0xfff2c0, 0xff8a40, dusk));
    this.moon.position.copy(this.camera.position).addScaledVector(md, 700); this.moon.material.opacity = clamp(n * 1.3 - 0.2, 0, 1);
    for (const c of this.clouds) { c.userData.a += c.userData.sp * dt; const a = c.userData.a; c.position.x = this.camera.position.x + Math.cos(a) * 520; c.position.z = this.camera.position.z + Math.sin(a) * 520; c.material.color.copy(mix(0xffffff, 0x2a3050, n).lerp(new THREE.Color(0xffb890), dusk * 0.6)); c.material.opacity = lerp(0.85, 0.3, n); }
    this.lamp.intensity = n * 14; this.lamp.position.set(camp.x, camp.y + 4, camp.z);
    this.city.update(n, this.time);
  }

  // ---------------- メインループ ----------------
  loop(ts: number) {
    this.raf = requestAnimationFrame((t) => this.loop(t));
    let dt = (ts - this.lastTs) / 1000; this.lastTs = ts; dt = Math.min(0.05, Math.max(0.001, dt));
    if (!this.paused && !this.shopOpen) this.update(dt);
    this.render(dt);
  }
  update(dt: number) {
    this.time += dt; if (!this.ended) this.updateClock(dt);
    if (this.graceT > 0) this.graceT -= dt;
    const a = this.active;
    // 入力 → 操作中キャラの意図
    if (a && a.alive) {
      const k = this.keys; let mx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), mz = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
      mx += this.inp.tmx; mz += this.inp.tmz; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      if (k.has('ArrowLeft')) this.camYaw += 1.9 * dt; if (k.has('ArrowRight')) this.camYaw -= 1.9 * dt; if (k.has('ArrowUp')) this.camPitch = clamp(this.camPitch - 1.2 * dt, -0.45, 1.1); if (k.has('ArrowDown')) this.camPitch = clamp(this.camPitch + 1.2 * dt, -0.45, 1.1);
      if (a.st.confuse) { mx = -mx; mz = -mz; }
      const sy = Math.sin(this.camYaw), cy = Math.cos(this.camYaw);
      a.intent.dx = sy * mz - cy * mx; a.intent.dz = cy * mz + sy * mx;
      a.intent.atk = this.inp.atk || k.has('KeyJ') || k.has('Enter'); a.intent.skill = this.inp.skill || k.has('KeyQ') || k.has('KeyR') || k.has('KeyK'); a.intent.jump = k.has('Space') || this.inp.jump;
    }
    for (const f of this.fighters) {
      if (!f.alive) { f.deadT += dt; this.animFighter(f, dt); continue; }
      if (!f.controlled) this.ai(f, dt);
      this.updateFighter(f, dt);
    }
    // 分離
    const fl = this.fighters;
    for (let i = 0; i < fl.length; i++) { const a2 = fl[i]; if (!a2.alive) continue; for (let j = i + 1; j < fl.length; j++) { const b = fl[j]; if (!b.alive) continue; const dx = b.pos.x - a2.pos.x, dz = b.pos.z - a2.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.7 * 0.7 && d2 > 1e-6 && Math.abs(a2.pos.y - b.pos.y) < 1.5) { const d = Math.sqrt(d2), p = (0.7 - d) * 0.5; a2.pos.x -= dx / d * p; a2.pos.z -= dz / d * p; b.pos.x += dx / d * p; b.pos.z += dz / d * p; } } }
    this.updateProj(dt); this.updateZones(dt); this.updateFxLists(dt); this.updateNu(dt);
    this.updateSky(dt);
  }

  updateFighter(f: any, dt: number) {
    const I = f.intent, b = f.bf;
    // 状態タイマー
    for (const k of Object.keys(f.st)) { const s = f.st[k]; s.t -= dt; if (k === 'burn') { s.acc = (s.acc || 0) + dt; if (s.acc >= 0.5) { s.acc -= 0.5; this.dot(f, s.v * 0.5, s.src); if (!f.alive) return; this.burst(f.pos.clone().setY(f.pos.y + 1.1), 0xff7020, 3, 1.5, 2, 0.4); } } if (s.t <= 0) delete f.st[k]; }
    for (const k of Object.keys(b)) {
      const s = b[k]; s.t -= dt;
      if (s.t <= 0) {
        delete b[k];
        if (k === 'henshin') { f.st.stun = { t: 1.3, v: 0 }; this.say(f, 'ベルトがぁぁ…！'); this.ring(f.pos, 0x888888, 3, 0.4); }
        if (k === 'umbrella' && f.afterUmbrella) { f.afterUmbrella = false; f.st.down = { t: 1.4, v: 0 }; this.aoe(f, f.pos, 6.5, 0.6, { kb: 2 }); for (const e of this.foesNear(f, f.pos, 6.5)) this.status(e, 'down', 2.2, 0, f); this.ring(f.pos, 0x8a60c0, 6.5, 0.5); this.shake(0.3); this.say(f, 'ふぎゃっ！'); }
      }
    }
    f.cd.atk -= dt; f.cd.skill -= dt * (b.cdFast ? b.cdFast.v : 1); f.vuln -= dt; f.vioT -= dt; f.harassT -= dt; f.hurtT -= dt; f.comboT -= dt; f.noAct -= dt; f.poseT -= dt; f.counterT = (f.counterT || 0) - dt; f.wallT -= dt; f.shutterT -= dt;
    if (f.say) { f.say.t -= dt; if (f.say.t <= 0) f.say = null; }
    if (f.def.id === 'kohaku') f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.012 * dt);
    if (f.taped > 0) f.taped -= dt;
    const stunned = !!(f.st.stun || f.st.down);
    // 回復用: 攻撃/スキルの入力
    if (!stunned && f.noAct <= 0) {
      if (I.skill) this.useSkill(f);
      if (I.atk && !f.chan && !f.dash) this.startAttack(f);
    }
    if (f.cast >= 0) { f.cast += dt / 0.55; if (f.cast >= 1) f.cast = -1; }
    if (f.atk) { f.atk.t += dt / f.atk.dur; if (!f.atk.hit && f.atk.t >= 0.38) { f.atk.hit = true; this.doHit(f); f.vuln = 0.5; } if (f.atk.t >= 1) f.atk = null; }
    if (!f.atk && f.comboT <= 0) f.combo = 0;
    // チャネル
    if (f.chan) {
      const c = f.chan; if (stunned) f.chan = null; else {
        c.t += dt; if (c.aim && f.controlled) f.yaw = this.camYaw;
        while (c.t >= c.next && c.next <= c.dur) { c.fn(); c.next += c.every; if (!f.alive) return; }
        if (c.t >= c.dur) { f.chan = null; }
      }
    }
    // 移動
    let dx = I.dx, dz = I.dz; let sp = this.speedOf(f); const moving = (dx * dx + dz * dz) > 0.0001;
    if (stunned || f.noAct > 0 || (f.st.root) || f.st.fear && false) { dx = 0; dz = 0; }
    if (f.atk) sp *= 0.55; if (f.chan) { if (!f.chan.free) { dx = 0; dz = 0; } else sp *= f.chan.slow || 0.55; }
    if (f.bf.guard) sp *= 0.5;
    let want = V(dx * sp, 0, dz * sp);
    if (f.dash) {
      const d = f.dash; d.t += dt; want.copy(d.dir).multiplyScalar(d.speed); f.mv.copy(want);
      for (const e of this.foesNear(f, f.pos, d.w)) if (!d.hit.has(e)) { d.hit.add(e); d.onHit(e); }
      this.nuHit(f, d.w, 360, f.def.atk * 0.8);
      this.burst(f.pos.clone().setY(f.pos.y + 0.6), 0xffffff, 2, 2, 1, 0.3);
      if (d.t >= d.dur) { f.dash = null; d.onEnd && d.onEnd(); }
    } else f.mv.lerp(want, 1 - Math.exp(-dt * 14));
    f.pos.x += (f.mv.x + f.kv.x) * dt; f.pos.z += (f.mv.z + f.kv.z) * dt;
    const kvLen = f.kv.length(); f.kv.multiplyScalar(Math.exp(-dt * 4));
    const hit = this.world.collide(f.pos, 0.42, 1.7, f.onGround ? 0.55 : 0.2);
    if (hit) {
      if (f.dash && f.dash.crash) { f.dash = null; this.status(f, 'stun', 0.7, 0, null); this.ring(f.pos, 0xffffff, 3, 0.3); this.shake(0.3); }
      else if (f.dash) { f.dash.t = f.dash.dur; }
      if (kvLen > 7) { this.dot(f, f.maxHp * 0.03 + kvLen * 0.4, null); this.burst(f.pos.clone().setY(f.pos.y + 1), 0xffffff, 12, 4, 2, 0.4); f.kv.set(0, 0, 0); if (!f.alive) return; }
    }
    // 重力・ジャンプ
    if (I.jump && f.onGround && !stunned && f.noAct <= 0) { f.vy = 8.4; f.onGround = false; }
    const gy = this.world.ground(f.pos.x, f.pos.z, f.pos.y, f.onGround ? 0.55 : 0.1);
    if (f.onGround && f.pos.y - gy < 0.6 && f.vy <= 0) { f.pos.y = gy; f.vy = 0; if (gy > f.pos.y + 0.001) f.pos.y = gy; }
    else { f.vy -= 26 * dt; f.pos.y += f.vy * dt; if (f.pos.y <= gy) { f.pos.y = gy; f.vy = 0; f.onGround = true; } else f.onGround = false; }
    if (f.onGround && f.pos.y > gy + 0.001) f.pos.y = gy;
    // 向き
    if (!f.atk && !f.chan && !f.dash && f.cast < 0 && f.noAct <= 0) {
      if (moving && !stunned) { const t = Math.atan2(dx, dz); f.yaw += ang(t - f.yaw) * (1 - Math.exp(-dt * 12)); }
      else if (f.controlled && (I.atk)) f.yaw += ang(this.camYaw - f.yaw) * (1 - Math.exp(-dt * 14));
    }
    if (f.dash) f.yaw = Math.atan2(f.dash.dir.x, f.dash.dir.z);
    // ダウン状態の見た目
    f.downK += ((f.st.down ? 1 : 0) - f.downK) * (1 - Math.exp(-dt * 10));
    this.animFighter(f, dt, moving ? Math.min(1, f.mv.length() / 7) : Math.min(1, f.mv.length() / 7));
  }
  animFighter(f: any, dt: number, runK = 0) {
    const m = f.model, root = m.root; root.position.x = f.pos.x; root.position.z = f.pos.z; root.rotation.y = f.yaw;
    const dist = f.pos.distanceTo(this.camera.position);
    const far = dist > 115; root.visible = !far && (f.alive || f.deadT < 5) && !(f.bf.stealth); if (f.bf.stealth && f.controlled) root.visible = true;
    const lod = dist < 42; if (f.lod !== lod) { f.lod = lod; for (const o of f.outl) o.visible = lod; }
    // ゴミ箱ステルス
    if (f.bf.stealth) { if (!f.bin) { f.bin = this.binMesh.clone(); this.scene.add(f.bin); } f.bin.visible = true; f.bin.position.set(f.pos.x, f.pos.y, f.pos.z); f.bin.rotation.y = f.yaw; } else if (f.bin) f.bin.visible = false;
    if (far) { root.position.y = f.pos.y; return; }
    const dead = !f.alive;
    root.position.y = f.pos.y;
    const skip = dist > 70 && !dead && (Math.floor(this.time * 20 + f.def.cm) % 3 !== 0);
    if (!skip) {
      const poseA = f.poseT > 0 ? (f.id === 'redB' ? 'hero' : f.id === 'period' ? 'guard' : null) : (f.bf.reflect ? 'reflect' : f.bf.guard ? 'guard' : f.dash ? 'dash' : null);
      const cast = f.cast;
      m.animate(dt * (dist > 70 ? 3 : 1), { run: dead ? 0 : runK, atk: f.atk ? f.atk.t : -1, style: f.def.anim, combo: f.atk ? f.atk.combo : 0, cast: cast >= 0 ? cast : null, spin: f.chan && f.chan.spin ? f.chan.t * f.chan.spin : 0, pose: poseA, stun: !!f.st.stun && !f.st.down, hurt: Math.max(0, f.hurtT) * 3, down: dead ? 1 : f.downK });
    }
    m.setTint(0.55 + 0.45 * (1 - this.nightF * 0.8));
    if (dead && f.deadT > 3) root.position.y -= (f.deadT - 3) * 0.3;
    // バリア表示
    const sh = f.bf.shield || f.bf.guard || f.bf.reflect || f.bf.umbrella || f.bf.poseGuard;
    if (sh && f.alive) { if (!f.bubble) { f.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); f.bubble.position.y = 0.95; root.add(f.bubble); } f.bubble.visible = true; f.bubble.material.color.set(f.bf.reflect ? 0xfff0b0 : f.bf.guard ? 0xd8ff2a : f.bf.umbrella ? 0xb080ff : 0xffc27a); f.bubble.scale.setScalar(1 + Math.sin(this.time * 6) * 0.03); } else if (f.bubble) f.bubble.visible = false;
  }

  // ---------------- AI ----------------
  ai(f: any, dt: number) {
    const I = f.intent, A = f.ai, think = f.def.think; I.atk = false; I.skill = false; I.jump = false;
    const night = this.isNight() || this.graceT > 0; const act = this.active; const isPartner = f.team.human;
    A.t -= dt; A.strafeT -= dt; A.flee -= dt;
    if (A.t <= 0) {
      A.t = 0.28 + Math.random() * 0.2 + (100 - think) * 0.002;
      if (!night) this.aiRefreshTarget(f);
      else A.target = null;
    }
    const tgt = A.target && A.target.alive && !(A.target.bf.stealth) ? A.target : null; if (!tgt) A.target = null;
    let dir = V(), want = null as any;
    const toward = (p: any, tol = 0.5) => { const dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz); if (d < tol) return 0; dir.set(dx / d, 0, dz / d); return d; };
    if (f.st.confuse) { dir.set(Math.sin(this.time * 2.3 + f.def.cm), 0, Math.cos(this.time * 1.7)); }
    else if (f.st.blind && Math.random() < 0.5) { dir.set(Math.sin(this.time * 1.3 + f.def.cm), 0, Math.cos(this.time * 1.1)); }
    else if (!night && tgt) {
      const d = toward(tgt.pos, 0.1); const type = f.def.type; const ideal = type === 'melee' ? 1.8 : type === 'mid' ? 4.6 : 13;
      f.yaw += ang(Math.atan2(tgt.pos.x - f.pos.x, tgt.pos.z - f.pos.z) - f.yaw) * Math.min(1, dt * 10);
      if (A.flee > 0 || (f.hp < f.maxHp * 0.22 && think > 35 && Math.random() < 0.02)) { A.flee = Math.max(A.flee, 2.5); dir.multiplyScalar(-1); }
      else if (d > ideal + 0.6) { /* 近づく */ }
      else if (type === 'ranged' && d < ideal - 4) dir.multiplyScalar(-0.8);
      else { if (A.strafeT <= 0) { A.strafe = Math.random() < 0.5 ? 1 : -1; A.strafeT = 0.8 + Math.random() * 1.4; } dir.set(-dir.z * A.strafe * 0.7, 0, dir.x * A.strafe * 0.7); if (d < ideal - 0.5 && type === 'melee') dir.set(0, 0, 0); }
      const range = type === 'melee' ? 2.6 : type === 'mid' ? 6.0 : 28;
      const facing = Math.abs(ang(Math.atan2(tgt.pos.x - f.pos.x, tgt.pos.z - f.pos.z) - f.yaw)) < 0.45;
      if (d < range && facing && A.flee <= 0 && (Math.random() < 0.15 + think * 0.01 || f.def.think < 10)) I.atk = true;
      // スキル
      const [kind, r] = f.def.ai;
      if (f.cd.skill <= 0 && !f.st.silence) {
        let use = false; const nearFoes = this.foesNear(f, f.pos, 12).length;
        if (kind === 'melee' || kind === 'aoe' || kind === 'dash' && d > 5) use = d < r;
        else if (kind === 'ranged' || kind === 'lock' || kind === 'zone') use = d < r && d > 3;
        else if (kind === 'buff') use = d < r;
        else if (kind === 'guard') use = d < (r > 10 ? 18 : r + 1);
        else if (kind === 'stealth') use = d < r && f.hp < f.maxHp * 0.7;
        else if (kind === 'heal') use = d < 28 && (f.hp < f.maxHp * 0.62 || (f.partner && f.partner.alive && f.partner.hp < f.partner.maxHp * 0.6));
        if (kind === 'dash' && f.id === 'hina') use = !!(f.partner && f.partner.alive && f.partner.pos.distanceTo(f.pos) > 10) || nearFoes > 0 && d < 6;
        if (think > 60 && kind === 'aoe' && nearFoes === 0) use = false;
        if (use && Math.random() < (0.02 + think * 0.0009) * 60 * dt) I.skill = true;
        if (f.id === 'tama' && !this.fighters.some((e) => e.alive && e !== f && e.def.gender === 'f' && e.pos.distanceTo(f.pos) < 20)) I.skill = false;
        if (['yamamoto', 'sugano', 'yurine'].includes(f.id) && d > 5) I.skill = false;
      }
      if (f.chan && f.chan.aim) f.yaw = Math.atan2(tgt.pos.x - f.pos.x, tgt.pos.z - f.pos.z);
      // 仲間の目標が遠い場合のリーシュ
      if (isPartner && act && act.alive && f.pos.distanceTo(act.pos) > 26) { toward(act.pos, 5); }
    } else {
      // 非戦闘：昼=徘徊、夜=ぬ破壊/買い物
      if (isPartner && act && act.alive) {
        const dd = f.pos.distanceTo(act.pos);
        if (night) { const n = this.nearestNu(f.pos, 28, act.pos, 34); if (n) { A.nu = n; } else A.nu = null; }
        if (night && A.nu && A.nu.alive) this.aiNu(f, A, dir, I); else if (dd > 5.5) toward(act.pos, 4); else if (dd < 2.2) { dir.set(f.pos.x - act.pos.x, 0, f.pos.z - act.pos.z).normalize().multiplyScalar(0.3); }
        if (night && f.hp < f.maxHp * 0.6 && f.team.n >= 25) this.aiShop(f, dir);
      } else if (night) {
        if (f.hp < f.maxHp * 0.8 && f.team.n >= 25 && this.graceT <= 0) this.aiShop(f, dir);
        else { if (!A.nu || !A.nu.alive) A.nu = this.nearestNu(f.pos, 100); if (A.nu && A.nu.alive) this.aiNu(f, A, dir, I); else this.aiWander(f, A, dir, toward); }
      } else this.aiWander(f, A, dir, toward);
      if (f.cd.skill <= 0 && f.def.ai[0] === 'heal' && f.hp < f.maxHp * 0.6 && Math.random() < 0.02) I.skill = true;
      if (f.id === 'kohaku') { /* 自動回復 */ }
    }
    // 障害物回避（前方が塞がれていたら横へ）
    if (dir.lengthSq() > 0.01) {
      dir.normalize(); const ax = f.pos.x + dir.x * 1.3, az = f.pos.z + dir.z * 1.3;
      if (this.world.solidAt(ax, f.pos.y + 0.9, az) || this.world.solidAt(f.pos.x + dir.x * 0.8, f.pos.y + 0.9, f.pos.z + dir.z * 0.8)) {
        A.stuck += dt; const s = A.side; const rx = -dir.z * s, rz = dir.x * s; dir.set(dir.x * 0.1 + rx, 0, dir.z * 0.1 + rz);
        if (A.stuck > 0.8) { A.side = -A.side; A.stuck = 0; if (Math.random() < 0.3) I.jump = true; }
      } else A.stuck = Math.max(0, A.stuck - dt);
      if (f.pos.distanceToSquared(A.lastPos) < 0.01) { A.still = (A.still || 0) + dt; if (A.still > 1.2) { A.dest = null; A.nu = null; A.side = -A.side; A.still = 0; I.jump = true; } } else A.still = 0;
    }
    A.lastPos.copy(f.pos);
    const k = dir.lengthSq() > 0.01 ? Math.min(1, dir.length()) : 0; if (k > 0) dir.normalize();
    I.dx = dir.x * k; I.dz = dir.z * k;
  }
  aiRefreshTarget(f: any) {
    const A = f.ai; let best = null, bs = 1e9; const sightBase = 28 + f.def.land * 0.28 + f.def.think * 0.1; const aware = this.detectR(f) * Math.min(1.5, 0.55 + (this.day - 1) * 0.4);
    const comp = (e: any) => e.partner && e.partner.alive;
    for (const e of this.fighters) {
      if (!e.alive || e.team === f.team || e.bf.stealth) continue;
      const d = e.pos.distanceTo(f.pos); let sight = sightBase;
      if (e.id === 'kounosuke') sight *= 0.5; if (e.id === 'gomi' && comp(e) && e.partner.pos.distanceTo(e.pos) < 15) sight *= 0.15;
      if (f.team.human && this.active && f.team.human) sight = Math.max(sight, 30);
      const vis = d < sight && !this.world.blocked(f.pos.x, f.pos.y + 1.3, f.pos.z, e.pos.x, e.pos.y + 1.2, e.pos.z);
      const hunt = !f.team.human && d < aware && (f.def.think > 8 || Math.random() < 0.3) && d < aware * 0.85;
      if (!vis && !hunt) continue;
      let s = d; if (e.id === 'gomi' && comp(e)) s *= 5; if (A.target === e) s *= 0.8; if (e.hp < e.maxHp * 0.4) s *= 0.85;
      if (s < bs) { bs = s; best = e; }
    }
    if (f.team.human) { const act = this.active; if (best && act && act.alive && best.pos.distanceTo(act.pos) > 40) best = null; }
    A.target = best;
  }
  nearestNu(pos: any, r: number, c2: any = null, r2 = 0) {
    let b = null, bd = r * r;
    for (const n of this.nuObjs) { if (!n.alive) continue; const d = (n.x - pos.x) ** 2 + (n.z - pos.z) ** 2; if (d < bd) { if (c2 && (n.x - c2.x) ** 2 + (n.z - c2.z) ** 2 > r2 * r2) continue; bd = d; b = n; } }
    return b;
  }
  aiNu(f: any, A: any, dir: any, I: any) {
    const n = A.nu; const dx = n.x - f.pos.x, dz = n.z - f.pos.z, d = Math.hypot(dx, dz); const reach = f.def.type === 'melee' ? 2.0 : f.def.type === 'mid' ? 4 : 8;
    if (d > reach) { dir.set(dx / d, 0, dz / d); } else { f.yaw += ang(Math.atan2(dx, dz) - f.yaw) * 0.4; I.atk = true; }
  }
  aiShop(f: any, dir: any) {
    let b = null, bd = 1e9; for (const s of this.city.shops) { const d = Math.hypot(s.x - f.pos.x, s.z - f.pos.z); if (d < bd) { bd = d; b = s; } }
    if (!b) return; if (bd > 6) { dir.set(b.x - f.pos.x, 0, b.z - f.pos.z).normalize(); return; }
    const opts = ITEMS.filter((i) => i.kind === 'heal' && i.price <= f.team.n).sort((a, c) => c.v - a.v); const it = opts[0];
    if (it && f.hp < f.maxHp * 0.85) { f.team.n -= it.price; this.heal(f, it.v); f.ai.shopT = 1; }
  }
  aiWander(f: any, A: any, dir: any, toward: any) {
    if (!A.dest || toward(A.dest, 3) === 0 || Math.random() < 0.002) {
      const day = this.day; const e = this.nearestFoeAny(f);
      if (e && !f.team.human && Math.random() < [0.2, 0.5, 0.8][Math.min(day - 1, 2)]) A.dest = V(e.pos.x + (Math.random() - 0.5) * 20, 0, e.pos.z + (Math.random() - 0.5) * 20);
      else A.dest = V((Math.random() - 0.5) * 280, 0, (Math.random() - 0.5) * 280);
    }
    toward(A.dest, 3); dir.multiplyScalar(0.85);
  }
  nearestFoeAny(f: any) { let b = null, bd = 1e9; for (const e of this.fighters) { if (!e.alive || e.team === f.team) continue; const d = e.pos.distanceToSquared(f.pos); if (d < bd) { bd = d; b = e; } } return b; }

  swap() {
    const a = this.active, p = a.partner; if (!p || !p.alive) { this.msg('交代できる相棒がいない', 'warn', 1.5); return; }
    a.controlled = false; p.controlled = true; this.active = p; this.camYaw = p.yaw; this.msg(`${p.def.name} に交代！`, 'info', 1.5);
    this.burst(p.pos.clone().setY(p.pos.y + 1.2), 0xffffff, 16, 3, 2, 0.5); this.ring(p.pos, 0x80d0ff, 2, 0.4);
  }

  // ---------------- 弾・ゾーン・エフェクト更新 ----------------
  updateProj(dt: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]; let dead = false; p.life -= dt;
      for (let s = 0; s < 2 && !dead; s++) {
        if (p.o.home) { const t = this.nearestFoeTo(p.owner, p.pos, 25); if (t) { const d = V(t.pos.x, t.pos.y + 1.1, t.pos.z).sub(p.pos).normalize(); p.vel.lerp(d.multiplyScalar(p.vel.length()), p.o.home); } }
        p.pos.addScaledVector(p.vel, dt / 2);
        if (p.pos.y < 0.05 || this.world.solidAt(p.pos.x, p.pos.y, p.pos.z)) { dead = true; this.burst(p.pos, p.o.color, 5, 2, 1, 0.3); break; }
        for (const e of this.fighters) {
          if (!e.alive) continue;
          if (e.team === p.owner.team) { continue; }
          if (e.bf.reflect && p.owner.team !== e.team) { const fw = this.fwd(e); const rel = p.pos.clone().sub(e.pos).setY(0); if (rel.length() < 2.1 && rel.normalize().dot(fw) > 0.2) { p.owner = e; p.vel.multiplyScalar(-1); this.floatText(e.pos, 'REFLECT', '#fff0b0'); this.ring(p.pos, 0xfff0b0, 1.5, 0.3); continue; } }
          const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (dx * dx + dz * dz > (0.55 + p.r) ** 2) continue; if (p.pos.y < e.pos.y - 0.2 || p.pos.y > e.pos.y + 2.0) continue;
          if (e.bf.stealth && false) continue;
          this.hurt(p.owner, e, p.mul, { kind: 'ranged', ranged: true, basic: p.o.basic, ignoreDef: p.o.ignoreDef, kb: p.o.kb || 0, kbUp: p.o.kbUp || 0 });
          if (p.o.shape === 'mist') this.status(e, 'slow', 1.5, 0.2, p.owner);
          dead = true; this.burst(p.pos, p.o.color, 8, 3, 2, 0.4); break;
        }
        if (!dead) for (const n of this.nuObjs) { if (!n.alive) continue; if ((n.x - p.pos.x) ** 2 + (n.z - p.pos.z) ** 2 < (0.9 + p.r) ** 2 && p.pos.y < 3.5) { this.hurtNu(p.owner, n, p.owner.def.atk * 0.5 * p.mul * 1.4); dead = true; break; } }
      }
      if (p.life <= 0) dead = true;
      p.m.position.copy(p.pos); if (p.o.shape === 'toast') p.m.rotation.y += dt * 12; if (p.o.shape === 'ink' || p.o.skill) { p.trail -= dt; if (p.trail <= 0) { p.trail = 0.03; this.burst(p.pos, p.o.color, 1, 0.3, 0.2, 0.25); } }
      if (dead) { this.scene.remove(p.m); p.m.material.dispose(); this.projs.splice(i, 1); }
    }
  }
  nearestFoeTo(f: any, pos: any, r: number) { let b = null, bd = r * r; for (const e of this.fighters) { if (!e.alive || e.team === f.team) continue; const d = e.pos.distanceToSquared(pos); if (d < bd) { bd = d; b = e; } } return b; }
  updateZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t -= dt; z.tick -= dt; let rm = z.t <= 0;
      if (z.kind === 'mist' && z.tick <= 0) { z.tick = 0.5; for (const e of this.fighters) { if (!e.alive) continue; const d = Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z); if (d > z.r) continue; if (e.team === z.owner.team) this.heal(e, e.maxHp * 0.032); else this.status(e, 'slow', 1.2, 0.4, z.owner); } this.burst(V(z.pos.x + (Math.random() - 0.5) * z.r, z.pos.y + 0.3, z.pos.z + (Math.random() - 0.5) * z.r), 0xdff8ff, 5, 0.6, 1.2, 1.2); }
      if (z.kind === 'tape') { for (const e of this.fighters) { if (!e.alive || e.team === z.owner.team) continue; if (Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) < z.r && e.pos.y < 3) this.status(e, 'slow', 2.5, 0.7, z.owner); } }
      if (z.kind === 'banana') { for (const e of this.fighters) { if (!e.alive || e.team === z.owner.team || !e.onGround) continue; if (Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) < z.r) { if (this.status(e, 'down', 2.2, 0, z.owner)) { this.status(e, 'root', 1.2, 0, z.owner); this.say(e, 'ツルッ！'); this.floatText(e.pos, 'つるっ！', '#ffe040'); rm = true; break; } } } }
      if (rm) { this.scene.remove(z.g); this.zones.splice(i, 1); }
    }
  }
  updateFxLists(dt: number) {
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; const k = r.t / r.dur; if (k >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.rings.splice(i, 1); continue; } const e = 1 - (1 - k) * (1 - k); r.m.scale.setScalar(r.slash ? r.r * (0.7 + 0.3 * e) : r.r * (0.15 + 0.85 * e)); r.m.material.opacity = (r.slash ? 0.8 : 0.9) * (1 - k); }
    for (let i = this.beams.length - 1; i >= 0; i--) { const b = this.beams[i]; b.t += dt; const k = b.t / b.dur; if (k >= 1) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); this.beams.splice(i, 1); continue; } b.m.material.opacity = 0.9 * (1 - k); }
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += dt; if (t.t > 1.0) this.texts.splice(i, 1); }
    for (let i = this.log.length - 1; i >= 0; i--) { this.log[i].t -= dt; if (this.log[i].t <= 0) this.log.splice(i, 1); }
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    // パーティクル
    const P = this.P;
    for (let k = 0; k < P.n; k++) {
      P.life[k] -= dt;
      if (P.life[k] <= 0) { const l = P.n - 1; if (k !== l) { for (let j = 0; j < 3; j++) { P.pos[k * 3 + j] = P.pos[l * 3 + j]; P.vel[k * 3 + j] = P.vel[l * 3 + j]; P.base[k * 3 + j] = P.base[l * 3 + j]; P.col[k * 3 + j] = P.col[l * 3 + j]; } P.life[k] = P.life[l]; P.max[k] = P.max[l]; } P.n--; k--; continue; }
      P.vel[k * 3 + 1] -= 9 * dt; P.vel[k * 3] *= 0.98; P.vel[k * 3 + 2] *= 0.98;
      P.pos[k * 3] += P.vel[k * 3] * dt; P.pos[k * 3 + 1] += P.vel[k * 3 + 1] * dt; P.pos[k * 3 + 2] += P.vel[k * 3 + 2] * dt;
      if (P.pos[k * 3 + 1] < 0.05) { P.pos[k * 3 + 1] = 0.05; P.vel[k * 3 + 1] *= -0.3; }
      const f = P.life[k] / P.max[k]; P.col[k * 3] = P.base[k * 3] * f; P.col[k * 3 + 1] = P.base[k * 3 + 1] * f; P.col[k * 3 + 2] = P.base[k * 3 + 2] * f;
    }
    // 湯けむり
    this.steamT -= dt; if (this.steamT <= 0) { this.steamT = 0.14; for (const s of this.city.steams) { if (Math.hypot(s[0] - this.camera.position.x, s[2] - this.camera.position.z) < 90) { const P2 = this.P; if (P2.n < P2.cap - 4) { const k = P2.n++; P2.pos[k * 3] = s[0] + (Math.random() - 0.5); P2.pos[k * 3 + 1] = s[1]; P2.pos[k * 3 + 2] = s[2] + (Math.random() - 0.5); P2.vel[k * 3] = (Math.random() - 0.3) * 0.6; P2.vel[k * 3 + 1] = 2.8 + Math.random(); P2.vel[k * 3 + 2] = (Math.random() - 0.5) * 0.6; P2.base[k * 3] = P2.base[k * 3 + 1] = P2.base[k * 3 + 2] = 0.38; P2.life[k] = P2.max[k] = 2.6; } } } }
    this.particles.geometry.setDrawRange(0, P.n); this.particles.geometry.attributes.position.needsUpdate = true; this.particles.geometry.attributes.color.needsUpdate = true;
  }
  updateNu(dt: number) {
    for (const n of this.nuObjs) {
      if (!n.alive) { n.respawn -= dt; if (n.respawn <= 0 && !this.fighters.some((f) => f.alive && Math.hypot(f.pos.x - n.x, f.pos.z - n.z) < 4)) { n.alive = true; n.hp = n.maxHp; n.grp.visible = true; this.world.boxes.forEach((b: any) => { if (b.tag === 'nu' && b._h !== undefined && b.x0 === n.x - 0.55 && b.z0 === n.z - 0.55) b.y1 = b._h; }); } continue; }
      const cam = this.camera.position; const d = Math.hypot(n.x - cam.x, n.z - cam.z); n.grp.visible = d < 125;
      if (n.grp.visible) { n.gl.rotation.y += dt * 0.8; n.gl.position.y = 0.55 + n.size * 0.55 + Math.sin(this.time * 2 + n.x) * 0.06; n.hit -= dt; const s = n.size * (1 + Math.max(0, n.hit) * 0.5); n.gl.scale.setScalar(s); n.gl.material.emissiveIntensity = 0.25 + this.nightF * 0.55 + Math.max(0, n.hit) * 2; }
    }
  }

  // ---------------- ショップ・アイテム ----------------
  nearShop() { const a = this.active; for (const s of this.city.shops) if (Math.hypot(s.x - a.pos.x, s.z - a.pos.z) < 11) return true; return false; }
  canShop() { return this.isNight() || this.nearShop(); }
  buy(id: string) { const it = ITEM_MAP[id]; if (!it) return false; if (this.human.n < it.price) { this.msg('Nポイントが足りない！', 'warn', 1.5); return false; } this.human.n -= it.price; this.inv[id] = (this.inv[id] || 0) + 1; this.sfx('coin'); return true; }
  useItem(id: string) {
    const it = ITEM_MAP[id]; if (!it || !(this.inv[id] > 0)) { this.msg('そのアイテムは持っていない', 'warn', 1.2); return false; }
    const t = this.itemTarget === 'partner' && this.active.partner && this.active.partner.alive ? this.active.partner : this.active;
    if (it.kind === 'heal') { if (t.hp >= t.maxHp - 0.5 && !it.cleanse) { this.msg('体力は満タンだ', 'warn', 1.2); return false; } this.heal(t, it.v); if (it.cleanse) this.cleanse(t); }
    else { const key = it.buff === 'atk' ? 'itemAtk' : it.buff === 'spd' ? 'itemSpd' : 'itemDef'; this.buff(t, key, it.dur, it.mul); this.floatText(t.pos, it.name, '#ffe070'); }
    this.inv[id]--; this.burst(t.pos.clone().setY(t.pos.y + 1.2), 0xffe070, 14, 3, 3, 0.7); this.sfx('coin'); return true;
  }

  // ---------------- 描画 ----------------
  render(dt: number) {
    const a = this.active; if (!a) return;
    // カメラ
    const head = V(a.pos.x, a.pos.y + 1.45, a.pos.z); const dv = V(Math.sin(this.camYaw) * Math.cos(this.camPitch), -Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
    const right = V(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    let dist = this.camDist; const shoulder = 0.55;
    const base = head.clone().addScaledVector(right, shoulder);
    for (let t = 0.6; t <= dist; t += 0.35) { const p = base.clone().addScaledVector(dv, -t); if (this.world.solidAt(p.x, p.y, p.z) || p.y < 0.25) { dist = Math.max(0.8, t - 0.4); break; } }
    const want = base.clone().addScaledVector(dv, -dist); if (want.y < 0.3) want.y = 0.3;
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 20)); if (this.camera.position.distanceTo(want) > 6) this.camera.position.copy(want);
    let sx = 0, sy = 0; if (this.shakeT > 0) { this.shakeT -= dt; sx = (Math.random() - 0.5) * this.shakeT * 0.6; sy = (Math.random() - 0.5) * this.shakeT * 0.6; }
    this.camera.position.x += sx; this.camera.position.y += sy;
    this.camera.lookAt(head.clone().addScaledVector(dv, 8).addScaledVector(right, shoulder * 0.7));
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(dt); this.drawMini();
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.1; this.o.onHud && this.o.onHud(this.hudSnap()); }
  }
  proj(p: any) { const v = p.clone().project(this.camera); const w = this.o.overlay.width, h = this.o.overlay.height; return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, z: v.z }; }
  drawOverlay(dt: number) {
    const cv = this.o.overlay; if (!cv) return; const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
    const a = this.active; x.textAlign = 'center'; x.textBaseline = 'middle';
    const R = this.detectR(a);
    for (const f of this.fighters) {
      if (!f.alive || f === a || f.bf.stealth && f.team !== a.team) continue;
      const d = f.pos.distanceTo(a.pos); const ally = f.team === a.team;
      const p = this.proj(V(f.pos.x, f.pos.y + 2.05 * (f.def.cm / 170), f.pos.z)); if (p.z > 1 || p.z < -1) continue; if (p.x < -50 || p.x > cv.width + 50 || p.y < -50 || p.y > cv.height + 50) continue;
      const los = !this.world.blocked(this.camera.position.x, this.camera.position.y, this.camera.position.z, f.pos.x, f.pos.y + 1.4, f.pos.z);
      const show = ally ? d < 60 : (los ? d < 55 : d < R * 0.4);
      if (!show) continue;
      const alpha = los ? 1 : 0.55; x.globalAlpha = alpha;
      const w = ally ? 74 : 64; const hp = f.hp / f.maxHp;
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(p.x - w / 2, p.y - 6, w, 7); x.fillStyle = ally ? '#5be08a' : hp > 0.5 ? '#ff6a5a' : hp > 0.25 ? '#ff9a3a' : '#ffd23d'; x.fillRect(p.x - w / 2 + 1, p.y - 5, (w - 2) * hp, 5);
      x.font = `700 12px ${FONT}`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.8)'; x.fillStyle = ally ? '#aaffcc' : '#ffffff'; x.strokeText(f.def.name, p.x, p.y - 16); x.fillText(f.def.name, p.x, p.y - 16);
      let ic = ''; for (const k of Object.keys(f.st)) if (ST_ICON[k]) ic += ST_ICON[k]; if (ic) { x.font = `12px ${FONT}`; x.fillText(ic, p.x, p.y - 30); }
      if (!los) { x.fillStyle = '#ffd23d'; x.font = `700 14px ${FONT}`; x.fillText('▼', p.x, p.y + 12); }
      if (f.say) { x.font = `700 13px ${FONT}`; const tw = x.measureText(f.say.text).width + 14; const by = p.y - 48; x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.roundRect(p.x - tw / 2, by - 12, tw, 24, 8); x.fill(); x.fillStyle = '#222'; x.fillText(f.say.text, p.x, by); }
      x.globalAlpha = 1;
    }
    // 自分のセリフ
    if (a.say) { const p = this.proj(V(a.pos.x, a.pos.y + 2.2, a.pos.z)); x.font = `700 15px ${FONT}`; const tw = x.measureText(a.say.text).width + 18; x.fillStyle = 'rgba(255,255,255,0.93)'; x.beginPath(); x.roundRect(p.x - tw / 2, p.y - 36, tw, 28, 10); x.fill(); x.fillStyle = '#222'; x.fillText(a.say.text, p.x, p.y - 22); }
    // ダメージ数字
    for (const t of this.texts) { const p = this.proj(V(t.pos.x, t.pos.y + t.t * 1.4, t.pos.z)); if (p.z > 1) continue; const k = t.t / 1.0; x.globalAlpha = 1 - k * k; x.font = `900 ${t.big ? 26 : 18}px ${FONT}`; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.fillStyle = t.color; x.strokeText(t.text, p.x + t.dx * k, p.y); x.fillText(t.text, p.x + t.dx * k, p.y); x.globalAlpha = 1; }
    // ぬ矢印（近い物）
    if (this.nightF > 0.5 || true) { for (const n of this.nuObjs) { if (!n.alive) continue; const d = Math.hypot(n.x - a.pos.x, n.z - a.pos.z); if (d > 38) continue; const p = this.proj(V(n.x, 2 + n.size * 1.4, n.z)); if (p.z > 1) continue; x.globalAlpha = clamp(1 - d / 40, 0.25, 0.9); x.fillStyle = n.t.c === 3 ? '#ffd23d' : '#d8a0ff'; x.font = `900 15px ${FONT}`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.strokeText(`ぬ ${n.n}N`, p.x, p.y); x.fillText(`ぬ ${n.n}N`, p.x, p.y); x.globalAlpha = 1; } }
    // ショップ矢印
    for (const s of this.city.shops) { const d = Math.hypot(s.x - a.pos.x, s.z - a.pos.z); if (d > 70) continue; const p = this.proj(V(s.x, 8.6, s.z)); if (p.z > 1) continue; x.font = `900 14px ${FONT}`; x.fillStyle = '#7dffb0'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.strokeText(`▼Nショップ ${Math.round(d)}m`, p.x, p.y); x.fillText(`▼Nショップ ${Math.round(d)}m`, p.x, p.y); }
    // 目くらまし・天罰フラッシュ
    if (this.flashT > 0) { this.flashT -= dt; x.fillStyle = `rgba(255,255,255,${clamp(this.flashT * 0.9, 0, 0.95)})`; x.fillRect(0, 0, cv.width, cv.height); }
    if (this.vioFlash > 0) { this.vioFlash -= dt; x.fillStyle = `rgba(255,255,200,${this.vioFlash})`; x.fillRect(0, 0, cv.width, cv.height); }
    // 夜の暗がり
    if (this.nightF > 0.01) { const g = x.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.35, cv.width / 2, cv.height / 2, cv.height * 0.9); g.addColorStop(0, 'rgba(10,14,40,0)'); g.addColorStop(1, `rgba(10,14,50,${0.35 * this.nightF})`); x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height); }
    // 低HP警告
    if (a.hp < a.maxHp * 0.25) { const g = x.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.4, cv.width / 2, cv.height / 2, cv.height * 0.85); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${0.25 + 0.1 * Math.sin(this.time * 6)})`); x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height); }
  }
  drawMini() {
    const cv = this.o.mini; if (!cv || !this.miniBg) return; const S = cv.width; const x = cv.getContext('2d'); const a = this.active; const R = this.detectR(a);
    x.clearRect(0, 0, S, S); x.save(); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 2, 0, PI * 2); x.clip();
    x.fillStyle = '#10141f'; x.fillRect(0, 0, S, S);
    const k = (S / 2) / R, PX = this.miniK, s = k / PX, Y = this.camYaw; const u0 = (a.pos.x + 160) * PX, v0 = (a.pos.z + 160) * PX;
    const ma = -s * Math.cos(Y), mb = -s * Math.sin(Y), mc = s * Math.sin(Y), md = -s * Math.cos(Y);
    x.setTransform(ma, mb, mc, md, S / 2 - (ma * u0 + mc * v0), S / 2 - (mb * u0 + md * v0)); x.globalAlpha = 0.95; x.drawImage(this.miniBg, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
    const to = (wx: number, wz: number) => { const dx = wx - a.pos.x, dz = wz - a.pos.z; const fwd = dx * Math.sin(Y) + dz * Math.cos(Y), rt = -dx * Math.cos(Y) + dz * Math.sin(Y); return [S / 2 + rt * k, S / 2 - fwd * k]; };
    for (const sh of this.city.shops) { const [px, py] = to(sh.x, sh.z); if (Math.hypot(px - S / 2, py - S / 2) > S / 2) continue; x.fillStyle = '#1aa05a'; x.fillRect(px - 5, py - 5, 10, 10); x.fillStyle = '#fff'; x.font = 'bold 9px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', px, py + 0.5); }
    x.fillStyle = '#c070ff'; for (const n of this.nuObjs) { if (!n.alive) continue; const [px, py] = to(n.x, n.z); if (Math.hypot(px - S / 2, py - S / 2) > S / 2) continue; x.beginPath(); x.arc(px, py, n.t.c === 3 ? 3.2 : 2, 0, PI * 2); x.fillStyle = n.t.c === 3 ? '#ffd23d' : '#b070ff'; x.fill(); }
    for (const f of this.fighters) {
      if (!f.alive || f === a) continue; const ally = f.team === a.team; const d = f.pos.distanceTo(a.pos); if (!ally && (d > R || f.bf.stealth)) continue;
      const [px, py] = to(f.pos.x, f.pos.z); const hp = f.hp / f.maxHp;
      x.fillStyle = ally ? '#4dff88' : hp > 0.5 ? '#ff4a4a' : hp > 0.25 ? '#ff9a30' : (Math.floor(this.time * 4) % 2 ? '#ffe040' : '#ff4a4a');
      x.beginPath(); x.arc(px, py, ally ? 4.5 : 3.5 + hp * 1.5, 0, PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.7)'; x.lineWidth = 1; x.stroke();
    }
    x.restore();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(S / 2, S / 2 - 8); x.lineTo(S / 2 + 6, S / 2 + 6); x.lineTo(S / 2, S / 2 + 2); x.lineTo(S / 2 - 6, S / 2 + 6); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 2; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 2, 0, PI * 2); x.stroke();
  }
  hudSnap() {
    const a = this.active, p = a.partner, ph = this.phaseInfo();
    const near = this.nearShop();
    return {
      phase: ph.label, phaseSub: ph.sub, left: ph.left, night: ph.night, day: this.day, nightF: this.nightF, teamsLeft: this.teamsLeft(), n: this.human.n,
      me: { name: a.def.name, hp: a.hp, max: a.maxHp, skill: a.def.skillName, cd: Math.max(0, a.cd.skill), cdMax: this.skillCd(a), trait: a.def.traitName, type: a.def.type, st: Object.keys(a.st).map((k) => ST_ICON[k]).filter(Boolean).concat(Object.keys(a.bf).map((k) => BF_ICON[k]).filter(Boolean)), land: Math.round(this.detectR(a)), kills: a.kills, id: a.id },
      pt: p ? { name: p.def.name, hp: p.hp, max: p.maxHp, alive: p.alive } : null,
      inv: { ...this.inv }, itemTarget: this.itemTarget, banner: this.banner, log: this.log.map((l: any) => ({ text: l.text, kind: l.kind })), canShop: this.canShop(), nearShop: near,
      grace: this.graceT > 0, stats: this.stats, vio: a.vioN, ended: this.ended, silenced: !!a.st.silence,
    };
  }
  dispose() {
    cancelAnimationFrame(this.raf); this.unbind && this.unbind(); if (document.pointerLockElement) document.exitPointerLock();
    this.renderer.dispose(); const c = this.renderer.domElement; c.parentNode && c.parentNode.removeChild(c); if (this.audio) { try { this.audio.close(); } catch (_) { /* */ } }
  }
}
