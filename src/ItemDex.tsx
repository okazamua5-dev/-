import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ITEMS, WEAPONS, HEALS, COOKIES, COOKIE_BOX, type ItemDef } from './game/data';
import { itemTemplate } from './game/props';
import { makeSkyEnv } from './game/textures';
import { getCollection, onCollectionChange } from './game/collection';

const RANGED_DESC: Record<string, string> = {
  shot: 'まっすぐ飛ぶ弾を撃つ。',
  throw: '投げると遠くまで飛び、敵を貫通する。',
  lob: '山なりに投げる。障害物の向こうにも届く。',
  spread: '豆を扇状にばらまく散弾。近距離ほど強い。',
  boomerang: '投げると戻ってくる。行きと帰りの両方で当たる。',
  stream: '水を連射する。当たった敵の足が少し遅くなる。',
};

const ATTR_CLS: Record<string, string> = { 硬: 'bg-slate-500 text-white', 柔: 'bg-pink-500 text-white', 液: 'bg-cyan-500 text-white' };
/** 箱は日用品、クッキーは回復と同じタブに並べる */
const DEX_ITEMS = [...ITEMS, COOKIE_BOX];
const DEX_HEALS = [...HEALS, ...COOKIES];
const TABS = [
  { id: 'items', label: '日用品', list: DEX_ITEMS },
  { id: 'weapons', label: '凶器', list: WEAPONS },
  { id: 'heals', label: '回復', list: DEX_HEALS },
] as const;
type TabId = (typeof TABS)[number]['id'];

/* ---------- 3Dサムネイル（共有のオフスクリーンレンダラーで1枚ずつ描いてキャッシュ） ---------- */
const THUMB = 160;
const thumbCache = new Map<number, string>();
let thumbR: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; holder: THREE.Group } | null = null;

function setupStage(r: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.environment = makeSkyEnv(r);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.2);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const holder = new THREE.Group();
  scene.add(holder);
  return { scene, cam, holder };
}
/** モデルを原点中心・大きさ1に正規化して holder に入れ、カメラ距離を返す */
function frameItem(holder: THREE.Group, def: ItemDef) {
  holder.clear();
  const t = itemTemplate(def).clone();
  t.scale.setScalar(1);
  const box = new THREE.Box3().setFromObject(t);
  const size = new THREE.Vector3();
  const c = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(c);
  const k = 1 / Math.max(size.x, size.y, size.z, 1e-3);
  t.position.sub(c).multiplyScalar(k);
  t.scale.setScalar(k);
  holder.add(t);
}
function aimCam(cam: THREE.PerspectiveCamera, dist = 2.3) {
  cam.position.set(dist * 0.55, dist * 0.35, dist * 0.78);
  cam.lookAt(0, 0, 0);
}
function renderThumb(def: ItemDef): string {
  const hit = thumbCache.get(def.id);
  if (hit) return hit;
  if (!thumbR) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(THUMB, THUMB, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    thumbR = { r, ...setupStage(r) };
  }
  const { r, scene, cam, holder } = thumbR;
  frameItem(holder, def);
  holder.rotation.set(0.12, -0.55, 0);
  aimCam(cam);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  thumbCache.set(def.id, url);
  return url;
}

/** 表示中のリストのサムネイルを少しずつ生成して UI を固めない */
function useThumbs(list: ItemDef[]) {
  const [, bump] = useState(0);
  useEffect(() => {
    let alive = true;
    let i = 0;
    const work = () => {
      if (!alive) return;
      const t0 = performance.now();
      let made = 0;
      while (i < list.length && performance.now() - t0 < 14) {
        if (!thumbCache.has(list[i].id)) {
          try {
            renderThumb(list[i]);
          } catch (e) {
            console.warn('thumb failed', list[i].name, e);
            thumbCache.set(list[i].id, '');
          }
          made++;
        }
        i++;
      }
      if (made) bump((n) => n + 1);
      if (i < list.length) setTimeout(work, 0);
    };
    work();
    return () => {
      alive = false;
    };
  }, [list]);
}

