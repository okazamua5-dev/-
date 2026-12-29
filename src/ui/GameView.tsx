// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { Game } from '../game/engine';
import { ITEMS, CHAR_MAP } from '../game/data';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Joystick({ game }: { game: Game | null }) {
  const [k, setK] = useState({ x: 0, y: 0 }); const base = useRef<HTMLDivElement>(null); const id = useRef<number | null>(null);
  const upd = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = r.width / 2; const l = Math.hypot(dx, dy);
    if (l > m) { dx = (dx / l) * m; dy = (dy / l) * m; } setK({ x: dx, y: dy }); game && game.setMove(dx / m, -dy / m);
  };
  return (
    <div ref={base} className="absolute left-5 bottom-8 w-32 h-32 rounded-full bg-white/10 border-2 border-white/30 touch-none pointer-events-auto"
      onPointerDown={(e) => { id.current = e.pointerId; (e.target as any).setPointerCapture(e.pointerId); upd(e); }}
      onPointerMove={(e) => { if (id.current === e.pointerId) upd(e); }}
      onPointerUp={(e) => { if (id.current === e.pointerId) { id.current = null; setK({ x: 0, y: 0 }); game && game.setMove(0, 0); } }}
      onPointerCancel={() => { id.current = null; setK({ x: 0, y: 0 }); game && game.setMove(0, 0); }}>
      <div className="absolute w-14 h-14 rounded-full bg-white/50 border border-white/70 pointer-events-none" style={{ left: 'calc(50% - 28px)', top: 'calc(50% - 28px)', transform: `translate(${k.x}px, ${k.y}px)` }} />
    </div>
  );
}

function TBtn({ game, name, label, cls, hold = true, sub = '' }: any) {
  return (
    <button className={`rounded-full border-2 border-white/60 text-white font-black flex flex-col items-center justify-center touch-none pointer-events-auto active:scale-90 select-none ${cls}`}
      onPointerDown={(e) => { e.preventDefault(); (e.target as any).setPointerCapture?.(e.pointerId); game && game.press(name, true); }}
      onPointerUp={() => hold && game && game.press(name, false)} onPointerCancel={() => hold && game && game.press(name, false)}>
      <span className="text-sm leading-none">{label}</span>{sub && <span className="text-[9px] opacity-80">{sub}</span>}
    </button>
  );
}

