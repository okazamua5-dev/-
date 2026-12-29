// @ts-nocheck
import { useMemo, useState } from 'react';
import Select from './ui/Select';
import GameView from './ui/GameView';

function Skyline() {
  const b = useMemo(() => {
    const out: any[] = []; let x = 0; let s = 11;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    while (x < 1200) { const w = 24 + r() * 46, h = 50 + r() * 210; out.push({ x, w, h, win: Math.floor(r() * 3) }); x += w + 2; }
    return out;
  }, []);
  return (
    <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 left-0 w-full h-[46%]">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1858" /><stop offset="1" stopColor="#120b30" /></linearGradient></defs>
      {b.map((q, i) => (
        <g key={i}>
          <rect x={q.x} y={320 - q.h} width={q.w} height={q.h} fill="url(#bg)" />
          {Array.from({ length: Math.floor(q.h / 16) }).map((_, j) => Array.from({ length: Math.floor(q.w / 11) }).map((__, k) => ((i * 7 + j * 3 + k * 5) % 5 < 2 ? <rect key={j + '_' + k} x={q.x + 4 + k * 11} y={320 - q.h + 6 + j * 16} width="5" height="7" fill={(i + j + k) % 4 === 0 ? '#ffe9a0' : '#ffd070'} opacity=".85" /> : null)))}
        </g>
      ))}
      {/* 東京タワー */}
      <g transform="translate(940,0)"><polygon points="0,320 20,320 15,200 10,130 8,130 5,200" fill="#ff5a2a" transform="translate(-10,0)" /><rect x="-10" y="196" width="20" height="6" fill="#fff" /><rect x="-5" y="130" width="10" height="5" fill="#ff5a2a" /><rect x="-0.8" y="70" width="1.6" height="62" fill="#ff5a2a" /><circle cx="0" cy="68" r="2.5" fill="#ff3030" /></g>
      {/* 都庁 */}
      <g transform="translate(260,0)"><rect x="-30" y="150" width="60" height="170" fill="#251650" /><rect x="-28" y="70" width="24" height="90" fill="#2a1a58" /><rect x="4" y="70" width="24" height="90" fill="#2a1a58" /><rect x="-24" y="56" width="16" height="16" fill="#2a1a58" /><rect x="8" y="56" width="16" height="16" fill="#2a1a58" /></g>
    </svg>
  );
}