/* ---------- 大きな3Dプレビュー（ドラッグで回転・自動回転） ---------- */
function Viewer({ def, dark }: { def: ItemDef; dark: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stage = useRef<{ r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; holder: THREE.Group } | null>(null);
  const rot = useRef({ y: -0.6, x: 0.15, drag: null as null | { x: number; y: number }, idle: 0 });

  useEffect(() => {
    const cv = ref.current!;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    stage.current = { r, ...setupStage(r) };
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const s = stage.current!;
      const w = cv.clientWidth,
        h = cv.clientHeight;
      if (cv.width !== Math.floor(w * r.getPixelRatio()) || cv.height !== Math.floor(h * r.getPixelRatio())) {
        r.setSize(w, h, false);
        s.cam.aspect = w / h;
        s.cam.updateProjectionMatrix();
      }
      const R = rot.current;
      if (!R.drag) {
        R.idle += dt;
        if (R.idle > 1.2) R.y += dt * 0.6;
      }
      s.holder.rotation.set(R.x, R.y, 0);
      r.render(s.scene, s.cam);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      r.dispose();
      r.forceContextLoss();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    frameItem(s.holder, def);
    aimCam(s.cam, 2.1);
    rot.current.y = -0.6;
    rot.current.x = 0.15;
    rot.current.idle = 0;
  }, [def]);

  return (
    <canvas
      ref={ref}
      className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
      style={dark ? { filter: 'brightness(0.18) saturate(0)' } : undefined}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        rot.current.drag = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const R = rot.current;
        if (!R.drag) return;
        R.y += (e.clientX - R.drag.x) * 0.012;
        R.x = Math.max(-1.2, Math.min(1.2, R.x + (e.clientY - R.drag.y) * 0.01));
        R.drag = { x: e.clientX, y: e.clientY };
        R.idle = 0;
      }}
      onPointerUp={() => (rot.current.drag = null)}
      onPointerCancel={() => (rot.current.drag = null)}
    />
  );
}

