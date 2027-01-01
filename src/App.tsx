import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Game, HudState, type GameMode } from './game/engine';
import { KAIJU_SPECIES } from './game/kaiju';
import { CHARS, ITEMS, WEAPONS, HEALS, COOKIE_BOX, type ItemDef, MATCH, MIN_PLAYERS, MAX_PLAYERS, DEFAULT_PLAYERS, BR_PLAYERS, KAIJU_PLAYERS, RANGED_ITEM_COUNT } from './game/data';
import MobileControls from './MobileControls';
import ItemDex from './ItemDex';
import { getCollection } from './game/collection';
import { CITY } from './game/city';

const EMOJI: Record<string, string> = {
  pan: '🍳', pot: '🍲', kettle: '🫖', teapot: '🫖', mug: '☕', plate: '🍽️', bowl: '🥣', ladle: '🥄', rollpin: '🪵', cutboard: '🟫', lid: '🥘', spatula: '🥄', thermos: '🧴', petbottle: '🧃', winebottle: '🍾', carton: '🥛', can: '🥫', ricecooker: '🍚',
  broom: '🧹', mop: '🧽', plunger: '🪠', bucket: '🪣', dustpan: '🗑️', duster: '🪶', spray: '🧴', detergent: '🧴', spraycan: '💨', sponge: '🧽', glove: '🧤', tissuebox: '🧻', toiletroll: '🧻', towel: '🧺', hanger: '🪝',
  shovel: '⛏️', rake: '🌾', hose: '🚿', wateringcan: '🚿', pump: '🛞', paintcan: '🎨', extinguisher: '🧯', flashlight: '🔦', battery: '🔋', stool: '🪑', umbrella: '☂️', clock: '⏰', vase: '🏺', pillow: '🛏️', cushion: '🟪', plush: '🧸',
  slipper: '🩴', boot: '🥾', fan: '🌀', dryer: '💇', iron: '👔', remote: '📺', book: '📕', magazine: '📰', lamp: '💡', trashcan: '🗑️', pole: '📏', beater: '🪭', racket: '🏸', ring: '🛟', beachball: '🏐', dumbbell: '🏋️', kettlebell: '🏋️',
  rubberband: '🔫', slingshot: '🪀', blaster: '🔫', beans: '🫘', frisbee: '🥏', boomerang: '🪃', paperball: '🧻', balloon: '🎈',
  yogamat: '🧘', watergun: '🔫', ricebag: '🌾', jug: '🛢️', ketchup: '🍅', cushionbat: '📜',
  knife: '🔪', cutter: '🗡️', scissors: '✂️', hammer: '🔨', sledge: '🔨', saw: '🪚', bat: '⚾', machete: '🔪', axe: '🪓', crowbar: '🔧', wrench: '🔧', screwdriver: '🪛', pick: '⛏️',
  whisk: '🥄', tongs: '🥢', grater: '🧀', colander: '🥣', toaster: '🍞', blender: '🥤', ekettle: '🫖', dripper: '☕', container: '🍱', soy: '🍶', peeler: '🥕', shaker: '🧂',
  toothbrush: '🪥', toothpaste: '🦷', shampoo: '🧴', hairbrush: '💇', handmirror: '🪞', washbowl: '🛁', rubberduck: '🦆', laundrybasket: '🧺', pinchhanger: '👕', lintroller: '🧻', vacuum: '🧹', swatter: '🪰',
  scratcher: '🤚', shoehorn: '👞', uchiwa: '🪭', stapler: '📎', tape: '📼', calculator: '🧮', smartphone: '📱', controller: '🎮', headphones: '🎧', lantern: '🏮', cooler: '🧊', piggybank: '🐷', daruma: '🔴', maneki: '🐱', kendama: '🎯', cone: '🚧',
  biwacookie: '🍪', biwabox: '🎁',
  bandaid: '🩹', onigiri: '🍙', tea: '🍵', drink: '🧪', bento: '🍱', firstaid: '🧰', iv: '💧', protein: '🥤',
};
const ATTR_CLS: Record<string, string> = { 硬: 'bg-slate-500 text-white', 柔: 'bg-pink-500 text-white', 液: 'bg-cyan-500 text-white' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Minimap({ h }: { h: HudState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const S = 120,
      range = 70;
    const cy = Math.cos(h.yaw),
      sy = Math.sin(h.yaw);
    const img = g.createImageData(S, S);
    const home = h.phase === 'prep';
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const sx = ((i - S / 2) / (S / 2)) * range,
          sz = ((j - S / 2) / (S / 2)) * range;
        // 画面→ワールド: forward=(sy,cy) right=(-cy,sy), 画面上=前方
        const dx = sx * -cy + -sz * sy,
          dz = sx * sy + -sz * cy;
        const x = h.px + dx,
          z = h.pz + dz;
        let r = 70,
          gg = 72,
          b = 66;
        if (home) {
          if (x < -45 || x > 45 || z < -30 || z > 30) (r = 20), (gg = 20), (b = 24);
          else (r = 150), (gg = 150), (b = 145);
        } else {
          const road = CITY.RCS.some((rc) => Math.abs(x - rc) < CITY.RW || Math.abs(z - rc) < CITY.RW);
          if (Math.abs(z - CITY.RIVER_Z) < 20) (r = 50), (gg = 120), (b = 150);
          else if (Math.hypot(x - CITY.HILL.x, z - CITY.HILL.z) < CITY.HILL.r1) (r = 70), (gg = 130), (b = 70);
          else if (road) (r = 105), (gg = 106), (b = 110);
          if (Math.abs(x) > CITY.EXT || Math.abs(z) > CITY.EXT) (r = 10), (gg = 10), (b = 12);
        }
        const k = (j * S + i) * 4;
        img.data[k] = r;
        img.data[k + 1] = gg;
        img.data[k + 2] = b;
        img.data[k + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const plot = (d: { x: number; z: number }, col: string, r: number) => {
      const fx = Math.sin(h.yaw),
        fz = Math.cos(h.yaw);
      const sx = d.x * -cy + d.z * sy,
        sz = -(d.x * fx + d.z * fz);
      void fz;
      const px = S / 2 + (sx / range) * (S / 2),
        pz = S / 2 + (sz / range) * (S / 2);
      if (px < 0 || pz < 0 || px > S || pz > S) return;
      g.fillStyle = col;
      g.beginPath();
      g.arc(px, pz, r, 0, 7);
      g.fill();
    };
    for (const d of h.dots) plot(d, d.e ? (h.mode === 'kaiju' ? '#60b0ff' : '#ff4040') : '#ffd23a', d.e ? 3 : 1.6);
    if (h.boss && h.boss.hp > 0) {
      // 怪獣（範囲外なら縁に表示）
      const L = Math.hypot(h.boss.x, h.boss.z);
      const kk = L > range * 0.92 ? (range * 0.92) / L : 1;
      plot({ x: h.boss.x * kk, z: h.boss.z * kk }, '#ff2a2a', 7);
      plot({ x: h.boss.x * kk, z: h.boss.z * kk }, '#3a0a0a', 3.5);
    }
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(S / 2, S / 2 - 6);
    g.lineTo(S / 2 - 4, S / 2 + 4);
    g.lineTo(S / 2 + 4, S / 2 + 4);
    g.fill();
  });
  return <canvas ref={ref} width={120} height={120} className="h-16 w-16 rounded-full border-2 border-white/70 shadow-lg sm:h-[120px] sm:w-[120px]" />;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [screen, setScreen] = useState<'menu' | 'play'>('menu');
  const [sel, setSel] = useState('takeshi');
  const [hud, setHud] = useState<HudState | null>(null);
  const [shop, setShop] = useState(false);
  const [store, setStore] = useState(false);
  const [msg, setMsg] = useState('');
  const [showDex, setShowDex] = useState(false);
  /** 図鑑で最後に見ていたアイテム（試遊から戻ったときに開き直す） */
  const [dexSel, setDexSel] = useState<ItemDef | null>(null);
  const [skipPrep, setSkipPrep] = useState(() => localStorage.getItem('tissue.skipPrep') === '1');
  const [players, setPlayers] = useState(() => {
    const v = Number(localStorage.getItem('tissue.players'));
    return v >= MIN_PLAYERS && v <= MAX_PLAYERS ? v : DEFAULT_PLAYERS;
  });
  const [mode, setMode] = useState<GameMode>(() => {
    const m = localStorage.getItem('tissue.mode');
    return m === 'br100' || m === 'kaiju' ? m : 'normal';
  });
  const [kaijuKey, setKaijuKey] = useState(() => {
    const k = localStorage.getItem('tissue.kaiju') || 'random';
    return k === 'random' || KAIJU_SPECIES.some((s) => s.key === k) ? k : 'random';
  });
  const changeKaiju = (k: string) => {
    setKaijuKey(k);
    try {
      localStorage.setItem('tissue.kaiju', k);
    } catch {
      /* ignore */
    }
  };
  const [kbMode, setKbMode] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
  const shopRef = useRef(false);
  const storeRef = useRef(false);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  shopRef.current = shop;
  storeRef.current = store;

  const start = useCallback((trialDef: ItemDef | null = null) => {
    setHud(null);
    setScreen('play');
    setTimeout(async () => {
      const cv = canvasRef.current!;
      const g = new Game(cv, sel, (h) => setHud(h), players, trialDef ? 'trial' : mode, kaijuKey, trialDef);
      g.autoSkipPrep = skipPrep;
      gameRef.current = g;
      (window as unknown as { __game?: Game }).__game = g;
      (g as unknown as { __defs: unknown }).__defs = { ITEMS, WEAPONS, HEALS };
      await g.init();
    }, 50);
  }, [sel, players, skipPrep, mode, kaijuKey]);
  /** 図鑑の試遊モードを終えて図鑑に戻る */
  const exitTrial = useCallback(() => {
    gameRef.current?.dispose();
    gameRef.current = null;
    document.exitPointerLock?.();
    setShop(false);
    setStore(false);
    setHud(null);
    setScreen('menu');
    setShowDex(true);
  }, []);
  const openTrial = (d: ItemDef) => {
    setDexSel(d);
    setShowDex(false);
    start(d);
  };
  const changeMode = (m: GameMode) => {
    setMode(m);
    try {
      localStorage.setItem('tissue.mode', m);
    } catch {
      /* ignore */
    }
  };

  const changePlayers = (n: number) => {
    const v = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Math.round(n)));
    setPlayers(v);
    try {
      localStorage.setItem('tissue.players', String(v));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (screen !== 'play') return;
    const g = () => gameRef.current;
    const kd = (e: KeyboardEvent) => {
      const game = g();
      if (!game || !game.player) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      setKbMode(true);
      if (e.code === 'KeyP' && game.phase === 'prep') {
        game.skipPrep();
        return;
      }
      if (e.code === 'KeyB' && game.player.alive) {
        setShop((s) => {
          if (!s) document.exitPointerLock?.();
          else canvasRef.current?.requestPointerLock?.();
          return !s;
        });
        return;
      }
      if (e.code === 'Tab') {
        setStore((s) => {
          if (!s) document.exitPointerLock?.();
          else canvasRef.current?.requestPointerLock?.();
          return !s;
        });
        return;
      }
      game.onKey(e, true);
    };
    const ku = (e: KeyboardEvent) => g()?.onKey(e, false);
    const mm = (e: MouseEvent) => {
      const game = g();
      if (game && document.pointerLockElement === canvasRef.current) {
        game.mouseDX += e.movementX;
        game.mouseDY += e.movementY;
      }
    };
    const md = (e: MouseEvent) => {
      if (document.pointerLockElement === canvasRef.current) g()?.onMouse(e, true);
    };
    const mu = (e: MouseEvent) => g()?.onMouse(e, false);
    const cm = (e: Event) => e.preventDefault();
    const pl = () => {
      const game = g();
      if (game) game.locked = document.pointerLockElement === canvasRef.current;
    };
    const rs = () => g()?.resize();
    const blur = () => {
      const game = g();
      if (game) {
        game.keys.clear();
        game.mouseAttack = false;
      }
    };
    window.addEventListener('blur', blur);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('mousemove', mm);
    window.addEventListener('mousedown', md);
    window.addEventListener('mouseup', mu);
    window.addEventListener('contextmenu', cm);
    window.addEventListener('resize', rs);
    document.addEventListener('pointerlockchange', pl);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mousedown', md);
      window.removeEventListener('mouseup', mu);
      window.removeEventListener('contextmenu', cm);
      window.removeEventListener('resize', rs);
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointerlockchange', pl);
    };
  }, [screen]);

  useEffect(() => {
    const update = () => setMobile(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!shop && !store) return;
    lookPointer.current = null;
    gameRef.current?.resetTouch();
  }, [shop, store]);

  useEffect(() => () => gameRef.current?.dispose(), []);

  const game = gameRef.current;
  const lock = () => {
    if (mobile || shopRef.current || storeRef.current) return;
    canvasRef.current?.requestPointerLock?.();
  };

  const lookStart = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!mobile || shopRef.current || storeRef.current || !gameRef.current) return;
    e.preventDefault();
    lookPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const lookMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = lookPointer.current;
    const game = gameRef.current;
    if (!game || !current || current.id !== e.pointerId) return;
    const dx = e.clientX - current.x;
    const dy = e.clientY - current.y;
    game.mouseDX += dx * 1.2;
    game.mouseDY += dy * 1.2;
    lookPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const lookEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (lookPointer.current?.id === e.pointerId) lookPointer.current = null;
  };

  if (screen === 'menu') {
    const ch = CHARS.find((c) => c.id === sel)!;
    return (
      <div className="min-h-dvh w-full overflow-auto bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-6">
          <div className="text-center">
            <div className="text-xs tracking-[0.5em] text-amber-300">3D 日用品バトルロイヤル</div>
            <h1 className="mt-1 text-5xl font-black tracking-widest sm:text-6xl" style={{ textShadow: '0 0 30px #f59e0b, 0 4px 0 #7c2d12' }}>
              ティッシュ
            </h1>
            <p className="mt-2 text-xs text-slate-300 sm:text-sm">ホームセンターで{MATCH.prep / 60}分間日用品を集め → 新東京で{MATCH.main / 60}分間Tコインを奪い合え！ 凶器を握ったら即アウト。</p>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3 md:grid-cols-7">
            {CHARS.map((c) => (
              <button key={c.id} onClick={() => setSel(c.id)} className={`rounded-xl border-2 p-2 text-left transition sm:p-3 ${sel === c.id ? 'border-amber-400 bg-amber-400/15 shadow-lg shadow-amber-500/30 sm:scale-105' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                <div className="mb-2 flex h-16 items-end justify-center rounded-lg sm:h-20" style={{ background: `linear-gradient(135deg, ${hex(c.shirt)}, ${hex(c.pants)})` }}>
                  <div className="mb-1 flex flex-col items-center">
                    {c.id === 'neko' ? (
                      <div className="relative h-7 w-8 rounded-full" style={{ background: hex(c.skin) }}>
                        <div className="absolute -top-1.5 left-0 h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent" style={{ borderBottomColor: hex(c.skin) }} />
                        <div className="absolute -top-1.5 right-0 h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent" style={{ borderBottomColor: hex(c.skin) }} />
                        <div className="absolute bottom-1 left-1/2 h-2.5 w-4 -translate-x-1/2 rounded-full" style={{ background: hex(c.accent) }} />
                      </div>
                    ) : (
                      <div className="h-7 w-7 rounded-full" style={{ background: hex(c.skin), boxShadow: `0 -6px 0 3px ${hex(c.hair)}` }} />
                    )}
                    <div className="mt-1 h-8 w-9 rounded-t-xl" style={{ background: hex(c.shirt), border: `2px solid ${hex(c.accent)}` }} />
                  </div>
                </div>
                <div className="text-sm font-bold leading-tight">{c.id === 'god' ? c.short : c.name}</div>
                <div className="text-[11px] text-slate-300">身長 {Math.round(c.height * 100)}cm ／ 枠 {c.slots}</div>
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-white/5 p-4">
              <div className="text-lg font-bold text-amber-300">{ch.name}</div>
              <div className="mt-2 text-sm">
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-xs">常時</span> <b>{ch.passive.name}</b>
                <div className="ml-1 text-slate-300">{ch.passive.desc}</div>
              </div>
              <div className="mt-2 text-sm">
                <span className="rounded bg-fuchsia-600 px-1.5 py-0.5 text-xs">スキル R</span> <b>{ch.active.name}</b>
                <div className="ml-1 text-slate-300">
                  {ch.active.desc}
                  {ch.active.dur > 0 && ` ／ 発動 ${ch.active.dur}秒`}
                  {ch.active.cd > 0 && ` ／ クール ${ch.active.cd}秒`}
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-white/5 p-4 text-sm leading-relaxed text-slate-200">
              <div className="mb-1 font-bold text-amber-300">操作</div>
              {mobile ? (
                <div className="grid gap-1 text-xs">
                  <div>左のスティック：移動 ／ 画面ドラッグ：視点</div>
                  <div>右のボタン：攻撃・必殺・ジャンプ・拾う</div>
                  <div>「走ON」でダッシュ／「荷物」から装備・回復・捨てる</div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-2">
                  <div>WASD：移動 ／ Shift：ダッシュ</div>
                  <div>Space：ジャンプ</div>
                  <div>マウス or 矢印キー：視点</div>
                  <div>左クリック or J / Enter：攻撃</div>
                  <div>右クリック / F / K：必殺技</div>
                  <div>E：拾う ／ 1〜0：装備・回復を使う</div>
                  <div>R：キャラスキル ／ Q：素手 ／ G：捨てる</div>
                  <div>B：回復ショップ</div>
                  <div>Tab：ストレージ</div>
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex justify-center">
            <button onClick={() => setShowDex(true)} className="group flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-amber-500/20 to-orange-500/10 px-5 py-2.5 text-left shadow-lg transition hover:scale-[1.02] hover:border-amber-300">
              <span className="text-3xl">📖</span>
              <span>
                <span className="block text-lg font-black text-amber-300">日用品図鑑</span>
                <span className="block text-xs text-slate-300">
                  獲得 {[...ITEMS, COOKIE_BOX].filter((i) => getCollection().has(i.id)).length} / {ITEMS.length + 1} 種
                </span>
                <span className="block text-[11px] text-sky-300">🎯 撃てる・投げられる遠距離型日用品 {RANGED_ITEM_COUNT}種</span>
                <span className="block text-[11px] text-amber-200">🍪 新登場：琵琶湖クッキー ／ 🎁 琵琶湖クッキーの箱 ／ 🧪 試遊モード</span>
              </span>
              <span className="ml-2 text-amber-300 transition group-hover:translate-x-1">▶</span>
            </button>
          </div>
          {showDex && <ItemDex onClose={() => setShowDex(false)} onTrial={openTrial} initial={dexSel} onSelect={setDexSel} />}
          {/* モード選択 */}
          <div className="mx-auto mt-5 grid max-w-2xl grid-cols-3 gap-2 sm:gap-3">
            {(
              [
                ['normal', '⚔️ 通常バトル', `${MIN_PLAYERS}〜${MAX_PLAYERS}人・準備フェーズあり`],
                ['br100', '💯 100人バトル', '100人で戦う大人数モード'],
                ['kaiju', '🦖 100人怪獣討伐', '100人で協力して巨大怪獣を倒す'],
              ] as [GameMode, string, string][]
            ).map(([id, label, desc]) => (
              <button
                key={id}
                onClick={() => changeMode(id)}
                className={`rounded-xl border-2 p-2 text-left transition sm:p-3 ${mode === id ? (id === 'br100' ? 'border-sky-400 bg-sky-500/20 shadow-lg shadow-sky-500/20' : id === 'kaiju' ? 'border-rose-400 bg-rose-500/20 shadow-lg shadow-rose-500/20' : 'border-amber-400 bg-amber-400/15 shadow-lg shadow-amber-500/20') : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
              >
                <div className="text-sm font-black sm:text-lg">{label}</div>
                <div className="text-[11px] text-slate-300 sm:text-xs">{desc}</div>
              </button>
            ))}
          </div>
          {mode === 'normal' ? (
          <div className="mx-auto mt-5 max-w-xl rounded-xl bg-white/5 p-3 sm:p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-amber-300">参加人数</span>
                <span className="text-lg font-black">
                  {players}人
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button className="h-8 w-8 rounded-full bg-white/10 font-black hover:bg-white/20" onClick={() => changePlayers(players - 1)} aria-label="人数を減らす">
                  −
                </button>
                <input type="range" min={MIN_PLAYERS} max={MAX_PLAYERS} value={players} onChange={(e) => changePlayers(Number(e.target.value))} className="flex-1 accent-amber-400" aria-label="参加人数" />
                <button className="h-8 w-8 rounded-full bg-white/10 font-black hover:bg-white/20" onClick={() => changePlayers(players + 1)} aria-label="人数を増やす">
                  ＋
                </button>
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {[8, 16, 24, 32, 50].map((n) => (
                  <button key={n} onClick={() => changePlayers(n)} className={`rounded-full px-3 py-0.5 text-xs ${players === n ? 'bg-amber-400 font-bold text-slate-900' : 'bg-white/10 hover:bg-white/20'}`}>
                    {n}人
                  </button>
                ))}
              </div>
              {players > 24 && <div className="mt-2 text-center text-[11px] text-slate-400">※人数が多いと端末によっては動作が重くなります</div>}
            </div>
          ) : mode === 'kaiju' ? (
            <div className="mx-auto mt-3 max-w-xl rounded-xl border border-rose-400/30 bg-rose-950/40 p-3 text-sm leading-relaxed sm:p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-rose-300">100人怪獣討伐</span>
                <span className="text-lg font-black">
                  {KAIJU_PLAYERS}人
                </span>
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-300">
                <li>全員が味方。味方の攻撃は当たりません。準備フェーズで日用品を集めてから本編へ。</li>
                <li>本編の新東京に巨大怪獣が出現。制限時間内に全員で体力を削りきれば討伐成功。</li>
                <li>近接攻撃は足元に、遠距離型は体のどこにでも当たります。</li>
                <li>赤い円・帯・輪は攻撃予告。塗りつぶされる前に範囲の外へ逃げよう。</li>
                <li>全滅または時間切れで失敗。順位は怪獣に与えたダメージで決まります。</li>
              </ul>
              <div className="mt-2 text-xs font-bold text-rose-200">出現する怪獣</div>
              <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {[{ key: 'random', name: 'おまかせ', emoji: '🎲', desc: '6種類からランダム' }, ...KAIJU_SPECIES].map((k) => (
                  <button
                    key={k.key}
                    onClick={() => changeKaiju(k.key)}
                    title={k.desc}
                    className={`rounded-lg border px-1.5 py-1 text-left text-[11px] leading-tight transition ${kaijuKey === k.key ? 'border-rose-300 bg-rose-500/30 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'}`}
                  >
                    <div className="font-bold">
                      {k.emoji} {k.name}
                    </div>
                  </button>
                ))}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">{kaijuKey === 'random' ? '試合ごとに怪獣が変わります' : KAIJU_SPECIES.find((k) => k.key === kaijuKey)?.desc}</div>
              <div className="mt-1.5 text-center text-[11px] text-slate-400">※端末によっては動作が重くなります</div>
            </div>
          ) : (
            <div className="mx-auto mt-3 max-w-xl rounded-xl border border-sky-400/30 bg-sky-950/40 p-3 text-sm leading-relaxed sm:p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sky-300">100人バトル</span>
                <span className="text-lg font-black">
                  {BR_PLAYERS}人
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-300">ルールは通常バトルと同じで、参加人数だけ100人になります。</div>
              <div className="mt-1.5 text-center text-[11px] text-slate-400">※端末によっては動作が重くなります</div>
            </div>
          )}
          <div className="mt-5 text-center">
            <button onClick={() => start()} className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-10 py-3 text-lg font-black text-slate-900 shadow-xl shadow-orange-500/40 transition hover:scale-105 sm:px-14 sm:text-xl">
              ゲーム開始
            </button>
            <div className="mt-2 text-xs text-slate-400">プレイヤー＋CPU {(mode === 'br100' ? BR_PLAYERS : mode === 'kaiju' ? KAIJU_PLAYERS : players) - 1}人{mode === 'kaiju' ? ' ／ 全員で協力して怪獣を倒そう' : ''}</div>
            <label className="mx-auto mt-3 flex w-fit cursor-pointer items-center gap-2 rounded-full bg-white/5 px-4 py-1.5 text-sm hover:bg-white/10">
              <input
                type="checkbox"
                className="h-4 w-4 accent-amber-400"
                checked={skipPrep}
                onChange={(e) => {
                  setSkipPrep(e.target.checked);
                  try {
                    localStorage.setItem('tissue.skipPrep', e.target.checked ? '1' : '0');
                  } catch {
                    /* ignore */
                  }
                }}
              />
              ⏩ 準備フェーズをスキップしていきなり本編から
            </label>
            {skipPrep && <div className="mt-1 text-[11px] text-slate-400">空き枠は棚の日用品でおまかせ補充されます</div>}
          </div>
        </div>
      </div>
    );
  }

  const h = hud;
  const pl = game?.player;
  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-black font-sans text-white">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        onClick={mobile ? undefined : lock}
        onPointerDown={lookStart}
        onPointerMove={lookMove}
        onPointerUp={lookEnd}
        onPointerCancel={lookEnd}
        onLostPointerCapture={lookEnd}
      />
      {h && !h.loading && (
        <>
          {/* 被弾 */}
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${80 + h.hurt * 120}px rgba(255,0,0,${h.hurt * 0.8})` }} />
          {h.inWater && <div className="pointer-events-none absolute inset-0 bg-cyan-500/20" />}
          {/* クロスヘア */}
          {h.alive && h.phase !== 'ended' && !h.ranged && <div className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow" />}
          {h.alive && h.phase !== 'ended' && h.ranged && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2">
              <div className="absolute inset-1.5 rounded-full border-2 border-white/80 shadow" />
              <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
              {(['top-0 left-1/2 h-1.5 w-0.5 -translate-x-1/2', 'bottom-0 left-1/2 h-1.5 w-0.5 -translate-x-1/2', 'left-0 top-1/2 h-0.5 w-1.5 -translate-y-1/2', 'right-0 top-1/2 h-0.5 w-1.5 -translate-y-1/2'] as const).map((c) => (
                <div key={c} className={`absolute bg-white/90 ${c}`} />
              ))}
            </div>
          )}
          {h.hitMark > 0 && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl font-black text-red-400" style={{ opacity: h.hitMark * 4, textShadow: '0 0 6px #000' }}>
              ✕
            </div>
          )}
          {/* 上部: 時間 */}
          <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 text-center">
            <div className="rounded-xl bg-black/55 px-3 py-1 backdrop-blur sm:px-5">
              {h.mode === 'trial' ? (
                <>
                  <div className="text-[11px] tracking-widest text-emerald-300">🧪 試遊モード</div>
                  <div className="text-lg font-black sm:text-2xl">{h.trialName || '素手'}</div>
                </>
              ) : (
              <>
              <div className="text-[11px] tracking-widest text-amber-300">{h.phase === 'prep' ? (h.mode === 'kaiju' ? '準備フェーズ：怪獣に備えて日用品を集めよう' : '準備フェーズ：ホームセンター') : h.phase === 'main' ? (h.mode === 'br100' ? '💯 100人バトル：新東京' : h.mode === 'kaiju' ? '🦖 100人怪獣討伐：新東京' : '本編：新東京') : '試合終了'}</div>
              <div className="text-2xl font-black tabular-nums sm:text-3xl">{fmt(h.timeLeft)}</div>
              <div className="text-[11px] text-slate-300">生存 {h.aliveCount}/{h.total}</div>
              </>
              )}
            </div>
            {h.boss && (
              <div className="mt-1.5 w-[min(78vw,440px)] rounded-xl bg-black/60 px-3 py-1.5 backdrop-blur">
                <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                  <span className="text-rose-300">🦖 {h.boss.name}{h.boss.enraged ? ' 🔥激怒' : ''}</span>
                  <span className="tabular-nums">{Math.ceil(h.boss.hp).toLocaleString()} / {h.boss.maxHp.toLocaleString()}</span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded bg-slate-800 sm:h-4">
                  <div className="h-full transition-all" style={{ width: `${(h.boss.hp / h.boss.maxHp) * 100}%`, background: h.boss.enraged ? 'linear-gradient(90deg,#b91c1c,#f97316)' : 'linear-gradient(90deg,#be123c,#fb7185)' }} />
                </div>
              </div>
            )}
            {h.boss?.warn && h.alive && Math.hypot(h.boss.x, h.boss.z) < 70 && <div className="mt-1 animate-pulse text-lg font-black text-red-400 drop-shadow sm:text-2xl">⚠ {h.boss.warn}が来る！</div>}
          </div>
          {/* 左上: ステータス */}
          <div className="pointer-events-none absolute left-2 top-16 w-36 space-y-1 sm:left-3 sm:top-3 sm:w-72 sm:space-y-1.5">
            <div className="rounded-lg bg-black/55 p-2 backdrop-blur">
              <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                <span>{pl?.char.id === 'god' ? pl.char.short : pl?.char.name}</span>
                <span className="text-amber-300">🪙 {h.coins}</span>
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded bg-slate-700 sm:h-4">
                <div className="h-full transition-all" style={{ width: `${(h.hp / h.maxHp) * 100}%`, background: h.hp > 50 ? 'linear-gradient(90deg,#22c55e,#86efac)' : h.hp > 25 ? '#eab308' : '#ef4444' }} />
              </div>
              <div className="text-right text-[11px] tabular-nums">HP {Math.ceil(h.hp)}/{h.maxHp}</div>
            </div>
            <div className="rounded-lg bg-black/55 p-2 text-xs backdrop-blur">
              <div className="flex justify-between">
                <span className="font-bold text-fuchsia-300">[R] {h.skillName.length > 14 ? h.skillName.slice(0, 14) + '…' : h.skillName}</span>
                <span className={h.skillReady ? 'text-emerald-300' : 'text-slate-300'}>{h.skillState}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-700">
                <div className="h-full bg-fuchsia-400" style={{ width: `${h.skillFrac * 100}%` }} />
              </div>
              {h.specName && (
                <div className="mt-1.5">
                  <div className="flex justify-between">
                    <span className="text-sky-300">[F/右クリ] {h.specName}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-slate-700">
                    <div className="h-full bg-sky-400" style={{ width: `${h.spFrac * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
            {h.buffs.map((b) => (
              <div key={b.icon} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-bold backdrop-blur sm:text-sm ${b.good ? 'bg-emerald-700/70' : 'bg-rose-800/70'}`}>
                <span>{b.icon}</span>
                <span className="flex-1">{b.label}</span>
                <span className="tabular-nums">{b.t.toFixed(1)}秒</span>
              </div>
            ))}
          </div>
          {h.mode === 'trial' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                exitTrial();
              }}
              className="absolute bottom-[3.75rem] left-1/2 z-40 -translate-x-1/2 rounded-full border border-emerald-300/60 bg-black/65 px-4 py-1.5 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur hover:bg-emerald-500/30 sm:bottom-20 sm:text-sm"
            >
              📖 図鑑に戻る
            </button>
          )}
          {/* 右上: ランキング + ミニマップ */}
          <div className="pointer-events-none absolute right-2 top-2 flex w-20 flex-col items-end gap-2 sm:right-3 sm:top-3 sm:w-56">
            <Minimap h={h} />
            <div className={`hidden w-full rounded-lg bg-black/55 p-2 text-xs backdrop-blur ${h.mode === 'trial' ? '' : 'sm:block'}`}>
              <div className="mb-1 font-bold text-amber-300">{h.mode === 'kaiju' ? '怪獣へのダメージ' : 'Tコインランキング'}</div>
              <div className="mb-1 text-[10px] text-slate-400">生存 {h.aliveCount}/{h.total}人</div>
              {h.ranking
                .map((r, i) => ({ r, i }))
                .filter(({ r, i }) => i < 8 || r.me)
                .map(({ r, i }) => (
                  <div key={i} className={`flex justify-between ${r.me ? 'font-bold text-amber-200' : ''} ${r.alive ? '' : 'text-slate-500 line-through'}`}>
                    <span>
                      {i + 1}. {r.name.slice(0, 12)}
                    </span>
                    <span>{h.mode === 'kaiju' ? '⚔' : '🪙'}{r.coins}</span>
                  </div>
                ))}
            </div>
          </div>
          {/* ログ */}
          <div className="pointer-events-none absolute bottom-24 left-3 hidden w-96 space-y-0.5 text-sm sm:block">
            {h.feed.map((f, i) => (
              <div key={i} className={`w-fit rounded px-2 py-0.5 backdrop-blur ${f.cls === 'bad' ? 'bg-red-900/70' : f.cls === 'good' ? 'bg-emerald-900/70' : f.cls === 'warn' ? 'bg-amber-800/70' : 'bg-black/55'}`}>
                {f.msg}
              </div>
            ))}
          </div>
          {/* プロンプト */}
          {h.prompt && <div className="pointer-events-none absolute left-1/2 top-[42%] max-w-[80vw] -translate-x-1/2 rounded-lg bg-black/70 px-3 py-1 text-center text-xs font-bold text-amber-200 sm:top-[58%] sm:max-w-none sm:px-4 sm:py-1.5 sm:text-sm">{h.prompt}</div>}
          {h.phase === 'prep' && h.alive && (
            <div className="pointer-events-none absolute left-1/2 top-[30%] max-w-[82vw] -translate-x-1/2 rounded-lg bg-black/55 px-3 py-1 text-center text-xs sm:top-[22%] sm:max-w-none sm:px-4 sm:text-sm">棚の日用品を探して {mobile ? '「拾う」' : '[E]'} で拾おう。凶器が紛れているぞ！ 空き枠は回復アイテム用に残しておくこと。</div>
          )}
          {h.phase === 'prep' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                game?.skipPrep();
              }}
              className="absolute bottom-[3.75rem] left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300/60 bg-black/65 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg backdrop-blur hover:bg-amber-500/30 sm:bottom-20 sm:px-4 sm:text-sm"
            >
              ⏩ {mobile ? '' : 'P：'}準備をスキップ
            </button>
          )}
          {/* ホットバー */}
          <div className="absolute bottom-2 left-1/2 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 gap-1 overflow-x-auto rounded-xl bg-black/55 p-1.5 backdrop-blur sm:max-w-none sm:overflow-visible">
            {Array.from({ length: h.slotMax }).map((_, i) => {
              const it = h.inv[i];
              return (
                <button
                  key={i}
                  onClick={() => game && pl && game.equip(pl, h.eq === i ? -1 : i)}
                  title={it ? (it.buff ? `${it.name}\n食べると移動速度+${Math.round(it.buff * 100)}%` : `${it.name}${it.ranged ? ' 🎯遠距離' : ''}\n${it.attr}／${it.type}\n攻撃${it.atk} ${it.ranged ? '弾数' : '耐久'}${it.dur}/${it.maxDur}${it.special ? `\n必殺：${it.special}` : ''}`) : '空き枠'}
                  className={`relative h-11 w-11 shrink-0 rounded-lg border-2 text-center sm:h-14 sm:w-14 ${h.eq === i ? 'border-amber-400 bg-amber-400/25' : 'border-white/20 bg-white/10'}`}
                >
                  <span className="absolute left-1 top-0 text-[10px] text-slate-300">{(i + 1) % 10}</span>
                  {it && (
                    <>
                      <div className="text-xl leading-[2.5rem] sm:text-2xl sm:leading-[3rem]">{EMOJI[it.model] || '📦'}</div>
                      <div className="absolute bottom-0.5 left-1 right-1 h-1 overflow-hidden rounded bg-black/60">
                        <div className="h-full" style={{ width: `${(it.dur / it.maxDur) * 100}%`, background: hex(it.color) }} />
                      </div>
                      {!it.heal && !it.buff && <span className={`absolute right-0.5 top-0.5 rounded px-0.5 text-[9px] ${ATTR_CLS[it.attr]}`}>{it.attr}</span>}
                      {it.ranged && <span className="absolute bottom-1.5 right-0.5 text-[10px]">🎯</span>}
                    </>
                  )}
                </button>
              );
            })}
          </div>
          {mobile && !shop && !store && h.phase !== 'ended' && (
            <MobileControls game={game} hud={h} onShop={() => setShop(true)} onStore={() => setStore(true)} />
          )}
          <div className="pointer-events-none absolute bottom-2 right-3 hidden w-44 rounded-lg bg-black/45 xl:block p-2 text-[11px] leading-tight text-slate-200">
            <div>空き枠 {h.slotMax - h.inv.length}/{h.slotMax}</div>
            <div>B ショップ ／ Tab ストレージ</div>
            <div>E 拾う ／ G 捨てる ／ Q 素手</div>
            <div>矢印 視点 ／ J 攻撃 ／ K 必殺</div>
          </div>
          {/* 幽霊 */}
          {!h.alive && h.phase !== 'ended' && (
            <div className="pointer-events-none absolute bottom-40 left-1/2 max-w-[90vw] -translate-x-1/2 rounded-xl bg-indigo-950/80 px-3 py-2 text-center sm:bottom-24 sm:px-5">
              <div className="text-base font-bold text-indigo-200 sm:text-lg">👻 観戦中：{h.spectating}</div>
              <div className="text-xs text-slate-300">{mobile ? '画面ドラッグで視点操作 ／ 右のボタンで観戦切替・自由カメラ' : 'Q/E：観戦相手の切替 ／ V：自由カメラ ／ マウス or 矢印キーで視点'}</div>
            </div>
          )}
          {/* ポインタ未ロック */}
          {!mobile && !h.locked && !kbMode && !shop && !store && h.phase !== 'ended' && (
            <div className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/35" onClick={lock}>
              <div className="rounded-2xl bg-black/70 px-8 py-4 text-center">
                <div className="text-2xl font-black text-amber-300">クリック または キーを押して開始</div>
                <div className="text-sm text-slate-300">WASD移動 ／ マウス or 矢印キーで視点 ／ 左クリック or J・Enterで攻撃</div>
                <div className="mt-1 text-xs text-slate-400">マウスなしでもキーボードだけで遊べます</div>
                {h.mode === 'trial' && (
                  <button
                    className="mt-3 rounded-full border border-emerald-300/60 bg-emerald-600/30 px-5 py-1.5 text-sm font-bold text-emerald-100 hover:bg-emerald-500/40"
                    onClick={(e) => {
                      e.stopPropagation();
                      exitTrial();
                    }}
                  >
                    📖 図鑑に戻る
                  </button>
                )}
              </div>
            </div>
          )}
          {/* ストレージ */}
          {store && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60" onClick={() => setStore(false)}>
              <div className="max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-[760px] overflow-auto rounded-2xl bg-slate-900 p-3 shadow-2xl sm:p-4" onClick={(e) => e.stopPropagation()}>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-base font-black text-amber-300 sm:text-xl">📦 ストレージボックス {h.inv.length}/{h.slotMax}</div>
                  <button className="rounded bg-slate-700 px-3 py-1 text-sm" onClick={() => setStore(false)}>
                    Tab：閉じる
                  </button>
                </div>
                <div className="text-xs text-slate-400">10枠すべてを日用品で埋めると、本編で回復アイテムを買えません。</div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {h.inv.map((it, i) => (
                    <div key={i} className={`rounded-lg border p-2 ${h.eq === i ? 'border-amber-400 bg-amber-400/10' : 'border-white/10 bg-white/5'}`}>
                      <div className="flex items-center gap-2">
                        <span className="text-3xl">{EMOJI[it.model] || '📦'}</span>
                        <div className="flex-1">
                          <div className="font-bold">
                            {i + 1}. {it.name} {!it.heal && !it.buff && <span className={`ml-1 rounded px-1 text-xs ${ATTR_CLS[it.attr]}`}>{it.attr}</span>}
                          </div>
                          <div className="text-xs text-slate-300">{it.heal ? `回復 +${it.heal}` : it.buff ? `🍪 食べると移動速度+${Math.round(it.buff * 100)}%` : it.ranged ? `🎯 遠距離 ／ 1発${it.atk} ／ 弾数${it.dur}/${it.maxDur}` : `${it.type} ／ 攻撃${it.atk} ／ 耐久${it.dur}/${it.maxDur}`}</div>
                          {!it.heal && !it.buff && it.special && <div className="text-xs text-sky-300">必殺技：{it.special}</div>}
                        </div>
                      </div>
                      <div className="mt-1 flex gap-1">
                        <button className="rounded bg-emerald-600 px-2 py-0.5 text-xs" onClick={() => game && pl && game.equip(pl, i)}>
                          {it.heal ? '使う' : it.buff ? '食べる' : '装備'}
                        </button>
                        <button className="rounded bg-rose-700 px-2 py-0.5 text-xs" onClick={() => game && pl && game.dropItem(pl, i)}>
                          捨てる
                        </button>
                      </div>
                    </div>
                  ))}
                  {h.inv.length === 0 && <div className="col-span-1 py-8 text-center text-slate-400 sm:col-span-2">空っぽです</div>}
                </div>
              </div>
            </div>
          )}
          {/* ショップ */}
          {shop && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60" onClick={() => setShop(false)}>
              <div className="max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-[620px] overflow-auto rounded-2xl bg-slate-900 p-3 shadow-2xl sm:p-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <div className="text-base font-black text-amber-300 sm:text-xl">🏪 回復ショップ</div>
                  <div className="font-bold text-amber-200">🪙 {h.coins}</div>
                </div>
                <div className="text-xs text-slate-400">空き枠 {h.slotMax - h.inv.length}。{pl?.char.id === 'god' ? '※超絶神たけし：価格1.5倍' : ''}{h.phase === 'prep' ? ' ※買い物は本編から' : ''}</div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {h.shop.map((s) => (
                    <button
                      key={s.id}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-left ${h.coins >= s.price && h.inv.length < h.slotMax && h.phase === 'main' ? 'border-emerald-500/60 bg-emerald-900/30 hover:bg-emerald-800/40' : 'border-white/10 bg-white/5 opacity-60'}`}
                      onClick={() => game && pl && setMsg(game.buy(pl, s.id))}
                    >
                      <span className="text-3xl">{EMOJI[s.model] || '💊'}</span>
                      <div className="flex-1">
                        <div className="font-bold">{s.name}</div>
                        <div className="text-xs text-slate-300">HP +{s.heal} ／ {s.desc}</div>
                      </div>
                      <div className="font-black text-amber-300">🪙{s.price}</div>
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="text-sm text-amber-200">{msg}</div>
                  <button className="rounded bg-slate-700 px-3 py-1 text-sm" onClick={() => setShop(false)}>
                    B：閉じる
                  </button>
                </div>
              </div>
            </div>
          )}
          {/* 結果 */}
          {h.phase === 'ended' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75">
              <div className="max-h-[85dvh] w-[calc(100vw-2rem)] max-w-[520px] overflow-auto rounded-2xl bg-slate-900 p-4 text-center shadow-2xl sm:p-6">
                <div className="text-sm tracking-widest text-amber-300">RESULT</div>
                {h.mode === 'kaiju' ? (
                  <>
                    <div className={`mt-1 text-3xl font-black sm:text-4xl ${h.result === 'win' ? 'text-amber-300' : 'text-slate-300'}`}>{h.result === 'win' ? '🎉 討伐成功！' : '💀 討伐失敗…'}</div>
                    <div className="mt-1 text-slate-300">MVP：{h.winner}</div>
                    <div className="text-sm text-slate-400">あなたのダメージ順位：{h.place}位</div>
                  </>
                ) : (
                  <>
                    <div className="mt-1 text-3xl font-black sm:text-4xl">{h.place === 1 ? '🏆 優勝！' : `${h.place}位`}</div>
                    <div className="mt-1 text-slate-300">優勝：{h.winner}</div>
                  </>
                )}
                <div className="mt-3 space-y-0.5 text-left text-sm">
                  {h.ranking.map((r, i) => (
                    <div key={i} className={`flex justify-between rounded px-2 py-0.5 ${r.me ? 'bg-amber-500/20 font-bold' : 'bg-white/5'}`}>
                      <span>
                        {i + 1}. {r.name} {r.alive ? '' : '💀'}
                      </span>
                      <span>{h.mode === 'kaiju' ? '⚔' : '🪙'} {r.coins}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button className="rounded-full bg-amber-400 px-8 py-2 font-black text-slate-900" onClick={() => window.location.reload()}>
                    もう一度
                  </button>
                  <button className="rounded-full border border-amber-400/60 bg-white/10 px-5 py-2 font-bold text-amber-200" onClick={() => setShowDex(true)}>
                    📖 図鑑を見る
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
      {showDex && screen === 'play' && <ItemDex onClose={() => setShowDex(false)} />}
      {(!h || h.loading) && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950">
          <div className="text-4xl font-black tracking-widest text-amber-300 sm:text-5xl">ティッシュ</div>
          <div className="mt-4 h-1.5 w-56 overflow-hidden rounded bg-slate-700 sm:w-64">
            <div className="h-full w-1/2 animate-pulse bg-amber-400" />
          </div>
          <div className="mt-3 text-slate-300">{h?.loading || '起動中…'}</div>
        </div>
      )}
    </div>
  );
}