function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-3" onClick={onClose}>
      <div className="max-w-3xl max-h-full overflow-y-auto scroll-thin rounded-2xl neon-card p-4 sm:p-6 pop" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-xl sm:text-2xl font-black mb-2">あそびかた</h3>
        <ul className="text-sm space-y-1.5 text-white/90 leading-relaxed list-disc pl-5">
          <li><b>2人1組×17チーム（34人）</b>のバトルロイヤル。好きな2人でチームを作り、他の16チームを全部倒して最後の1チームになれば優勝！ 相手チームは毎回ランダム編成です。</li>
          <li>1人をあなたが操作し、相棒はAIが動かします。ボタン1つで<b>操作キャラを交代</b>できます。操作キャラがやられても相棒が生きていれば続行。<b>2人ともやられたら敗北</b>です。</li>
          <li>エリアが狭くなることはありません。街の隅から隅まで自由に動けます。<b>蘇生もありません</b>（HP0はその場で脱落）。</li>
          <li>街の「<b>ぬ</b>」を壊すと<b>Nポイント</b>が手に入ります。<b>Nショップ</b>で回復アイテムやパワーアップ道具を買えます（店に近づくか、夜に開けます）。</li>
          <li><b>昼</b>は戦闘OK。<b>夜は戦闘禁止</b>：攻撃してもダメージは入らず、無理に殴ると運営「ニ・ホンジン」の警告→罰（天罰ダメージ・Nポイント没収）。夜はぬ集め・買い物・位置取りの時間です。</li>
          <li>各キャラは<b>攻撃力・防御力・機動力・思考力・土地勘</b>の5ステータスと、固有の<b>特性</b>（自動発動）・<b>必殺技</b>（Qキー）を持ちます。土地勘が高いほどミニマップの探知範囲が広くなります。</li>
          <li>東京タワー・都庁・渋谷スクランブル・雷門・秋葉原・東京駅・銭湯・工事現場などの立体的な街で、路地裏や歩道橋、屋上、お店の通り抜けも使って戦おう。壁や建物は攻撃から身を隠すのにも使えます。</li>
        </ul>
        <div className="mt-3 grid sm:grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-white/5 p-2"><b>PC</b><br />WASD移動 / マウス視点 / 左クリック攻撃 / Q・右クリック必殺技 / Space ジャンプ / Tab 交代 / B ショップ / 1〜7 アイテム / T 使用先 / 矢印キーで視点</div>
          <div className="rounded-lg bg-white/5 p-2"><b>スマホ</b><br />左スティック移動 / 右画面ドラッグで視点 / 右下のボタンで攻撃・必殺・ジャンプ・交代 / 下のバーでショップとアイテム</div>
        </div>
        <div className="mt-3 text-[10px] text-white/50">「ぬ」の字形データ: KanjiVG (c) Ulrich Apel, CC BY-SA 3.0 / kanjivg.tagaini.net</div>
        <button onClick={onClose} className="mt-3 px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 font-black">とじる</button>
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<'title' | 'select' | 'game' | 'result'>('title');
  const [team, setTeam] = useState<string[]>([]); const [res, setRes] = useState<any>(null); const [how, setHow] = useState(false); const [run, setRun] = useState(0);
  return (
    <div className="relative h-full w-full overflow-hidden">
      {screen === 'title' && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#150d3a] via-[#3b1a6a] to-[#ff6a9a] flex flex-col items-center justify-center overflow-hidden">
          <div className="absolute inset-0 stars opacity-70" />
          <div className="absolute top-8 right-12 w-24 h-24 rounded-full bg-[#fff6d0] shadow-[0_0_60px_20px_rgba(255,240,180,.5)] opacity-90" />
          <Skyline />
          <div className="relative z-10 flex flex-col items-center px-4 text-center">
            <div className="text-[110px] sm:text-[170px] leading-none font-black nu-logo floaty select-none">ぬ</div>
            <div className="text-xs sm:text-sm tracking-[.35em] text-pink-200 mt-1">SHIN-TOKYO BATTLE ROYALE</div>
            <h1 className="text-3xl sm:text-6xl font-black mt-1 leading-tight drop-shadow-[0_4px_0_rgba(40,0,60,.7)]">新東京バトルロイヤル<span className="text-yellow-300">「ぬ」</span></h1>
            <p className="mt-3 text-sm sm:text-lg text-white/90 max-w-xl">34人・17チームが新東京に集結。昼は戦い、夜は稼ぐ。最後の1チームになれ！</p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button onClick={() => setScreen('select')} className="px-10 py-3.5 rounded-2xl text-xl font-black bg-gradient-to-r from-yellow-300 to-orange-500 text-slate-900 shadow-[0_6px_0_#9a3a00,0_12px_30px_rgba(255,120,0,.5)] hover:translate-y-0.5 transition">ゲームスタート</button>
              <button onClick={() => setHow(true)} className="px-8 py-3.5 rounded-2xl text-lg font-bold bg-white/15 border border-white/40 hover:bg-white/25">あそびかた</button>
            </div>
          </div>
          {how && <HowTo onClose={() => setHow(false)} />}
        </div>
      )}
      {screen === 'select' && <Select onBack={() => setScreen('title')} onStart={(ids) => { setTeam(ids); setRun((r) => r + 1); setScreen('game'); }} />}
      {screen === 'game' && <GameView key={run} team={team} onEnd={(r) => { setRes(r); setScreen('result'); }} onExit={() => setScreen('title')} />}
      {screen === 'result' && res && (
        <div className="absolute inset-0 flex items-center justify-center p-4 bg-gradient-to-b from-[#150d3a] to-[#3b1a6a]">
          <div className={`max-w-lg w-full rounded-3xl neon-card p-6 text-center pop border-2 ${res.win ? 'border-yellow-300' : 'border-rose-400'}`}>
            <div className={`text-5xl sm:text-6xl font-black ${res.win ? 'nu-logo' : 'text-rose-300'}`}>{res.win ? '優勝！！' : 'ゲームオーバー'}</div>
            <p className="mt-2 text-white/80">{res.win ? '新東京の頂点に立った！ 最後の1チームはあなたたちです。' : '2人ともリタイア…。蘇生はありません。もう一度挑戦しよう。'}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {[['チーム', res.members.join(' ＆ ')], ['生き残り', `${res.day}日目 / 残り${res.teamsLeft}チーム`], ['撃破数', res.kills + '人'], ['壊したぬ', res.nuBroken + '個'], ['稼いだN', res.earned + 'N'], ['ニ・ホンジンの警告', res.ni + '回'], ['プレイ時間', `${Math.floor(res.time / 60)}分${Math.floor(res.time % 60)}秒`]].map(([k, v]) => <div key={k} className="rounded-lg bg-white/5 p-2"><div className="text-[11px] text-white/60">{k}</div><div className="font-bold">{v}</div></div>)}
            </div>
            <div className="mt-5 flex gap-3 justify-center">
              <button onClick={() => setScreen('select')} className="px-6 py-2.5 rounded-xl font-black bg-gradient-to-r from-pink-500 to-orange-400">もう一度</button>
              <button onClick={() => setScreen('title')} className="px-6 py-2.5 rounded-xl font-bold bg-white/15">タイトルへ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