/* ---------- 図鑑本体 ---------- */
export default function ItemDex({ onClose, onTrial, initial = null, onSelect }: { onClose: () => void; onTrial?: (d: ItemDef) => void; initial?: ItemDef | null; onSelect?: (d: ItemDef | null) => void }) {
  const [tab, setTab] = useState<TabId>(() => (initial ? (TABS.find((t) => (t.list as readonly ItemDef[]).includes(initial))?.id ?? 'items') : 'items'));
  const [q, setQ] = useState('');
  const [attr, setAttr] = useState<'' | '硬' | '柔' | '液'>('');
  const [filter, setFilter] = useState<'all' | 'got' | 'missing' | 'new' | 'ranged'>('all');
  const [sel, setSelRaw] = useState<ItemDef | null>(initial);
  const setSel = (d: ItemDef | null) => {
    setSelRaw(d);
    onSelect?.(d);
  };
  const [, setVer] = useState(0);
  useEffect(() => onCollectionChange(() => setVer((v) => v + 1)), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Escape') (sel ? setSelRaw(null) : onClose());
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [sel, onClose]);

  const got = getCollection();
  const base = TABS.find((t) => t.id === tab)!.list as ItemDef[];
  const list = useMemo(
    () =>
      base.filter((d) => {
        if (q && !(d.name.includes(q) || (d.group || '').includes(q))) return false;
        if (attr && d.attr !== attr) return false;
        if (filter === 'got' && !got.has(d.id)) return false;
        if (filter === 'missing' && got.has(d.id)) return false;
        if (filter === 'new' && !d.isNew) return false;
        if (filter === 'ranged' && !d.ranged) return false;
        return true;
      }),
    // got はミュータブルな Set なので、件数を依存にして再計算させる
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, q, attr, filter, got.size],
  );
  useThumbs(list);

  const total = (l: readonly ItemDef[]) => l.reduce((n, d) => n + (got.has(d.id) ? 1 : 0), 0);
  const itemsGot = total(DEX_ITEMS);
  const pct = Math.round((itemsGot / DEX_ITEMS.length) * 100);
  const selGot = sel ? got.has(sel.id) : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div className="flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-slate-950 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* ヘッダー */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 bg-gradient-to-r from-amber-500/20 to-transparent px-3 py-2 sm:px-4 sm:py-3">
          <div className="text-xl font-black tracking-wider text-amber-300 sm:text-2xl">📖 日用品図鑑</div>
          <div className="flex min-w-[12rem] flex-1 items-center gap-2 text-xs sm:text-sm">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="whitespace-nowrap font-bold">
              {itemsGot} / {DEX_ITEMS.length} ・ {pct}%
            </span>
          </div>
          <button className="rounded-full bg-white/10 px-3 py-1 text-sm hover:bg-white/20" onClick={onClose}>
            閉じる ✕
          </button>
        </div>
        {/* フィルター */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-xs sm:px-4 sm:text-sm">
          <div className="flex overflow-hidden rounded-lg border border-white/15">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1 ${tab === t.id ? 'bg-amber-400 font-bold text-slate-900' : 'hover:bg-white/10'}`}>
                {t.label} <span className="opacity-70">{total(t.list)}/{t.list.length}</span>
              </button>
            ))}
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・分類で検索" className="w-36 rounded-lg border border-white/15 bg-white/5 px-2 py-1 outline-none focus:border-amber-400 sm:w-48" />
          <select value={attr} onChange={(e) => setAttr(e.target.value as typeof attr)} className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1">
            <option value="">属性：すべて</option>
            <option value="硬">硬</option>
            <option value="柔">柔</option>
            <option value="液">液</option>
          </select>
          <div className="flex overflow-hidden rounded-lg border border-white/15">
            {(
              [
                ['all', 'すべて'],
                ['got', '獲得済み'],
                ['missing', '未獲得'],
                ...(tab === 'items' ? [['new', '🆕 新日用品'], ['ranged', '🎯 遠距離']] : []),
              ] as [typeof filter, string][]
            ).map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} className={`px-2.5 py-1 ${filter === id ? 'bg-sky-500 font-bold text-white' : 'hover:bg-white/10'}`}>
                {label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-slate-400">{list.length}件</span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* 一覧 */}
          <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {list.map((d) => {
                const has = got.has(d.id);
                const url = thumbCache.get(d.id);
                return (
                  <button
                    key={d.id}
                    onClick={() => setSel(d)}
                    className={`group relative flex flex-col items-center rounded-xl border p-1.5 text-center transition ${sel?.id === d.id ? 'border-amber-400 bg-amber-400/15' : has ? 'border-white/10 bg-white/[0.06] hover:bg-white/10' : 'border-white/5 bg-black/40 hover:bg-white/5'}`}
                  >
                    <div className="relative aspect-square w-full">
                      {url ? (
                        <img src={url} alt={has ? d.name : '未獲得'} className="h-full w-full object-contain transition group-hover:scale-105" style={has ? undefined : { filter: 'brightness(0.12) saturate(0)' }} draggable={false} />
                      ) : (
                        <div className="h-full w-full animate-pulse rounded-lg bg-white/5" />
                      )}
                      {!has && <div className="absolute inset-0 flex items-center justify-center text-2xl font-black text-white/25">？</div>}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">No.{String(d.id).padStart(3, '0')}</div>
                    <div className={`line-clamp-2 text-[11px] font-bold leading-tight sm:text-xs ${has ? 'text-white' : 'text-slate-500'}`}>{d.name}</div>
                    {d.isNew && <span className="absolute left-1 top-1 rounded bg-rose-500 px-1 text-[9px] font-black">NEW</span>}
                    {d.ranged && <span className="absolute bottom-9 right-1 rounded bg-sky-600 px-1 text-[9px] font-black">🎯</span>}
                    {has && <span className={`absolute right-1 top-1 rounded px-1 text-[9px] ${d.heal ? 'bg-emerald-600' : d.speedBuff ? 'bg-amber-500' : ATTR_CLS[d.attr]}`}>{d.heal ? '回' : d.speedBuff ? '速' : d.attr}</span>}
                  </button>
                );
              })}
            </div>
            {!list.length && <div className="py-16 text-center text-slate-500">該当するアイテムがありません</div>}
          </div>

          {/* 詳細 */}
          <div className={`${sel ? 'flex' : 'hidden md:flex'} w-full shrink-0 flex-col border-t border-white/10 bg-black/30 md:w-80 md:border-l md:border-t-0`}>
            {sel ? (
              <>
                <div className="relative h-56 shrink-0 bg-[radial-gradient(circle_at_50%_40%,#334155,#020617)] md:h-72">
                  <Viewer def={sel} dark={!selGot} />
                  {!selGot && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-black text-white/20">？</div>}
                  <div className="pointer-events-none absolute bottom-1 left-2 text-[10px] text-slate-400">ドラッグで回転</div>
                  <button className="absolute right-2 top-2 rounded-full bg-black/50 px-2 text-sm md:hidden" onClick={() => setSel(null)}>
                    ✕
                  </button>
                </div>
                <div className="overflow-y-auto p-3 text-sm">
                  <div className="text-[11px] text-slate-400">
                    No.{String(sel.id).padStart(3, '0')} ／ {sel.group || (sel.weapon ? '凶器' : '回復')}
                    {sel.isNew && <span className="ml-1 rounded bg-rose-500 px-1 text-[9px] font-black text-white">NEW</span>}
                  </div>
                  <div className={`text-lg font-black ${selGot ? 'text-amber-300' : 'text-slate-400'}`}>{sel.name}</div>
                  {onTrial && (
                    <button
                      onClick={() => onTrial(sel)}
                      className="mt-2 w-full rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-sm font-black text-slate-950 shadow hover:brightness-110"
                    >
                      🧪 試遊する
                    </button>
                  )}
                  {selGot ? (
                    sel.speedBuff ? (
                      <div className="mt-2 space-y-1">
                        <div>
                          移動速度：<b className="text-emerald-300">+{Math.round(sel.speedBuff.k * 100)}%</b> ／ {sel.speedBuff.dur}秒
                        </div>
                        <div className="text-slate-300">{sel.desc}</div>
                        <div className="text-xs text-amber-200">エリアで拾う限定。ショップでは買えません。</div>
                      </div>
                    ) : sel.heal ? (
                      <div className="mt-2 space-y-1">
                        <div>回復量：<b className="text-emerald-300">+{sel.heal}</b></div>
                        <div>価格：🪙{sel.price}</div>
                        <div className="text-slate-300">{sel.heal_desc}</div>
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex gap-1">
                          <span className={`rounded px-1.5 text-xs ${ATTR_CLS[sel.attr]}`}>{sel.attr}</span>
                          <span className="rounded bg-white/10 px-1.5 text-xs">{sel.type}</span>
                          {sel.weapon && <span className="rounded bg-red-700 px-1.5 text-xs">握ると即アウト</span>}
                          {sel.ranged && <span className="rounded bg-sky-600 px-1.5 text-xs">🎯 遠距離</span>}
                        </div>
                        {sel.desc && <div className="rounded-lg bg-emerald-900/30 p-2 text-xs leading-relaxed">✨ {sel.desc}</div>}
                        {sel.ranged && (
                          <div className="rounded-lg bg-sky-900/30 p-2 text-xs leading-relaxed">
                            {sel.desc ? null : RANGED_DESC[sel.ranged.kind]}
                            {sel.desc ? null : <br />}
                            射程 <b className="text-sky-300">{sel.ranged.range}m</b> ／ 連射間隔 <b className="text-sky-300">{sel.ranged.rate}秒</b>
                            {sel.ranged.pellets ? ` ／ ${sel.ranged.pellets}粒同時` : ''}
                            {sel.ranged.splash ? ` ／ 着弾範囲 ${sel.ranged.splash}m` : ''}
                            {sel.ranged.pierce ? ' ／ 貫通' : ''}
                            {sel.ranged.fixedDmg ? ` ／ 固定${sel.ranged.fixedDmg}ダメージ` : ''}
                            <br />
                            <span className="text-slate-400">攻撃＝1発の威力、耐久＝弾数</span>
                          </div>
                        )}
                        <Stat label={sel.ranged ? '1発の攻撃' : '攻撃'} v={sel.atk} max={60} color="#f97316" />
                        <Stat label={sel.ranged ? '弾数' : '耐久'} v={sel.maxDur} max={100} color="#38bdf8" />
                        <Stat label="大きさ" v={Math.round(sel.scale * 100)} max={220} color="#a3e635" suffix="%" />
                        {sel.special.name && (
                          <div className="rounded-lg bg-sky-900/30 p-2 text-xs">
                            必殺技：<b className="text-sky-300">{sel.special.name}</b>
                            <span className="text-slate-400"> ／ 威力 ×{sel.special.power}</span>
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    <div className="mt-2 rounded-lg bg-white/5 p-3 text-xs leading-relaxed text-slate-400">
                      まだ手に入れていません。
                      <br />
                      {sel.fieldOnly ? 'ホームセンターの棚や街でまれに見つかります。拾うと登録されます。' : sel.heal ? '本編のショップで買うと登録されます。B：ショップ' : sel.weapon ? 'ホームセンターの棚に紛れています。拾うだけで登録、握ると即アウト！' : 'ホームセンターの棚や街で拾うと登録されます。'}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="m-auto p-6 text-center text-sm text-slate-500">アイテムを選ぶと
                <br />
                3Dプレビューが表示されます
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, v, max, color, suffix = '' }: { label: string; v: number; max: number; color: string; suffix?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 text-slate-300">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, (v / max) * 100)}%`, background: color }} />
      </div>
      <span className="w-10 text-right font-bold">
        {v}
        {suffix}
      </span>
    </div>
  );
}
