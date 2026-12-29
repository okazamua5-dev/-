// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, TYPE_LABEL } from '../game/data';
import { Previewer } from '../game/preview';

const TYPE_COL: any = { melee: 'bg-rose-500/90', mid: 'bg-amber-500/90', ranged: 'bg-sky-500/90' };
const STAT_NAMES = [['atk', '攻撃力', 'bg-rose-400'], ['def', '防御力', 'bg-sky-400'], ['mob', '機動力', 'bg-emerald-400'], ['think', '思考力', 'bg-violet-400'], ['land', '土地勘', 'bg-amber-400']];

export default function Select({ onStart, onBack }: { onStart: (ids: string[]) => void; onBack: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [focus, setFocus] = useState<string>(CHARS[0].id);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<string>('all');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pv = useRef<any>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const c = canvasRef.current!; const p = new Previewer(c); pv.current = p;
    let i = 0;
    const step = () => {
      if (!alive.current) return;
      if (i >= CHARS.length) { p.set(CHARS.find((x) => x.id === focusRef.current)!); p.start(); return; }
      const def = CHARS[i++];
      try { const url = p.thumb(def); setThumbs((t) => ({ ...t, [def.id]: url })); } catch (e) { console.error(e); }
      setTimeout(step, 4);
    };
    setTimeout(step, 30);
    return () => { alive.current = false; p.dispose(); };
  }, []);
  const focusRef = useRef(focus); focusRef.current = focus;
  useEffect(() => { const p = pv.current; if (p && p.running) p.set(CHARS.find((x) => x.id === focus)!); }, [focus]);

  const def = CHARS.find((c) => c.id === focus)!;
  const toggle = (id: string) => {
    setFocus(id);
    setPicked((pk) => (pk.includes(id) ? pk.filter((x) => x !== id) : pk.length >= 2 ? [pk[1], id] : [...pk, id]));
  };
  const random = () => { const a = [...CHARS].sort(() => Math.random() - 0.5).slice(0, 2).map((c) => c.id); setPicked(a); setFocus(a[0]); };
  const list = useMemo(() => CHARS.filter((c) => filter === 'all' || c.type === filter), [filter]);

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-[#12143a] via-[#1a1650] to-[#2a1550] text-white">
      <div className="flex items-center gap-3 px-3 py-2 border-b border-white/10 shrink-0">
        <button onClick={onBack} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sm">← 戻る</button>
        <h2 className="text-lg sm:text-2xl font-black tracking-wide">チームを選ぼう <span className="text-sm font-normal text-white/70 ml-2">34人から好きな2人（相棒はAIが動かします）</span></h2>
        <div className="ml-auto flex gap-1 text-xs sm:text-sm">
          {[['all', '全員'], ['melee', '近距離'], ['mid', '中距離'], ['ranged', '遠距離']].map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`px-2.5 py-1 rounded-full border ${filter === k ? 'bg-white text-slate-900 border-white' : 'border-white/30 text-white/80 hover:bg-white/10'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <div className="md:flex-1 min-h-0 overflow-y-auto scroll-thin p-2 sm:p-3 order-2 md:order-1">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2">
            {list.map((c) => {
              const idx = picked.indexOf(c.id); const on = idx >= 0;
              return (
                <button key={c.id} onClick={() => toggle(c.id)} className={`relative rounded-xl overflow-hidden text-left transition-transform active:scale-95 hover:-translate-y-0.5 neon-card ${on ? 'ring-4 ring-yellow-300 shadow-[0_0_24px_rgba(255,230,80,.55)]' : focus === c.id ? 'ring-2 ring-cyan-300' : ''}`}>
                  <div className="aspect-[150/190] bg-gradient-to-b from-[#3a3f8a]/60 to-[#1a1c44]/80 flex items-center justify-center">
                    {thumbs[c.id] ? <img src={thumbs[c.id]} alt={c.name} className="w-full h-full object-contain" draggable={false} /> : <div className="text-3xl opacity-40 animate-pulse">ぬ</div>}
                  </div>
                  <div className="px-1.5 py-1 bg-black/45">
                    <div className="text-[11px] sm:text-xs font-bold leading-tight truncate">{c.name}</div>
                    <div className="text-[9px] sm:text-[10px] text-white/60 truncate">{c.team}</div>
                  </div>
                  <span className={`absolute top-1 left-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${TYPE_COL[c.type]}`}>{TYPE_LABEL[c.type]}</span>
                  {on && <span className="absolute top-1 right-1 w-6 h-6 rounded-full bg-yellow-300 text-slate-900 font-black text-sm flex items-center justify-center pop">{idx + 1}</span>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="md:w-[340px] lg:w-[430px] xl:w-[480px] shrink-0 border-l border-white/10 bg-black/25 flex flex-col order-1 md:order-2 max-h-[46vh] md:max-h-none overflow-y-auto scroll-thin">
          <div className="flex md:block">
            <div className="relative w-[38%] md:w-full shrink-0 bg-gradient-to-b from-[#3b4aa0]/40 to-transparent">
              <canvas ref={canvasRef} width={320} height={380} className="w-full h-auto max-h-[300px] md:max-h-[300px] object-contain mx-auto" />
              <div className="absolute bottom-1 left-2 text-[10px] text-white/60">キャラクターをドラッグ不要・自動で回転</div>
            </div>
            <div className="p-3 flex-1 min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3 className="text-xl sm:text-2xl font-black">{def.name}</h3>
                <span className="text-xs text-white/60">{def.kana}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 my-1 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white/10">{def.team}</span>
                <span className={`px-2 py-0.5 rounded font-bold ${TYPE_COL[def.type]}`}>{TYPE_LABEL[def.type]}</span>
                <span className="px-2 py-0.5 rounded bg-white/10">{def.gender === 'f' ? '女' : '男'}{def.age ? `・${def.age}歳` : ''}・{def.cm}cm</span>
              </div>
              <div className="space-y-1 my-2">
                {STAT_NAMES.map(([k, n, col]) => (
                  <div key={k} className="flex items-center gap-2 text-xs">
                    <span className="w-14 text-white/80">{n}</span>
                    <div className="flex-1 h-2.5 bg-white/10 rounded-full overflow-hidden"><div className={`${col} h-full rounded-full`} style={{ width: `${def[k]}%` }} /></div>
                    <span className="w-7 text-right font-bold tabular-nums">{def[k]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="px-3 pb-3 space-y-2 text-xs sm:text-[13px]">
            <p className="text-white/80 leading-relaxed">{def.desc}</p>
            <div className="rounded-lg bg-white/5 p-2"><span className="text-[11px] text-white/60">武器</span> <b>{def.weaponName}</b></div>
            <div className="rounded-lg bg-emerald-400/10 border border-emerald-300/20 p-2"><div className="text-[11px] text-emerald-300 font-bold">特性「{def.traitName}」</div><div className="leading-relaxed">{def.traitDesc}</div></div>
            <div className="rounded-lg bg-rose-400/10 border border-rose-300/20 p-2"><div className="text-[11px] text-rose-300 font-bold">必殺技「{def.skillName}」</div><div className="leading-relaxed">{def.skillDesc}</div></div>
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-white/10 bg-black/40 px-3 py-2 flex items-center gap-2 sm:gap-4">
        <div className="flex gap-2">
          {[0, 1].map((i) => { const id = picked[i]; const c = CHARS.find((x) => x.id === id); return (
            <button key={i} onClick={() => id && setPicked(picked.filter((x) => x !== id))} className={`w-24 sm:w-40 h-12 rounded-xl border flex items-center gap-2 px-1.5 text-left ${c ? 'border-yellow-300/70 bg-yellow-300/10' : 'border-dashed border-white/25 text-white/40'}`}>
              {c ? <><img src={thumbs[c.id]} className="h-10 w-8 object-contain" alt="" /><span className="text-[11px] sm:text-xs font-bold leading-tight">{i === 0 ? '操作 ' : '相棒 '}<br className="sm:hidden" />{c.name}</span></> : <span className="text-xs mx-auto">{i === 0 ? '1人目' : '2人目'}</span>}
            </button>); })}
        </div>
        <button onClick={random} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm">🎲 ランダム</button>
        <button disabled={picked.length < 2} onClick={() => onStart(picked)} className={`ml-auto px-5 sm:px-8 py-2.5 rounded-2xl font-black text-sm sm:text-lg shadow-lg transition ${picked.length < 2 ? 'bg-white/10 text-white/40' : 'bg-gradient-to-r from-pink-500 to-orange-400 hover:scale-105 text-white shadow-pink-500/40'}`}>
          {picked.length < 2 ? `あと${2 - picked.length}人選ぶ` : '出撃！'}
        </button>
      </div>
    </div>
  );
}