export default function GameView({ team, onEnd, onExit }: { team: string[]; onEnd: (r: any) => void; onExit: () => void }) {
  const cont = useRef<HTMLDivElement>(null); const ov = useRef<HTMLCanvasElement>(null); const mini = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<any>(null); const [loading, setLoading] = useState(true); const [shop, setShop] = useState(false); const [paused, setPaused] = useState(false); const [err, setErr] = useState('');
  const [help, setHelp] = useState(true);
  const touch = useRef(typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches).current;
  const shopRef = useRef(false);

  useEffect(() => {
    let dead = false; let g: Game | null = null;
    const t = setTimeout(() => {
      try {
        g = new Game({ container: cont.current, overlay: ov.current, mini: mini.current, team, onHud: (s: any) => !dead && setHud(s), onEnd: (r: any) => !dead && onEnd(r), onShop: () => toggleShop(), onPause: (p: boolean) => !dead && setPaused(p) });
        gameRef.current = g; setLoading(false);
        (window as any).__game = g;
      } catch (e: any) { console.error(e); setErr(String(e && e.stack || e)); setLoading(false); }
    }, 60);
    const toggleShop = () => {
      const gm = gameRef.current; if (!gm || gm.ended) return;
      if (shopRef.current) { shopRef.current = false; setShop(false); gm.setShop(false); if (!touch && !gm.locked) { /* ポインタロックは次のクリックで復帰 */ } return; }
      if (!gm.canShop()) { gm.msg('Nショップに近づくか、夜になるまで待とう', 'warn', 2); return; }
      shopRef.current = true; setShop(true); gm.setShop(true);
    };
    (window as any).__toggleShop = toggleShop;
    return () => { dead = true; clearTimeout(t); if (g) g.dispose(); gameRef.current = null; };
  }, []);

  const g = gameRef.current;
  const closeShop = () => { shopRef.current = false; setShop(false); gameRef.current?.setShop(false); };
  const night = hud?.night;

  return (
    <div className="absolute inset-0 bg-black overflow-hidden">
      <div ref={cont} className="absolute inset-0" />
      <canvas ref={ov} className="absolute inset-0 w-full h-full pointer-events-none" />
      {/* タッチ視点操作 */}
      {touch && hud && <LookPad game={g} />}
      {loading && <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1a1450] to-[#3a1450] z-50"><div className="text-7xl nu-logo font-black floaty">ぬ</div><div className="mt-4 text-lg">新東京を生成中…</div><div className="text-xs text-white/60 mt-1">東京タワー・都庁・渋谷・浅草・秋葉原・東京駅・銭湯…</div></div>}
      {err && <div className="absolute inset-0 z-50 bg-black/90 p-6 overflow-auto text-xs text-red-300 whitespace-pre-wrap">起動エラー: {err}<button onClick={onExit} className="block mt-4 px-4 py-2 bg-white/20 rounded">戻る</button></div>}
      {hud && (
        <div className="absolute inset-0 pointer-events-none text-white">
          {/* 左上：操作キャラ */}
          <div className="absolute top-2 left-2 w-[210px] sm:w-[270px] space-y-1.5">
            <div className="rounded-xl bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/15">
              <div className="flex items-center justify-between"><b className="text-sm sm:text-base">{hud.me.name}</b><span className="text-[10px] text-white/60">{hud.me.land}m探知</span></div>
              <Bar v={hud.me.hp} m={hud.me.max} col="from-emerald-400 to-lime-300" />
              <div className="flex justify-between text-[10px] text-white/70 tabular-nums"><span>HP {Math.ceil(hud.me.hp)}/{hud.me.max}</span><span>撃破 {hud.stats.kills}</span></div>
              <div className="flex flex-wrap gap-1 mt-0.5 min-h-[14px]">{hud.me.st.slice(0, 8).map((s: string, i: number) => <span key={i} className="text-[10px] bg-white/15 rounded px-1">{s}</span>)}</div>
            </div>
            {hud.pt && <div className={`rounded-lg px-2.5 py-1 border ${hud.pt.alive ? 'bg-black/45 border-white/10' : 'bg-red-950/60 border-red-400/30'}`}>
              <div className="flex justify-between text-[11px]"><span>相棒 {hud.pt.name}</span><span>{hud.pt.alive ? `${Math.ceil(hud.pt.hp)}/${hud.pt.max}` : 'リタイア'}</span></div>
              {hud.pt.alive && <Bar v={hud.pt.hp} m={hud.pt.max} col="from-sky-400 to-cyan-300" h="h-1.5" />}
            </div>}
          </div>
          {/* 上中央：時間 */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
            <div className={`rounded-full px-4 py-1 border backdrop-blur flex items-center gap-2 text-xs sm:text-sm font-bold ${night ? 'bg-indigo-950/80 border-indigo-300/50' : 'bg-amber-950/60 border-amber-200/40'}`}>
              <span>{night ? '🌙' : hud.phase === '夕方' ? '🌇' : '☀️'} {hud.day}日目 {hud.phase}</span>
              <span className={night ? 'text-indigo-200' : 'text-amber-100'}>{hud.phaseSub}</span>
              <span className="tabular-nums bg-black/40 rounded px-1.5">{fmt(hud.left)}</span>
            </div>
            <div className="flex gap-2 text-[11px] sm:text-xs">
              <span className="rounded-full bg-black/55 px-3 py-0.5 border border-white/15">残り <b className="text-yellow-300 text-sm">{hud.teamsLeft}</b>/17 チーム</span>
              <span className="rounded-full bg-black/55 px-3 py-0.5 border border-white/15">💰 <b className="text-fuchsia-300 text-sm tabular-nums">{hud.n}</b> N</span>
            </div>
            {hud.banner && <div key={hud.banner.id} className={`banner-in mt-2 max-w-[86vw] text-center rounded-xl px-5 py-2 font-black text-sm sm:text-lg shadow-xl border ${hud.banner.kind === 'warn' ? 'bg-red-600/90 border-red-200' : hud.banner.kind === 'night' ? 'bg-indigo-700/90 border-indigo-200' : hud.banner.kind === 'bad' ? 'bg-rose-800/90 border-rose-300' : 'bg-slate-900/85 border-white/30'}`}>{hud.banner.text}</div>}
          </div>
          {/* 右上：ミニマップ */}
          <div className="absolute top-2 right-2 flex flex-col items-end gap-1.5">
            <canvas ref={mini} width={180} height={180} className="w-[120px] h-[120px] sm:w-[170px] sm:h-[170px] rounded-full border-2 border-white/40 bg-black/50 shadow-xl" />
            <div className="w-[190px] sm:w-[240px] space-y-1">{hud.log.map((l: any, i: number) => <div key={i} className={`text-[10px] sm:text-xs px-2 py-0.5 rounded bg-black/55 border-l-2 ${l.kind === 'good' ? 'border-emerald-400' : l.kind === 'bad' ? 'border-rose-400' : 'border-white/40'}`}>{l.text}</div>)}</div>
          </div>
          {/* 十字 */}
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-6 h-6 opacity-70"><div className="absolute inset-0 rounded-full border border-white/70" /><div className="absolute left-1/2 top-1/2 w-1 h-1 -ml-0.5 -mt-0.5 rounded-full bg-white" /></div>
          {hud.grace && <div className="absolute top-1/3 left-1/2 -translate-x-1/2 text-4xl sm:text-6xl font-black text-white drop-shadow-[0_4px_0_rgba(0,0,0,.6)] pop">READY…</div>}
          {/* 下部：アイテム */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-end gap-1.5 pointer-events-auto" style={touch ? { bottom: 8 } : {}}>
            <button onClick={() => (window as any).__toggleShop()} className={`h-12 sm:h-14 px-3 rounded-xl font-black text-xs sm:text-sm border-2 flex flex-col items-center justify-center ${hud.canShop ? 'bg-emerald-500 border-emerald-200 animate-pulse' : 'bg-slate-700/80 border-slate-400/50 text-white/70'}`}>
              <span>Nショップ</span><span className="text-[9px] font-normal">{touch ? '' : '[B] '}{hud.canShop ? '開ける' : '近づく/夜'}</span>
            </button>
            {!touch || true ? ITEMS.map((it, i) => (
              <button key={it.id} onClick={() => gameRef.current?.useItem(it.id)} className={`relative w-10 h-12 sm:w-12 sm:h-14 rounded-lg border flex flex-col items-center justify-center ${hud.inv[it.id] > 0 ? 'bg-black/65 border-white/50' : 'bg-black/30 border-white/15 opacity-50'}`} title={it.name}>
                <span className="text-lg sm:text-xl leading-none">{it.icon}</span>
                <span className="text-[9px] tabular-nums">×{hud.inv[it.id] || 0}</span>
                {!touch && <span className="absolute -top-1 -left-1 text-[9px] bg-white text-slate-900 rounded px-1 font-bold">{i + 1}</span>}
              </button>
            )) : null}
            <button onClick={() => gameRef.current?.setItemTargetToggle?.() || (gameRef.current && (gameRef.current.itemTarget = gameRef.current.itemTarget === 'self' ? 'partner' : 'self'))} className="h-12 sm:h-14 px-2 rounded-lg bg-black/55 border border-white/30 text-[10px] leading-tight">使用先<br /><b className="text-yellow-300">{hud.itemTarget === 'self' ? '操作中' : '相棒'}</b>{!touch && <div className="text-[8px] text-white/50">[T]</div>}</button>
          </div>
          {/* 必殺技 */}
          {!touch && <div className="absolute bottom-3 right-3 flex items-center gap-3">
            <div className="text-right text-xs"><div className="font-black text-sm text-rose-300">{hud.me.skill}</div><div className="text-white/60">[Q] / 右クリック</div></div>
            <SkillOrb hud={hud} />
          </div>}
          {!touch && help && <div className="absolute bottom-3 left-3 text-[11px] bg-black/55 rounded-lg px-3 py-2 leading-relaxed border border-white/15 pointer-events-auto">
            <div className="flex justify-between gap-6"><b>操作</b><button className="text-white/60" onClick={() => setHelp(false)}>×</button></div>
            WASD 移動 ／ マウス 視点 ／ クリック 攻撃<br />Space ジャンプ ／ Q 必殺技 ／ Tab 相棒と交代<br />B Nショップ ／ 1〜7 アイテム ／ T 使用先切替<br />矢印キーでも視点操作可（Esc 一時停止）
          </div>}
          {night && <div className="absolute bottom-20 left-1/2 -translate-x-1/2 text-[11px] sm:text-xs bg-indigo-900/75 border border-indigo-300/40 rounded-full px-4 py-1">🌙 夜は戦闘禁止！ ぬを壊してNポイントを稼ごう ／ 違反すると「ニ・ホンジン」の天罰</div>}
          {/* タッチ操作 */}
          {touch && <>
            <Joystick game={g} />
            <div className="absolute right-4 bottom-6 w-44 h-44">
              <TBtn game={g} name="atk" label="攻撃" cls="absolute right-0 bottom-0 w-20 h-20 bg-rose-500/70" />
              <TBtn game={g} name="skill" label="必殺" sub={hud.me.cd > 0 ? Math.ceil(hud.me.cd) + 's' : 'READY'} cls={`absolute right-[84px] bottom-3 w-16 h-16 ${hud.me.cd > 0 ? 'bg-slate-600/70' : 'bg-amber-500/80'}`} />
              <TBtn game={g} name="jump" label="跳" cls="absolute right-1 bottom-[88px] w-14 h-14 bg-sky-500/70" />
              <TBtn game={g} name="swap" label="交代" hold={false} cls="absolute right-[78px] bottom-[84px] w-12 h-12 bg-violet-500/70" />
            </div>
          </>}
        </div>
      )}
      {/* ショップ */}
      {shop && hud && <Shop hud={hud} game={g!} onClose={closeShop} />}
      {paused && !shop && !hud?.ended && (
        <div className="absolute inset-0 z-40 bg-black/65 flex flex-col items-center justify-center gap-3 pointer-events-auto" onClick={() => { gameRef.current?.resume(); setPaused(false); }}>
          <div className="text-4xl font-black">一時停止</div><div className="text-white/80">クリックで再開</div>
          <button onClick={(e) => { e.stopPropagation(); onExit(); }} className="mt-3 px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-sm">タイトルへ戻る</button>
        </div>
      )}
      {touch && hud && <button onClick={() => { const gm = gameRef.current; if (gm) { gm.paused = !gm.paused; setPaused(gm.paused); if (!gm.paused) gm.lastTs = performance.now(); } }} className="absolute top-[132px] right-2 w-9 h-9 rounded-full bg-black/55 border border-white/30 text-sm pointer-events-auto">Ⅱ</button>}
    </div>
  );
}

function Bar({ v, m, col, h = 'h-2.5' }: any) { return <div className={`w-full ${h} bg-white/15 rounded-full overflow-hidden my-1`}><div className={`h-full bg-gradient-to-r ${col} transition-[width] duration-150`} style={{ width: `${Math.max(0, (v / m) * 100)}%` }} /></div>; }

function SkillOrb({ hud }: any) {
  const r = hud.me.cd > 0 ? 1 - hud.me.cd / hud.me.cdMax : 1; const ready = hud.me.cd <= 0;
  return (
    <div className={`relative w-16 h-16 rounded-full border-4 flex items-center justify-center ${ready ? 'border-amber-300 shadow-[0_0_18px_rgba(255,200,60,.8)]' : 'border-white/30'} bg-black/60`} style={{ background: ready ? 'radial-gradient(circle,#ff8a3d,#c0245a)' : `conic-gradient(#ffb347 ${r * 360}deg, rgba(0,0,0,.65) 0deg)` }}>
      <span className="font-black text-sm">{ready ? 'Q' : Math.ceil(hud.me.cd)}</span>
      {hud.silenced && <span className="absolute -top-1 -right-1 text-lg">🤐</span>}
    </div>
  );
}

function LookPad({ game }: { game: Game | null }) {
  const last = useRef<any>({});
  return <div className="absolute inset-0 touch-none" style={{ pointerEvents: 'auto', zIndex: 1 }}
    onPointerDown={(e) => { const x = e.clientX; if (x < window.innerWidth * 0.3) return; last.current[e.pointerId] = [e.clientX, e.clientY]; (e.target as any).setPointerCapture(e.pointerId); }}
    onPointerMove={(e) => { const l = last.current[e.pointerId]; if (!l) return; game && game.look(e.clientX - l[0], e.clientY - l[1]); last.current[e.pointerId] = [e.clientX, e.clientY]; }}
    onPointerUp={(e) => { delete last.current[e.pointerId]; }} onPointerCancel={(e) => { delete last.current[e.pointerId]; }} />;
}

function Shop({ hud, game, onClose }: any) {
  const [, force] = useState(0);
  const buy = (id: string) => { game.buy(id); force((n) => n + 1); };
  const use = (id: string) => { game.useItem(id); force((n) => n + 1); };
  const g = game;
  return (
    <div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-3 pointer-events-auto">
      <div className="w-full max-w-2xl max-h-full overflow-y-auto scroll-thin rounded-2xl border-2 border-emerald-300/60 bg-gradient-to-b from-[#12382e] to-[#0c1f26] shadow-2xl pop">
        <div className="flex items-center gap-3 px-4 py-3 bg-emerald-600/80 sticky top-0">
          <div className="w-10 h-10 rounded-lg bg-white text-emerald-600 font-black text-2xl flex items-center justify-center">N</div>
          <div><div className="font-black text-lg">Nショップ</div><div className="text-[11px] text-emerald-100">ゲーム中の時間は止まっています</div></div>
          <div className="ml-auto text-right"><div className="text-[10px] text-emerald-100">所持Nポイント</div><div className="font-black text-xl tabular-nums">💰 {g.human.n}</div></div>
          <button onClick={onClose} className="ml-2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 font-bold">✕</button>
        </div>
        <div className="p-3 grid sm:grid-cols-2 gap-2">
          {ITEMS.map((it) => (
            <div key={it.id} className="rounded-xl bg-white/5 border border-white/10 p-2.5 flex items-center gap-3">
              <div className="text-3xl w-12 h-12 rounded-lg bg-black/30 flex items-center justify-center">{it.icon}</div>
              <div className="flex-1 min-w-0"><div className="font-bold text-sm">{it.name}</div><div className="text-[11px] text-white/70">{it.desc}</div><div className="text-[11px] text-emerald-300">所持 ×{g.inv[it.id] || 0}</div></div>
              <div className="flex flex-col gap-1 items-stretch">
                <button onClick={() => buy(it.id)} disabled={g.human.n < it.price} className={`px-3 py-1 rounded-lg text-xs font-black ${g.human.n >= it.price ? 'bg-yellow-400 text-slate-900 hover:bg-yellow-300' : 'bg-white/10 text-white/40'}`}>{it.price}N</button>
                <button onClick={() => use(it.id)} disabled={!(g.inv[it.id] > 0)} className={`px-3 py-1 rounded-lg text-[11px] ${g.inv[it.id] > 0 ? 'bg-sky-500 hover:bg-sky-400' : 'bg-white/10 text-white/30'}`}>使う</button>
              </div>
            </div>
          ))}
        </div>
        <div className="px-4 pb-3 flex items-center gap-3 text-xs text-white/80">
          <span>使用先:</span>
          <button onClick={() => { g.itemTarget = g.itemTarget === 'self' ? 'partner' : 'self'; force((n) => n + 1); }} className="px-3 py-1 rounded-full bg-white/15 font-bold">{g.itemTarget === 'self' ? '操作中のキャラ' : '相棒'}</button>
          <span className="ml-auto text-white/50">体力: {Math.ceil(g.active.hp)}/{g.active.maxHp}</span>
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg bg-emerald-500 font-black">買い物を終える</button>
        </div>
      </div>
    </div>
  );
}
