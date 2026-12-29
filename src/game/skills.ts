// @ts-nocheck
// 34人ぶんの固有スキル（必殺技）
import * as THREE from 'three';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const SKILLS: Record<string, (g: any, f: any) => boolean> = {
  // 1 白泡
  shiro(g, f) {
    for (const e of g.foesNear(f, f.pos, 16)) g.status(e, 'defDown', 8, 0.3, f);
    f.bf.cdFast = { t: 8, v: 2.4 }; g.ring(f.pos, 0x9ad0ff, 14, 0.9); g.burst(f.pos.clone().setY(f.pos.y + 1.4), 0xbfe6ff, 30, 4, 3, 0.9); g.say(f, '思考解析！'); return true;
  },
  // 2 ゆうみ
  yuumi(g, f) {
    const d = g.aimDir(f, 16); f.yaw = Math.atan2(d.x, d.z);
    f.dash = { dir: d.clone().setY(0).normalize(), speed: 24, t: 0, dur: 0.62, w: 2.4, hit: new Set(), onHit: (e) => g.hurt(f, e, 1.9, { kind: 'skill', kb: 7, kbUp: 3 }), onEnd: () => { g.aoe(f, f.pos, 4.2, 1.0, { kb: 6, kbUp: 3 }); g.ring(f.pos, 0xcfd8e0, 4.5, 0.4); } };
    g.say(f, 'ぜんぜん恥ずかしくなーい！'); return true;
  },
  // 3 響
  hibiki(g, f) {
    for (const m of [f, f.partner]) if (m && m.alive) { m.bf.shield = { t: 6, v: 45 + f.def.def * 0.6 }; g.heal(m, m.maxHp * 0.12); g.ring(m.pos, 0xffc27a, 2.2, 0.7); }
    g.say(f, '……守る。'); return true;
  },
  // 4 たま
  tama(g, f) {
    const near = g.fighters.some((e) => e.alive && e !== f && e.def.gender === 'f' && e.pos.distanceTo(f.pos) < 20);
    if (!near) { if (f.controlled) g.msg('近くに女の子がいない…にゃん', 'warn'); return false; }
    f.bf.mob150 = { t: 8, v: 150 }; g.ring(f.pos, 0xffb0d0, 3, 0.6); g.burst(f.pos.clone().setY(f.pos.y + 1.2), 0xff90c0, 26, 4, 3, 0.9); g.say(f, 'かわいい女の子だにゃん♪'); return true;
  },
  // 5 山本
  yamamoto(g, f) {
    const e = g.frontFoe(f, 4.8, 80); if (!e) { if (f.controlled) g.msg('目の前に相手がいない', 'warn'); return false; }
    g.hurt(f, e, 2.0, { kind: 'skill', kb: 10, kbUp: 3 }); g.status(e, 'stun', 2.6, 0, f); g.ring(e.pos, 0xffffff, 3, 0.4); g.burst(e.pos.clone().setY(e.pos.y + 1.4), 0xfff2a0, 20, 5, 2, 0.6); g.say(f, 'なんでやねん！'); g.shake(0.25); return true;
  },
  // 6 津森
  tsumori(g, f) {
    g.aoe(f, f.pos, 9.5, 3.4, { kb: 15, kbUp: 6, pierce: true });
    g.ring(f.pos, 0xffa060, 10, 0.6); g.ring(f.pos, 0xffffff, 6, 0.4); g.burst(f.pos, 0xffc080, 60, 9, 4, 0.9); g.shake(0.6); g.say(f, 'うおおおっ！'); g.sfx('boom'); return true;
  },
  // 7 結衣
  yui(g, f) {
    for (const m of [f, f.partner]) if (m && m.alive) { m.bf.atkUp = { t: 10, v: 1.3 }; m.bf.spdUp = { t: 10, v: 1.25 }; g.ring(m.pos, 0xff8aa0, 2.6, 0.7); g.burst(m.pos.clone().setY(m.pos.y + 1.2), 0xff8aa0, 22, 3, 3, 0.9); }
    g.say(f, 'ぜんぶ、いけるっ！ ファイトー！'); return true;
  },
  // 8 陽菜
  hina(g, f) {
    const p = f.partner;
    if (p && p.alive) { const o = V(Math.sin(p.yaw + 2), 0, Math.cos(p.yaw + 2)).multiplyScalar(1.6); g.ring(f.pos, 0xffffff, 2, 0.4); f.pos.copy(p.pos).add(o); f.vy = 0; g.ring(f.pos, 0xffffff, 2.5, 0.4); }
    else { const d = g.aimDir(f, 10); f.pos.addScaledVector(d.setY(0).normalize(), 6); g.world.collide(f.pos, 0.42, 1.7, 0.5); }
    f.chan = { t: 0, dur: 1.2, every: 0.2, next: 0, fn: () => { g.aoe(f, f.pos, 3.8, 0.75, { kb: 2.5, kbUp: 1 }); g.ring(f.pos, 0xffffff, 3.6, 0.25); } };
    g.say(f, '結衣先輩ーっ！'); return true;
  },
  // 9 レッド兄
  redA(g, f) {
    f.bf.henshin = { t: 8, v: 1.35 }; g.ring(f.pos, 0xff4030, 4, 0.7); g.burst(f.pos.clone().setY(f.pos.y + 1), 0xff6040, 40, 6, 4, 0.9); g.say(f, 'へんしーん！……したっ！'); return true;
  },
  // 10 レッド弟
  redB(g, f) {
    f.bf.poseGuard = { t: 3.2, v: 0.2 }; f.noAct = 3.2; f.poseT = 3.2; g.aoe(f, f.pos, 6, 1.2, { kb: 9, kbUp: 3 }); g.ring(f.pos, 0xffa030, 6, 0.5); g.say(f, '……ポーズ！'); return true;
  },
  // 11 もみじ
  momiji(g, f) {
    g.aoe(f, f.pos, 9, 1.4, { kb: 4, kbUp: 2, cone: 190, burn: [5, 4 + f.def.atk * 0.06] });
    const fw = g.fwd(f); for (let i = 0; i < 26; i++) g.burst(f.pos.clone().add(fw.clone().multiplyScalar(1.5 + i * 0.3)).setY(f.pos.y + 1), 0xd8f2ff, 3, 3, 3, 0.7);
    g.ring(f.pos.clone().addScaledVector(fw, 3), 0xffa860, 5, 0.5); g.say(f, '源泉スプラッシュ！'); return true;
  },
  // 12 こはく
  kohaku(g, f) {
    const p = f.pos.clone().addScaledVector(g.fwd(f), 3); g.zone({ kind: 'mist', pos: p, r: 6.5, t: 7, owner: f, color: 0xc8f2ff }); g.say(f, 'ふふーん、ぽかぽか〜'); return true;
  },
  // 13 菅野(すがの)
  sugano(g, f) {
    const e = g.frontFoe(f, 5, 70); if (!e) { if (f.controlled) g.msg('バットが届く相手がいない', 'warn'); return false; }
    g.hurt(f, e, 2.4, { kind: 'skill', kb: 26, kbUp: 7 }); g.ring(e.pos, 0xffffff, 3, 0.4); g.burst(e.pos.clone().setY(e.pos.y + 1.2), 0xffffff, 30, 8, 3, 0.7); g.say(f, 'エリートホームラン！'); g.shake(0.4); g.sfx('boom'); return true;
  },
  // 14 菅野(かんの)
  kanno(g, f) {
    const e = g.bestFoe(f, 16, 40); if (!e) { if (f.controlled) g.msg('狙える相手がいない', 'warn'); return false; }
    g.beam(f.pos.clone().setY(f.pos.y + 1.3), e.pos.clone().setY(e.pos.y + 1.2), 0xd8b878, 0.4, 0.12); g.hurt(f, e, 0.4, { kind: 'skill' });
    g.status(e, 'root', 4, 0, f); e.taped = 4 * 1.3; g.ring(e.pos, 0xd8b878, 1.8, 0.5); g.say(f, '職人ガムテ拘束。'); return true;
  },
  // 15 あやつぐ
  ayatsugu(g, f) {
    const p = f.pos.clone().addScaledVector(g.fwd(f), 5); g.zone({ kind: 'tape', pos: p, r: 5.2, t: 12, owner: f, color: 0x30d070 }); g.say(f, 'あ、固定しときますね……'); return true;
  },
  // 16 こうのすけ
  kounosuke(g, f) {
    const e = g.bestFoe(f, 13, 360); if (!e) { if (f.controlled) g.msg('近くに相手がいない', 'warn'); return false; }
    g.ring(f.pos, 0xe8e8e8, 1.5, 0.3);
    f.pos.copy(e.pos).addScaledVector(V(Math.sin(e.yaw), 0, Math.cos(e.yaw)), -1.1); f.yaw = e.yaw;
    g.hurt(f, e, 0.7, { kind: 'skill' }); g.status(e, 'down', 2.0, 0, f); g.status(e, 'root', 3.5, 0, f); g.ring(e.pos, 0xe8e8e8, 2, 0.4); g.say(f, 'すみません、すみません！'); return true;
  },
  // 17 ぽち
  pochi(g, f) {
    const e = g.bestFoe(f, 32, 50); if (!e) { if (f.controlled) g.msg('視界に敵がいない', 'warn'); return false; }
    g.status(e, 'defDown', 9, 0.4, f); e.st.mark = { t: 9, v: 1, src: f }; g.beam(f.pos.clone().setY(f.pos.y + 1.4), e.pos.clone().setY(e.pos.y + 1.3), 0x60e0ff, 0.6, 0.06); g.ring(e.pos, 0xff4060, 2.2, 0.9); g.say(f, 'みーつけた♡'); return true;
  },
  // 18 ウッキー
  ukki(g, f) {
    const fw = g.fwd(f), r = V(-fw.z, 0, fw.x);
    for (let i = 0; i < 7; i++) { const d = 2.5 + (i % 4) * 1.8, s = (i - 3) * 1.1; const p = f.pos.clone().addScaledVector(fw, d).addScaledVector(r, s); g.zone({ kind: 'banana', pos: p, r: 0.95, t: 25, owner: f, color: 0xffe040 }); }
    g.say(f, 'ウキッ！'); return true;
  },
  // 19 センシャイン
  senshain(g, f) {
    g.aoe(f, f.pos, 8.5, 1.6, { kb: 11, kbUp: 3 }); g.ring(f.pos, 0xffe070, 8.5, 0.6); g.ring(f.pos, 0xffffff, 5, 0.4); g.shake(0.5); g.say(f, 'ジャスティスッ！！！'); g.sfx('boom'); return true;
  },
  // 20 やすお
  yasuo(g, f) {
    f.bf.guard = { t: 5, v: 0.3 }; f.chan = { t: 0, dur: 5, every: 0.35, next: 0.1, fn: () => { const es = g.foesNear(f, f.pos, 1.9); for (const e of es) { g.hurt(f, e, 0.45, { kind: 'skill', kb: 6, kbUp: 1.5 }); g.ring(e.pos, 0xd8ff2a, 1.4, 0.25); } }, free: true };
    g.ring(f.pos, 0xd8ff2a, 2.4, 0.5); g.say(f, 'はいー！！'); return true;
  },
  // 21 水戸
  mito(g, f) {
    const d = g.aimDir(f, 40); g.shoot(f, d, { speed: 40, mul: 2.7, r: 0.55, shape: 'ink', color: 0xd01030, size: 0.34, life: 1.3, ignoreDef: true, kb: 5, kbUp: 2, home: 0.05, skill: true });
    f.yaw = Math.atan2(d.x, d.z); g.say(f, '不正解ですッ！'); return true;
  },
  // 22 チン毛んさい
  chin(g, f) {
    f.chan = { t: 0, dur: 3, every: 0.3, next: 0, fn: () => { g.aoe(f, f.pos, 4.5, 0.55, { kb: 2.5, kbUp: 1, burn: [4, 5] }); g.burst(f.pos.clone().setY(f.pos.y + 1.2), 0xff8030, 14, 6, 2, 0.6); g.ring(f.pos, 0xff7020, 4.2, 0.3); }, spin: 14, free: true };
    g.say(f, '火力全開アルッ！'); return true;
  },
  // 23 ガリスケ
  gari(g, f) {
    const p = f.partner; if (!p || !p.alive) { if (f.controlled) g.msg('分けてあげる相棒がいない', 'warn'); return false; }
    const cost = Math.min(f.maxHp * 0.12, f.hp - 1); f.hp -= cost; g.heal(p, p.maxHp * 0.3); p.bf.atkUp = { t: 10, v: 1.25 };
    g.ring(p.pos, 0xffe0a0, 2.4, 0.6); g.burst(p.pos.clone().setY(p.pos.y + 1.2), 0xffe0a0, 20, 3, 3, 0.9); g.say(f, 'お裾分け……'); return true;
  },
  // 24 若松
  wakamatsu(g, f) {
    for (const e of g.foesNear(f, f.pos, 12.5)) { g.status(e, 'confuse', 4, 0, f); g.status(e, 'silence', 8, 0, f); g.say(e, '？？？'); }
    g.ring(f.pos, 0xd0a0ff, 12.5, 0.8); g.say(f, 'わからん。わからん。わからん。'); return true;
  },
  // 25 エリーゼ
  elise(g, f) {
    let n = 0;
    f.chan = { t: 0, dur: 4, every: 0.04, next: 0, fn: () => { const d = g.aimDir(f, 40, true); d.x += (Math.random() - 0.5) * 0.1; d.y += (Math.random() - 0.5) * 0.05; d.z += (Math.random() - 0.5) * 0.1; d.normalize(); g.shoot(f, d, { speed: 38, mul: 0.3, r: 0.3, shape: 'wafer', color: 0xf0d090, size: 0.14, life: 1.0, skill: true, kb: 0.5 }); n++; f.yaw = Math.atan2(d.x, d.z); }, aim: true, slow: 0.45, free: true };
    g.say(f, '終焉の100本連射！'); void n; return true;
  },
  // 26 ピリオド
  period(g, f) {
    f.bf.umbrella = { t: 1.8, v: 0.1 }; f.noAct = 1.8; f.poseT = 1.8; f.afterUmbrella = true; g.ring(f.pos, 0x8a60c0, 2, 0.5); g.say(f, 'や、闇の傘……！'); return true;
  },
  // 27 バカ
  baka(g, f) {
    const d = g.aimDir(f, 22); f.yaw = Math.atan2(d.x, d.z);
    f.dash = { dir: d.clone().setY(0).normalize(), speed: 28, t: 0, dur: 0.8, w: 2.6, hit: new Set(), crash: true, onHit: (e) => g.hurt(f, e, 1.7, { kind: 'skill', kb: 11, kbUp: 5 }), onEnd: () => {} };
    g.say(f, 'うおー！'); return true;
  },
  // 28 ゴミ
  gomi(g, f) {
    f.bf.stealth = { t: 6, v: 1 }; f.bf.spdUp = { t: 6, v: 1.3 }; g.burst(f.pos.clone().setY(f.pos.y + 1), 0x8a8a90, 20, 3, 2, 0.8); g.say(f, '……(ゴミ箱の中)'); return true;
  },
  // 29 ゆりね
  yurine(g, f) {
    const es = g.foesNear(f, f.pos, 7.5, 100, g.fwd(f)); if (!es.length) { if (f.controlled) g.msg('目の前に敵がいない', 'warn'); return false; }
    for (const e of es) { g.hurt(f, e, 0.4, { kind: 'skill' }); g.status(e, 'blind', 3.5, 0, f); g.status(e, 'stun', 1.6, 0, f); g.say(e, 'まぶしっ！'); }
    g.ring(f.pos.clone().addScaledVector(g.fwd(f), 2), 0xffffff, 6, 0.4); g.flash(f.pos); g.say(f, 'ざぁ～こ♡ ざぁ～こ♡'); return true;
  },
  // 30 すず
  suzu(g, f) {
    f.chan = { t: 0, dur: 2.6, every: 0.17, next: 0, fn: () => { g.aoe(f, f.pos, 4.4, 0.4, { kb: 1.4, kbUp: 0.5 }); g.ring(f.pos, 0xff5050, 4.2, 0.2); }, spin: 18, free: true };
    g.say(f, '風紀を乱す者は許しません！'); return true;
  },
  // 31 夢愛
  yumea(g, f) {
    const d = g.aimDir(f, 32); f.yaw = Math.atan2(d.x, d.z); const o = f.pos.clone().setY(f.pos.y + 1.4);
    const end = o.clone().addScaledVector(d, 32); g.beam(o, end, 0xfffbd0, 0.5, 0.45);
    for (const e of g.foes(f)) { const rel = e.pos.clone().sub(f.pos); const t = rel.dot(d.clone().setY(0).normalize()); if (t < 0 || t > 32) continue; const perp = rel.clone().sub(d.clone().setY(0).normalize().multiplyScalar(t)).setY(0).length(); if (perp < 1.8) { g.hurt(f, e, 1.4, { kind: 'skill', kb: 3 }); g.status(e, 'blind', 3, 0, f); } }
    for (const k of Object.keys(f.bf)) if (!['cdFast', 'stealth'].includes(k)) f.bf[k].t += 6;
    g.say(f, 'ほらほら見てー！ 視聴者さん！'); g.flash(f.pos); return true;
  },
  // 32 姫奈
  himena(g, f) {
    f.bf.reflect = { t: 5, v: 1 }; g.ring(f.pos, 0xfff0b0, 2.5, 0.5); g.say(f, 'レフ板、入りまーす！'); return true;
  },
  // 33 和歌子
  wakako(g, f) {
    for (const e of g.foesNear(f, f.pos, 12.5)) { g.status(e, 'atkDown', 8, 0.4, f); g.status(e, 'slow', 6, 0.4, f); }
    g.ring(f.pos, 0xc060ff, 12.5, 0.9); g.ring(f.pos, 0x6a2a8a, 8, 0.7); g.burst(f.pos.clone().setY(f.pos.y + 1.4), 0xc060ff, 40, 5, 2, 1.0); g.say(f, 'ほら、話してごらんなさい。'); return true;
  },
  // 34 村山
  murayama(g, f) {
    for (const m of [f, f.partner]) if (m && m.alive) { g.heal(m, m.maxHp * 0.38); g.cleanse(m); g.ring(m.pos, 0xffffff, 2.4, 0.6); g.burst(m.pos.clone().setY(m.pos.y + 1.2), 0xffffff, 26, 2.5, 3, 1.0); }
    g.say(f, '……お待たせしました。'); return true;
  },
};
