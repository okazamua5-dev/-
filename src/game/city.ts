import * as THREE from 'three';
import { flushProps, queueBuilding, buildingSize } from './glbprops';
import { buildingKeys, getBuildingAsset } from './assets';
import { Builder, World } from './builder';
import { solid, tmat, signMat, glassMat, labelMat } from './textures';
import { RNG, smooth } from './util';
import { Fr, building, konbini, pencil, zakkyo, lshape, danchi, shopSmall, flight, FH } from './buildings';
import { tree, bench, trashBin, lampPost, trafficLight, powerPole, wire, vending, car, guardrail, plant } from './deco';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 街の半径（m）。外周フェンスは EXT-2 */
const EXT = 320;
const RCS = [-240, -160, -80, 0, 80, 160, 240];
const BCS = [-280, -200, -120, -40, 40, 120, 200, 280];
const BMAX = BCS[BCS.length - 1];
const RW = 8,
  SW = 3.5;
// 丘は自分のブロック（±28.5m）の内側に収める。はみ出すと道路や歩道に芝が盛り上がる
const HILL = { x: 120, z: -120, r0: 12, r1: 26.5, h: 11 };
const RIVER_Z = 120;
/** 他のモジュール（AI・ミニマップ）用のレイアウト情報 */
export const CITY = { EXT, RCS, BCS, RW, RIVER_Z, HILL };
/** 公園ブロックの中心 */
const PARKS: [number, number][] = [
  [120, 40],
  [-200, -120],
  [280, -200],
  [-280, 200],
];
/** 新エリアの特別ブロック */
const STATION = '40,-280';
const SCHOOL = '-280,-40';
const STADIUM = '200,280';

export function hAt(x: number, z: number) {
  const r = Math.hypot(x - HILL.x, z - HILL.z);
  let h = HILL.h * smooth(HILL.r1, HILL.r0, r);
  const d = Math.abs(z - RIVER_Z);
  h += -3 * (1 - smooth(14, 20, d));
  return h;
}

const blockRange = (c: number): [number, number] => [c <= -BMAX ? -EXT : c - 28.5, c >= BMAX ? EXT : c + 28.5];

function groundTexture(rng: RNG): THREE.CanvasTexture {
  const S = 4096;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const k = S / (EXT * 2);
  const R = (x0: number, z0: number, x1: number, z1: number, col: string) => {
    g.fillStyle = col;
    g.fillRect((x0 + EXT) * k, (z0 + EXT) * k, (x1 - x0) * k, (z1 - z0) * k);
  };
  R(-EXT, -EXT, EXT, EXT, '#8d8a82');
  const speck = (x0: number, z0: number, x1: number, z1: number, n: number, dark: boolean) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = dark ? `rgba(0,0,0,${rng.range(0.03, 0.14)})` : `rgba(255,255,255,${rng.range(0.02, 0.09)})`;
      const s = rng.range(1, 4);
      g.fillRect((rng.range(x0, x1) + EXT) * k, (rng.range(z0, z1) + EXT) * k, s, s);
    }
  };
  speck(-EXT, -EXT, EXT, EXT, 90000, true);
  // 道路
  for (const rc of RCS) {
    R(rc - RW, -EXT, rc + RW, EXT, '#393b3f');
    R(-EXT, rc - RW, EXT, rc + RW, '#393b3f');
  }
  for (const rc of RCS) {
    speck(rc - RW, -EXT, rc + RW, EXT, 50000, true);
    speck(rc - RW, -EXT, rc + RW, EXT, 15000, false);
    speck(-EXT, rc - RW, EXT, rc + RW, 50000, true);
    speck(-EXT, rc - RW, EXT, rc + RW, 15000, false);
    // タイヤ痕・補修跡
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(20,20,22,${rng.range(0.15, 0.35)})`;
      const px = rc + rng.pick([-5.5, -2.5, 2.5, 5.5]);
      const pz = rng.range(-EXT, EXT);
      g.fillRect((px + EXT) * k, (pz + EXT) * k, 0.5 * k, rng.range(8, 30) * k);
      g.fillRect((pz + EXT) * k, (px + EXT) * k, rng.range(8, 30) * k, 0.5 * k);
    }
    for (let i = 0; i < 24; i++) {
      g.fillStyle = `rgba(${rng.pick([20, 70])},${rng.pick([20, 70])},${rng.pick([22, 72])},0.45)`;
      g.fillRect((rc + rng.range(-7, 7) + EXT) * k, (rng.range(-EXT + 10, EXT - 10) + EXT) * k, rng.range(1, 3) * k, rng.range(1, 4) * k);
    }
  }
  // 公園・丘の芝
  const grass = (x0: number, z0: number, x1: number, z1: number) => {
    R(x0, z0, x1, z1, '#5f8c3c');
    for (let i = 0; i < Math.min(60000, (x1 - x0) * (z1 - z0) * 8); i++) {
      g.fillStyle = `rgba(${rng.int(40, 110)},${rng.int(110, 170)},${rng.int(30, 70)},0.35)`;
      g.fillRect((rng.range(x0, x1) + EXT) * k, (rng.range(z0, z1) + EXT) * k, 2, 3);
    }
  };
  // 公園ブロック（歩道の内側まで）
  for (const [px, pz] of PARKS) grass(px - 32, pz - 32, px + 32, pz + 32);
  // 川
  R(-EXT, 88, EXT, 152, '#a8a294');
  R(-EXT, 100, EXT, 140, '#77786f');
  R(-EXT, 106, EXT, 134, '#867653');
  speck(-EXT, 106, EXT, 134, 80000, true);
  // 河川敷の縁
  R(-EXT, 88, EXT, 100, '#a8a294');
  R(-EXT, 140, EXT, 152, '#a8a294');
  for (let i = 0; i < 400; i++) {
    g.strokeStyle = `rgba(110,100,80,${rng.range(0.1, 0.3)})`;
    g.beginPath();
    const x = rng.range(-EXT, EXT),
      z = rng.range(88, 152);
    g.moveTo((x + EXT) * k, (z + EXT) * k);
    g.lineTo((x + rng.range(-3, 3) + EXT) * k, (z + rng.range(-1, 1) + EXT) * k);
    g.stroke();
  }
  // 芝の河川敷 (川辺の一部)
  grass(-EXT + 4, 90, EXT - 4, 99);
  grass(-EXT + 4, 141, EXT - 4, 150);
  // 丘(芝) — ブロックの内側だけ
  grass(HILL.x - 28.5, HILL.z - 28.5, HILL.x + 28.5, HILL.z + 28.5);
  // 川へ降りる手前の道路を描き直す（以前は砂色で塗りつぶされて道路が途切れていた）
  for (const rc of RCS) {
    for (const [z0, z1] of [[88, 98], [142, 152]]) {
      R(rc - RW, z0, rc + RW, z1, '#393b3f');
      speck(rc - RW, z0, rc + RW, z1, 1500, true);
      speck(rc - RW, z0, rc + RW, z1, 500, false);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

const adCache: Record<number, THREE.MeshStandardMaterial> = {};
function adMat(i: number) {
  if (adCache[i]) return adCache[i];
  const texts = ['NEW TOKYO', '70%OFF 大セール', 'ティッシュ', '新作ゲーム', 'T-COIN'];
  const m = labelMat(512, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, ['#ff3a8a', '#2a6aff', '#ffb020', '#20d0a0', '#8a3aff'][i % 5]);
    gr.addColorStop(1, ['#ffb020', '#20e0ff', '#ff3a5a', '#2a3aff', '#ff3aa0'][i % 5]);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let k = 0; k < 8; k++) g.fillRect(k * 70, 0, 20, H);
    g.fillStyle = '#fff';
    g.font = '900 64px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#000';
    g.shadowBlur = 12;
    g.fillText(texts[i % 5], W / 2, H / 2);
  });
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveMap = m.map;
  m.emissiveIntensity = 1.1;
  adCache[i] = m;
  return m;
}

/** 地面に細かい凹凸ノイズを重ねる（近くで見たときのボケ・のっぺり感を解消） */
let detailTex: THREE.Texture | null = null;
function addDetail(mat: THREE.MeshStandardMaterial) {
  if (!detailTex) {
    const N = 256;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    const img = g.createImageData(N, N);
    const r = new RNG(77);
    for (let i = 0; i < N * N; i++) {
      const v = 128 + (r.range(-1, 1) + r.range(-1, 1)) * 34;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // 小石・ひび
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r.pick([40, 220])},${r.pick([40, 220])},${r.pick([40, 220])},${r.range(0.1, 0.3)})`;
      g.beginPath();
      g.arc(r.range(0, N), r.range(0, N), r.range(0.6, 2.2), 0, PI * 2);
      g.fill();
    }
    detailTex = new THREE.CanvasTexture(c);
    detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.anisotropy = 8;
  }
  const tex = detailTex;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWorldXZ;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;\nvarying vec2 vWorldXZ;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dA = texture2D(detailMap, vWorldXZ * 0.35).r;
        float dB = texture2D(detailMap, vWorldXZ * 0.061 + 0.37).r;
        diffuseColor.rgb *= 0.72 + 0.56 * mix(dA, dB, 0.35);`,
      );
  };
  mat.customProgramCacheKey = () => 'ground-detail';
}

let GLB_KEYS: string[] = [];
export function buildCity(): World {
  GLB_KEYS = buildingKeys();
  const rng = new RNG(5150);
  const w = new World();
  w.half = EXT - 2;
  w.terrain = hAt;
  const chunks: Builder[] = [];
  const glassChunks: Builder[] = [];
  const CH = 4;
  for (let i = 0; i < CH * CH; i++) {
    chunks.push(new Builder(w));
    glassChunks.push(new Builder(w));
  }
  const ci = (x: number, z: number) => Math.max(0, Math.min(CH - 1, Math.floor((x + EXT) / ((EXT * 2) / CH)))) * CH + Math.max(0, Math.min(CH - 1, Math.floor((z + EXT) / ((EXT * 2) / CH))));
  const B = (x: number, z: number) => chunks[ci(x, z)];
  const GB = (x: number, z: number) => glassChunks[ci(x, z)];
  const mkFr = (x: number, z: number, rot: number) => new Fr(B(x, z), GB(x, z), w, x, z, rot, rng);

  // ===== 地面 =====
  const geo = new THREE.PlaneGeometry(EXT * 2, EXT * 2, EXT, EXT);
  geo.rotateX(-PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  // 地面は少し奥に描く（polygonOffset）。白線・駐車場・橋の路面などの薄い板とチラつかないようにする
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(rng), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  addDetail(groundMat);
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  w.group.add(ground);
  // 外周フェンスの外側にも地面を敷く（端で地面が途切れて空が見えないように）
  {
    const outer = new THREE.Mesh(new THREE.RingGeometry(EXT - 1, 2400, 4, 6, PI / 4), new THREE.MeshStandardMaterial({ color: 0x77805f, roughness: 1, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
    outer.geometry.scale(Math.SQRT2, Math.SQRT2, 1);
    outer.rotation.x = -PI / 2;
    outer.position.y = -0.02;
    outer.receiveShadow = true;
    w.group.add(outer);
    // 遠景の低い山並み
    const hillM = new THREE.MeshStandardMaterial({ color: 0x5f7a5a, roughness: 1, flatShading: true });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2 + rng.range(-0.05, 0.05);
      const r = rng.range(700, 900);
      const m = new THREE.Mesh(new THREE.ConeGeometry(rng.range(90, 170), rng.range(40, 110), 7), hillM);
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.position.y = (m.geometry as THREE.ConeGeometry).parameters.height / 2 - 4;
      w.group.add(m);
    }
  }
  // 川の水面
  const wt = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(${rng.pick([40, 220])},${rng.pick([40, 220])},${rng.pick([40, 220])},0.4)`;
      g.lineWidth = rng.range(1, 3);
      g.beginPath();
      const x = rng.range(0, 128),
        y = rng.range(0, 128);
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 8, y + 3, x + 20, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(80, 6);
    return t;
  })();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2, 40), new THREE.MeshStandardMaterial({ color: 0x2c7f9a, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.82, bumpMap: wt, bumpScale: 1.5 }));
  water.rotation.x = -PI / 2;
  water.position.set(0, -1.4, RIVER_Z);
  w.group.add(water);
  w.water = { y: -1.4, test: (x, z) => Math.abs(z - RIVER_Z) < 20 && hAt(x, z) < -1.4 };
  w.animated.push((t) => {
    wt.offset.x = t * 0.02;
    wt.offset.y = Math.sin(t * 0.3) * 0.02;
  });

  const steel = () => solid(0x8c9298, 0.4, 0.8);
  const mark = solid(0xf0f0ea, 0.6);
  const yel = solid(0xe8c020, 0.6);
  // ===== 道路標示 =====
  const onRiver = (z: number) => z > 100 && z < 140;
  for (const rc of RCS) {
    for (let t = -EXT + 4; t < EXT - 4; t += 6) {
      const near = () => RCS.some((r) => Math.abs(t + 3 - r) < RW + 4.5);
      if (near()) continue;
      // N-S 道路 (x=rc)
      B(rc, t).bx(yel, rc - 0.25, 0.02, t, rc - 0.13, 0.03, t + 6);
      B(rc, t).bx(yel, rc + 0.13, 0.02, t, rc + 0.25, 0.03, t + 6);
      for (const dx of [-4, 4]) if ((t / 6) % 2 === 0) B(rc, t).bx(mark, rc + dx - 0.08, 0.02, t, rc + dx + 0.08, 0.03, t + 3);
      B(t, rc).bx(yel, t, 0.02, rc - 0.25, t + 6, 0.03, rc - 0.13);
      B(t, rc).bx(yel, t, 0.02, rc + 0.13, t + 6, 0.03, rc + 0.25);
      for (const dz of [-4, 4]) if ((t / 6) % 2 === 0) B(t, rc).bx(mark, t, 0.02, rc + dz - 0.08, t + 3, 0.03, rc + dz + 0.08);
      // 路側帯
      for (const s of [-1, 1]) {
        B(rc, t).bx(mark, rc + s * 7.6, 0.02, t, rc + s * 7.7, 0.03, t + 6);
        B(t, rc).bx(mark, t, 0.02, rc + s * 7.6, t + 6, 0.03, rc + s * 7.7);
      }
    }
  }
  // 横断歩道 + 信号 + マンホール
  for (const cx of RCS)
    for (const cz of RCS) {
      if (onRiver(cz)) continue;
      const cb = B(cx, cz);
      for (const s of [-1, 1]) {
        for (let i = -7; i <= 7; i++) {
          cb.bx(mark, cx + i * 1.05 - 0.28, 0.02, cz + s * 8.6, cx + i * 1.05 + 0.28, 0.03, cz + s * 11.4);
          cb.bx(mark, cx + s * 8.6, 0.02, cz + i * 1.05 - 0.28, cx + s * 11.4, 0.03, cz + i * 1.05 + 0.28);
        }
        cb.bx(mark, cx - 8, 0.02, cz + s * 12.4, cx, 0.03, cz + s * 12.6);
        cb.bx(mark, cx, 0.02, cz - s * 12.4 - 0.2, cx + 8, 0.03, cz - s * 12.4);
      }
      // 信号機
      for (const [sx, sz, ry] of [[1, 1, PI / 2], [-1, 1, PI], [1, -1, 0], [-1, -1, -PI / 2]] as number[][]) {
        trafficLight(cb, cx + sx * (RW + 1.2), 0.15, cz + sz * (RW + 1.2), ry + (sx * sz > 0 ? 0 : 0));
      }
      // マンホール
      cb.cyl(solid(0x55585c, 0.5, 0.8), cx + 3, 0.0, cz + 3, 0.38, 0.38, 0.04, 14);
      cb.cyl(solid(0x55585c, 0.5, 0.8), cx - 4.5, 0.0, cz - 2, 0.38, 0.38, 0.04, 14);
    }
  // スクランブル交差点 (対角線)
  {
    const cb = B(0, 0);
    for (const sgn of [-1, 1])
      for (let i = -9; i <= 9; i++) {
        const a = i * 1.0;
        cb.box(mark, a * 0.707 * sgn * 0 + a * 0.707, 0.025, a * 0.707 * sgn, 0.5, 0.02, 3.2, { ry: sgn * (PI / 4) });
        cb.box(mark, a * 0.707 + 0.7, 0.025, a * 0.707 * sgn - 0.7 * sgn, 0.5, 0.02, 3.2, { ry: sgn * (PI / 4) });
      }
  }
  // 追加マンホール
  for (let i = 0; i < 50; i++) {
    const rc = rng.pick(RCS),
      t = rng.range(-EXT + 10, EXT - 10);
    if (RCS.some((r) => Math.abs(t - r) < 14) || onRiver(t)) continue;
    const o = rng.pick([-5.5, 5.5, -2, 2]);
    const hz = rng.chance(0.5);
    const px = hz ? t : rc + o,
      pz = hz ? rc + o : t;
    if (onRiver(pz)) continue;
    B(px, pz).cyl(solid(0x55585c, 0.5, 0.8), px, 0.0, pz, 0.36, 0.36, 0.04, 14);
    B(px, pz).cyl(solid(0x3a3c40, 0.7), px, 0.03, pz, 0.28, 0.28, 0.012, 10);
  }

  // ===== 歩道(段差あり)・街路設備 =====
  const walk = tmat('sidewalk', 0.9, 0, 0xffffff);
  const curb = solid(0xc8c6c0, 0.8);
  const isRiver = (c: number) => c === 120;
  const isHill = (cx: number, cz: number) => cx === 120 && cz === -120;
  function sidewalkRing(cx: number, cz: number) {
    const [x0, x1] = blockRange(cx),
      [z0, z1] = blockRange(cz);
    const sb = B(cx, cz);
    const T: [number, number] = [4, 4];
    const east = cx < BMAX,
      west = cx > -BMAX,
      south = cz < BMAX,
      north = cz > -BMAX;
    if (north) sb.bx(walk, x0 - (west ? SW : 0), 0, z0 - SW, x1 + (east ? SW : 0), 0.15, z0, { solid: true, tile: T });
    if (south) sb.bx(walk, x0 - (west ? SW : 0), 0, z1, x1 + (east ? SW : 0), 0.15, z1 + SW, { solid: true, tile: T });
    if (west) sb.bx(walk, x0 - SW, 0, z0, x0, 0.15, z1, { solid: true, tile: T });
    if (east) sb.bx(walk, x1, 0, z0, x1 + SW, 0.15, z1, { solid: true, tile: T });
    // 縁石
    if (north) sb.bx(curb, x0 - SW, 0.0, z0 - SW - 0.12, x1 + SW, 0.15, z0 - SW);
    if (south) sb.bx(curb, x0 - SW, 0.0, z1 + SW, x1 + SW, 0.15, z1 + SW + 0.12);
    if (west) sb.bx(curb, x0 - SW - 0.12, 0.0, z0 - SW, x0 - SW, 0.15, z1 + SW);
    if (east) sb.bx(curb, x1 + SW, 0.0, z0 - SW, x1 + SW + 0.12, 0.15, z1 + SW);
    // 点字ブロック
    const tb = solid(0xe8c020, 0.7);
    if (north) sb.bx(tb, x0, 0.15, z0 - SW + 0.3, x1, 0.16, z0 - SW + 0.6);
    if (south) sb.bx(tb, x0, 0.15, z1 + SW - 0.6, x1, 0.16, z1 + SW - 0.3);
    // 街灯・街路樹・ゴミ箱・ベンチ・自販機
    const lineT = (a: number, b2: number, fn: (t: number) => void, step: number, off = 0) => {
      for (let t = a + off + 6; t < b2 - 3; t += step) fn(t);
    };
    if (north) {
      lineT(x0, x1, (t) => lampPost(sb, t, 0.15, z0 - SW + 0.5, 6.5, -PI / 2), 18, 0);
      lineT(x0, x1, (t) => tree(sb, t, 0.15, z0 - SW + 1.3, 0.8, rng.int(0, 3), rng), 12, 9);
    }
    if (south) {
      lineT(x0, x1, (t) => lampPost(sb, t, 0.15, z1 + SW - 0.5, 6.5, PI / 2), 18, 9);
      lineT(x0, x1, (t) => tree(sb, t, 0.15, z1 + SW - 1.3, 0.8, rng.int(0, 3), rng), 12, 3);
    }
    if (west) {
      lineT(z0, z1, (t) => lampPost(sb, x0 - SW + 0.5, 0.15, t, 6.5, 0), 18, 9);
      lineT(z0, z1, (t) => tree(sb, x0 - SW + 1.3, 0.15, t, 0.8, rng.int(0, 3), rng), 12, 0);
    }
    if (east) {
      lineT(z0, z1, (t) => lampPost(sb, x1 + SW - 0.5, 0.15, t, 6.5, PI), 18, 0);
      lineT(z0, z1, (t) => tree(sb, x1 + SW - 1.3, 0.15, t, 0.8, rng.int(0, 3), rng), 12, 6);
    }
    for (let i = 0; i < 3; i++) {
      const px = rng.range(x0 + 3, x1 - 3);
      if (north) trashBin(sb, px, 0.15, z0 - 0.6);
      if (south && rng.chance(0.6)) vending(sb, px + 4, 0.15, z1 + 0.9, PI, rng.int(0, 3));
    }
    // ガードレール(外側)
    if (north && rng.chance(0.5)) guardrail(sb, x0 + 5, z0 - SW - 0.05, x0 + 25, z0 - SW - 0.05, 0);
    // 路上駐車
    for (let t = x0; t < x1 - 5; t += 7) {
      if (rng.chance(0.18) && north) car(sb, t + 3, 0, z0 - SW - 2.2, rng.chance(0.5) ? 0 : PI, rng.pick([0xe8e8e8, 0x2a2a30, 0xc8302a, 0x2f5fa8, 0xb8bcc0, 0xf0d020, 0x3a8a5a]), rng.chance(0.2) ? 1 : 0);
    }
    for (let t = z0; t < z1 - 5; t += 7) {
      if (rng.chance(0.15) && east) car(sb, x1 + SW + 2.4, 0, t + 3, PI / 2 + (rng.chance(0.5) ? 0 : PI), rng.pick([0xe8e8e8, 0x2a2a30, 0xc8302a, 0x2f5fa8, 0xb8bcc0]), 0);
    }
    // 歩道上のアイテム/コイン
    for (let i = 0; i < 5; i++) {
      const px = rng.range(x0, x1);
      const pz = rng.pick([z0 - SW / 2, z1 + SW / 2]);
      if (pz > -EXT && pz < EXT) w.spawns.push({ x: px, y: 0.15, z: pz, kind: 'street' });
      w.coinSpots.push({ x: px + 1, y: 0.15, z: pz });
    }
    for (let i = 0; i < 3; i++) w.coinSpots.push({ x: rng.pick([x0 - SW / 2, x1 + SW / 2]), y: 0.15, z: rng.range(z0, z1) });
  }

  // ===== 電柱・電線 =====
  for (const rc of [-160, 80]) {
    const pts: THREE.Vector3[] = [];
    for (let t = -EXT + 12; t <= EXT - 12; t += 30) {
      if (RCS.some((r) => Math.abs(t - r) < 14) || (t > 90 && t < 150)) continue;
      const x = rc + RW + 2.2;
      powerPole(B(x, t), x, 0.15, t, 0, 9);
      pts.push(V(x, 0.15, t));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      if (pts[i + 1].z - pts[i].z > 31) continue;
      for (const [dx, hh] of [[-1, 8.5], [1, 8.5], [-1, 7.4], [1, 7.4]]) wire(B(pts[i].x, pts[i].z), V(pts[i].x + dx, hh, pts[i].z), V(pts[i + 1].x + dx, hh, pts[i + 1].z), 0.7);
    }
  }
  for (const rc of [-80, 160]) {
    const pts: THREE.Vector3[] = [];
    for (let t = -EXT + 12; t <= EXT - 12; t += 30) {
      if (RCS.some((r) => Math.abs(t - r) < 14)) continue;
      const z = rc + RW + 2.2;
      powerPole(B(t, z), t, 0.15, z, PI / 2, 9);
      pts.push(V(t, 0.15, z));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      if (pts[i + 1].x - pts[i].x > 31) continue;
      for (const [dz, hh] of [[-1, 8.5], [1, 8.5], [-1, 7.4], [1, 7.4]]) wire(B(pts[i].x, pts[i].z), V(pts[i].x, hh, pts[i].z + dz), V(pts[i + 1].x, hh, pts[i + 1].z + dz), 0.7);
    }
  }

  // ===== 川・橋 =====
  for (const rc of RCS) {
    const bb = B(rc, RIVER_Z);
    const deck = solid(0x6e7074, 0.85);
    bb.bx(deck, rc - 11.5, -0.7, 98, rc + 11.5, 0, 142, { solid: true });
    bb.bx(walk, rc - 11.5, 0, 98, rc - RW, 0.15, 142, { solid: true, tile: [4, 4] });
    bb.bx(walk, rc + RW, 0, 98, rc + 11.5, 0.15, 142, { solid: true, tile: [4, 4] });
    bb.bx(solid(0x393b3f, 0.95), rc - RW, 0, 98, rc + RW, 0.01, 142);
    for (const s of [-1, 1]) {
      const x = rc + s * 11.5;
      bb.bx(solid(0xb8bcc0, 0.4, 0.7), x - 0.1, 0.15, 98, x + 0.1, 1.2, 142, { solid: true });
      bb.bx(solid(0x8c9298, 0.4, 0.8), x - 0.14, 1.2, 98, x + 0.14, 1.3, 142);
      for (let z = 98; z <= 142; z += 2.5) bb.bx(solid(0x8c9298, 0.4, 0.8), x - 0.04, 0.15, z, x + 0.04, 1.2, z + 0.1);
      for (let z = 100; z <= 140; z += 10) lampPost(bb, x - s * 0.3, 0.15, z, 5.5, s > 0 ? PI : 0);
    }
    // 橋脚
    for (const pz of [110, 130]) for (const px of [rc - 9, rc, rc + 9]) bb.bx(solid(0x8a8c88, 0.9), px - 1, -3.2, pz - 1.2, px + 1, -0.7, pz + 1.2, { solid: true });
    // 橋名板
    bb.box(signMat('新東京橋', '#2a3a4a', '#ffffff'), rc - 11.3, 1.8, 120, 0.1, 0.7, 4, { ry: 0 });
  }
  // 河川敷の設備
  for (let x = -EXT + 12; x < EXT - 10; x += 16) {
    if (RCS.some((r) => Math.abs(x - r) < 13)) continue;
    const bb = B(x, 94);
    tree(bb, x, 0, 94.5, 0.9, rng.int(0, 3), rng);
    bench(bb, x + 6, 0, 91.5, 0);
    lampPost(bb, x + 8, 0, 97, 5.5, 0);
    tree(B(x, 146), x + 3, 0, 146, 0.9, rng.int(0, 3), rng);
    bench(B(x, 146), x + 9, 0, 143.2, PI);
    w.spawns.push({ x: x + 3, y: 0, z: 95, kind: 'street' });
    w.coinSpots.push({ x: x + 4, y: 0, z: 144 });
    w.coinSpots.push({ x: x + 2, y: -3, z: 120 });
  }
  // 護岸の手すり
  for (let x = -EXT + 4; x < EXT - 4; x += 20) {
    if (RCS.some((r) => Math.abs(x - r) < 14)) continue;
    guardrail(B(x, 100), x, 99.7, x + 16, 99.7, 0);
    guardrail(B(x, 140), x, 140.3, x + 16, 140.3, 0);
  }

  // ===== ブロック生成 =====
  const keyB = (cx: number, cz: number) => `${cx},${cz}`;
  const KONBINI = new Set(['40,-40', '-40,40', '120,-40', '-200,-40', '200,40', '-120,-200']);
  for (const cx of BCS)
    for (const cz of BCS) {
      const key = keyB(cx, cz);
      if (isRiver(cz) || isHill(cx, cz)) {
        // 川沿いは歩道なし
        if (isHill(cx, cz)) buildShrine(cx, cz);
        continue;
      }
      sidewalkRing(cx, cz);
      const [x0, x1] = blockRange(cx),
        [z0, z1] = blockRange(cz);
      if (key === '-120,-120') {
        buildTower(cx, cz);
        continue;
      }
      if (key === '-120,-40') {
        buildArcade(x0, x1, z0, z1, cx, cz);
        continue;
      }
      if (PARKS.some(([px, pz]) => px === cx && pz === cz)) {
        buildPark(x0, x1, z0, z1);
        continue;
      }
      if (key === STATION) {
        buildStation(x0, x1, z0, z1, cx, cz);
        continue;
      }
      if (key === SCHOOL) {
        buildSchool(x0, x1, z0, z1, cx, cz);
        continue;
      }
      if (key === STADIUM) {
        buildStadium(x0, x1, z0, z1, cx, cz);
        continue;
      }
      if (key === '-120,40') {
        buildDanchi(x0, x1, z0, z1, cx, cz);
        continue;
      }
      // 通常ブロック: 2x2区画
      const gx = (x1 - x0 - 2) / 2,
        gz = (z1 - z0 - 2) / 2;
      let idx = 0;
      for (let ix = 0; ix < 2; ix++)
        for (let iz = 0; iz < 2; iz++) {
          const lx = x0 + 1 + ix * (gx + 0) + gx / 2,
            lz = z0 + 1 + iz * gz + gz / 2;
          const qx = ix === 0 ? -1 : 1,
            qz = iz === 0 ? -1 : 1;
          // 前面方向(道路側): 外周ブロックは内側へ
          const faceX = qx > 0 ? (cx < BMAX ? 1 : 3) : cx > -BMAX ? 3 : 1;
          const faceZ = qz > 0 ? (cz < BMAX ? 0 : 2) : cz > -BMAX ? 2 : 0;
          let rot = rng.chance(0.5) ? faceX : faceZ;
          rot = rot === 1 || rot === 3 ? rot : rot;
          const odd = rot % 2 === 1;
          const lotW = odd ? gz : gx,
            lotD = odd ? gx : gz;
          const kind = KONBINI.has(key) && idx === 0 ? 'konbini' : isTowerCorner(cx, cz, ix, iz) ? 'shibuya' : rng.pick(GLB_KEYS.length ? ['glb', 'glb', 'glb', 'glb', 'pencil', 'zakkyo', 'zakkyo', 'lshape', 'konbini', 'lot', 'lot2'] : ['pencil', 'pencil', 'zakkyo', 'zakkyo', 'zakkyo', 'lshape', 'konbini', 'lot', 'lot2']);
          idx++;
          buildLot(kind, lx, lz, rot, lotW, lotD, cx, cz);
        }
    }

  function isTowerCorner(cx: number, cz: number, ix: number, iz: number) {
    if (Math.abs(cx) !== 40 || Math.abs(cz) !== 40) return false;
    return (cx < 0 ? ix === 1 : ix === 0) && (cz < 0 ? iz === 1 : iz === 0);
  }

  function buildLot(kind: string, lx: number, lz: number, rot: number, lotW: number, lotD: number, cx: number, cz: number) {
    const f0 = mkFr(lx, lz, rot);
    const place = (_bw: number, bd: number) => {
      const off = lotD / 2 - 2.5 - bd / 2;
      return new Fr(f0.b, f0.glass, w, f0.X(0, off), f0.Z(0, off), rot, rng);
    };
    if (kind === 'glb' && glbBuilding(f0, lotW, lotD, rot)) return;
    if (kind === 'glb') kind = 'zakkyo';
    if (kind === 'konbini') {
      const fr = place(14, 11);
      konbini(fr, 14, 11);
      // 駐車場の車
      const fr2 = new Fr(f0.b, f0.glass, w, f0.X(0, lotD / 2 - 12), f0.Z(0, lotD / 2 - 12), rot, rng);
      car(f0.b, fr2.X(-5, 0), 0, fr2.Z(-5, 0), fr2.yaw + PI / 2 * 0, rng.pick([0xe8e8e8, 0xc8302a, 0x2f5fa8]), 0);
    } else if (kind === 'pencil') {
      const bw = Math.min(lotW - 6, rng.range(9, 14)),
        bd = Math.min(lotD - 5, rng.range(9, 13));
      pencil(place(bw, bd), bw, bd);
      sideDecor(f0, lotW, lotD, rot);
    } else if (kind === 'zakkyo') {
      const bw = Math.min(lotW - 4, rng.range(11, 16)),
        bd = Math.min(lotD - 5, rng.range(11, 15));
      zakkyo(place(bw, bd), bw, bd);
      sideDecor(f0, lotW, lotD, rot);
    } else if (kind === 'lshape') {
      const bw = Math.min(lotW - 3, 22),
        bd = Math.min(lotD - 5, 14);
      lshape(place(bw, bd), bw, bd);
    } else if (kind === 'shibuya') {
      shibuyaTower(f0, lotW, lotD, rot, cx, cz);
    } else if (kind === 'lot2') {
      // 駐車場 (青空)
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (rng.chance(0.6)) car(f0.b, f0.X(-8 + i * 5, -5 + j * 9), 0, f0.Z(-8 + i * 5, -5 + j * 9), f0.yaw + PI / 2 * (j ? 1 : -1) + PI / 2, rng.pick([0xe8e8e8, 0x2a2a30, 0xc8302a, 0x2f5fa8, 0xf0d020, 0x3a8a5a]), 0);
      f0.bx(solid(0x4a4c50, 0.95), -lotW / 2 + 2, 0.0, -lotD / 2 + 2, lotW / 2 - 2, 0.02, lotD / 2 - 2);
      for (let i = 0; i <= 6; i++) f0.bx(mark, -9 + i * 3 - 0.05, 0.02, -8, -9 + i * 3 + 0.05, 0.03, 8);
      f0.bx(solid(0x3a4a58, 0.5, 0.5), -lotW / 2 + 1.0, 0, -lotD / 2 + 1, lotW / 2 - 1, 2.6, -lotD / 2 + 1.1, { solid: true });
      f0.box(signMat('コインパーキング', '#1a3a8a', '#ffffff'), 0, 3.0, -lotD / 2 + 1.1, 5, 0.8, 0.2);
      f0.spawn(0, 0.02, 0, 'street');
      f0.coin(-3, 0.5, 0);
      f0.coin(4, 0.5, 4);
      f0.coin(-6, 0.5, -3);
    } else {
      // 空き地(資材置き場)
      const fr = f0;
      for (let i = 0; i < 6; i++) {
        const x = fr.rng.range(-lotW / 2 + 3, lotW / 2 - 3),
          z = fr.rng.range(-lotD / 2 + 3, lotD / 2 - 3);
        fr.bx(solid(rng.pick([0x2f6fc8, 0xd8382c, 0xe8a020, 0x8a8e92]), 0.6), x - 0.6, 0, z - 0.5, x + 0.6, 1.0 + rng.range(0, 0.6), z + 0.5, { solid: true });
        fr.spawn(x + 1.2, 0, z + 1.2, 'street');
      }
      for (let x = -lotW / 2 + 1; x < lotW / 2 - 1; x += 2) fr.bx(solid(0xdcdcd8, 0.5, 0.2), x, 0, lotD / 2 - 1, x + 1.9, 2.2, lotD / 2 - 0.95, { solid: true });
      fr.coin(0, 0.5, 0);
      fr.coin(3, 0.5, 3);
    }
  }
  /** 高精細GLBの建物（窓枠・コーニス・非常階段・入口の階段つき）＋日本の袖看板 */
  function glbBuilding(f0: Fr, lotW: number, lotD: number, rot: number): boolean {
    const fits = GLB_KEYS.map((k) => ({ k, s: buildingSize(k)! })).filter((o) => o.s.w <= lotW - 2 && o.s.d <= lotD - 3.5);
    if (!fits.length) return false;
    const { k, s: sz } = rng.pick(fits);
    const off = lotD / 2 - 2.0 - sz.d / 2;
    const tints = getBuildingAsset(k)!.entry.tints;
    const tint = tints && tints.length ? new THREE.Color(rng.pick(tints)).getHex() : null;
    queueBuilding(k, f0.X(0, off), 0, f0.Z(0, off), f0.yaw, tint === 0xffffff ? null : tint);
    // 当たり判定（正面の階段・ひさし分は少し手前まで）
    f0.col(0, sz.h / 2, off - 0.6, sz.w - 0.4, sz.h, sz.d - 1.6);
    // 袖看板（縦書き・発光）
    const tenants: [string, string, string][] = [
      ['居酒屋', '#8a1a1a', '#ffe8a0'], ['ラーメン', '#1a1a1a', '#ffd020'], ['カラオケ', '#6a1a8a', '#ffffff'], ['薬局', '#1a8a4a', '#ffffff'], ['歯科', '#f4f4f0', '#1a5ab0'], ['英会話', '#1a3a8a', '#ffffff'], ['喫茶', '#4a2a1a', '#f0e0c0'], ['美容室', '#e8e0d0', '#c82060'], ['不動産', '#f0f0e8', '#1a3a2a'], ['ホテル', '#2a1a4a', '#ffd8f0'], ['寿司', '#f4f0e0', '#1a1a1a'], ['質屋', '#1a1a1a', '#ffffff'],
    ];
    const sx = (rng.chance(0.5) ? 1 : -1) * (sz.w / 2 - 0.6);
    const fz = off + sz.d / 2;
    const t = rng.pick(tenants);
    const sh = Math.min(sz.h - 6, rng.range(6, 9));
    const y0 = rng.range(3.6, 5);
    f0.box(signMat(t[0], t[1], t[2], true), sx, y0 + sh / 2, fz + 0.9, 0.12, sh, 1.3);
    f0.box(solid(0x8a8e92, 0.4, 0.8), sx, y0 + 0.3, fz + 0.2, 0.08, 0.08, 1.2);
    f0.box(solid(0x8a8e92, 0.4, 0.8), sx, y0 + sh - 0.3, fz + 0.2, 0.08, 0.08, 1.2);
    // 1階の店名看板（横）
    const t2 = rng.pick(tenants.filter((x) => x !== t));
    f0.box(signMat(t2[0], t2[1], t2[2]), -sx * 0.4, 3.4, fz + 0.25, Math.min(6, sz.w * 0.45), 0.9, 0.12);
    sideDecor(f0, lotW, lotD, rot);
    return true;
  }
  function sideDecor(fr: Fr, lotW: number, lotD: number, rot: number) {
    // 裏路地: 室外機・ゴミ・自転車
    for (let i = 0; i < 3; i++) {
      const x = rng.range(-lotW / 2 + 2, lotW / 2 - 2);
      fr.bx(solid(0x2f6fc8, 0.5), x, 0, -lotD / 2 + 0.6, x + 0.9, 0.9, -lotD / 2 + 1.3, { solid: true });
    }
    fr.spawn(lotW / 2 - 1.5, 0, 0, 'street');
    fr.coin(-lotW / 2 + 1.5, 0.5, 2);
    if (rot < 0) return;
  }

  function shibuyaTower(f0: Fr, lotW: number, lotD: number, rot: number, cx: number, cz: number) {
    const bw = Math.min(lotW - 4, 20),
      bd = Math.min(lotD - 5, 18);
    const off = lotD / 2 - 2.5 - bd / 2;
    const fr = new Fr(f0.b, f0.glass, w, f0.X(0, off), f0.Z(0, off), rot, rng);
    const n = rng.int(9, 12);
    building(fr, bw, bd, n, { style: rng.pick(['glass', 'dark']), ground: 'store', door: true, interior: 'lobby', signs: [{ text: 'SHIN-TOKYO 109', bg: '#c8281c', fg: '#ffffff' }], rooftop: true });
    // 巨大ビジョン
    const ai = Math.abs(cx + cz) % 5;
    fr.box(adMat(ai), 0, FH * 4.5, bd / 2 + 0.25, bw - 2, FH * 2.4, 0.3);
    fr.bx(solid(0x15181c, 0.5, 0.5), -bw / 2 + 0.8, FH * 3.2, bd / 2, bw / 2 - 0.8, FH * 5.8, bd / 2 + 0.1);
    fr.box(adMat((ai + 2) % 5), bw / 2 + 0.25, FH * 6.5, 0, 0.3, FH * 2, bd - 4);
    fr.box(adMat((ai + 1) % 5), -bw / 2 - 0.25, FH * 7.5, 0, 0.3, FH * 3, bd - 4);
    sideDecor(f0, lotW, lotD, rot);
  }

  // ===== アーケード商店街 =====
  function buildArcade(_x0: number, _x1: number, z0: number, z1: number, cx: number, cz: number) {
    const bb = B(cx, cz);
    const labels: [string, string, string][] = [['八百屋', '#2a8a3a', '#ffffff'], ['魚屋', '#2a5aa8', '#ffffff'], ['和菓子', '#c8302a', '#fff0d0'], ['書店', '#6a3a1a', '#fff0d0'], ['薬局', '#1a8a4a', '#ffffff'], ['靴屋', '#1a1a1a', '#ffd020'], ['たこ焼き', '#e8a020', '#3a1a0a'], ['古着屋', '#6a1a8a', '#ffffff'], ['花屋', '#e87aa8', '#ffffff'], ['喫茶', '#4a2a1a', '#ffe8c0'], ['寿司', '#c8281c', '#ffffff'], ['100円ショップ', '#f0c020', '#c8281c']];
    const x = cx;
    let li = 0;
    for (let z = z0 + 3; z + 6.2 < z1 - 2; z += 6.2) {
      const open = (li % 3) !== 2;
      const lb = labels[li % labels.length];
      const frW = new Fr(bb, GB(cx, cz), w, x - 4 - 5.5, z + 3, 1, rng); // 西側: 前面=+x
      shopSmall(frW, 6, 11, open, lb[0], [lb[1], lb[2]]);
      const frE = new Fr(bb, GB(cx, cz), w, x + 4 + 5.5, z + 3, 3, rng); // 東側: 前面=-x
      const lb2 = labels[(li + 5) % labels.length];
      shopSmall(frE, 6, 11, (li % 3) !== 1, lb2[0], [lb2[1], lb2[2]]);
      li++;
      // 店先の商品・コイン
      w.spawns.push({ x: x + rng.range(-2.5, 2.5), y: 0, z: z + 3, kind: 'street' });
      w.coinSpots.push({ x: x + rng.range(-2, 2), y: 0.5, z: z + 1 });
    }
    // 舗装
    bb.bx(tmat('sidewalk', 0.8, 0, 0xd8c8b0), x - 4, 0, z0, x + 4, 0.03, z1, { tile: [4, 4] });
    // アーチと屋根
    const archM = solid(0x3a4a58, 0.4, 0.7);
    for (let z = z0 + 1; z <= z1 - 1; z += 6.2) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * PI;
        pts.push(V(x - 4.3 * Math.cos(a), 7.6 + 2.2 * Math.sin(a), z));
      }
      bb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.09, 6), archM);
      bb.rod(archM, V(x - 4.3, 7.0, z), V(x + 4.3, 7.0, z), 0.04, 5);
      // 提灯
      bb.geo(new THREE.SphereGeometry(0.3, 10, 8), solid(0xd02020, 0.5, 0, { emissive: new THREE.Color(0xd02020), emissiveIntensity: 0.6 }), x, 6.3, z + 3.1);
      bb.rod(archM, V(x, 6.6, z + 3.1), V(x, 9.7, z + 3.1), 0.01, 4);
    }
    const roof = new THREE.CylinderGeometry(4.35, 4.35, z1 - z0 - 2, 20, 1, true, PI / 2, PI);
    roof.scale(1, 0.5, 1);
    roof.rotateX(PI / 2);
    GB(cx, cz).geo(roof, glassMat(), x, 7.6, (z0 + z1) / 2, 0, 0, 0);
    GB(cx, cz).geo(roof.clone(), glassMat(), x, 7.6, (z0 + z1) / 2, 0, 0, 0);
    // 入口ゲート看板
    for (const zz of [z0 + 0.5, z1 - 0.5]) bb.box(signMat('新東京銀座商店街', '#c8281c', '#ffe8a0'), x, 9.3, zz, 7, 1.2, 0.3);
    // 裏手の駐車
    for (let i = 0; i < 3; i++) car(bb, x - 18 - (i % 2) * 2, 0, z0 + 8 + i * 12, PI / 2, rng.pick([0xe8e8e8, 0x2a2a30, 0xc8302a]), 0);
    tree(bb, x + 18, 0, z0 + 6, 1.0, 1, rng);
    tree(bb, x + 20, 0, z0 + 20, 1.0, 0, rng);
    bb.box(signMat('商店街', '#1a1a1a', '#ffe8a0', true), x - 4.2, 5.2, z1 - 6, 0.5, 2.4, 0.3);
  }

  // ===== 団地 =====
  function buildDanchi(x0: number, _x1: number, z0: number, z1: number, cx: number, cz: number) {
    const f1 = mkFr(cx, z0 + 12, 2);
    // 住棟A: 北側 前面=-z(rot2)で配置、背面が中庭
    const frA = new Fr(f1.b, f1.glass, w, cx, z0 + 12, 0, rng);
    danchi(frA, 38, 11);
    const frB = new Fr(f1.b, f1.glass, w, cx, z1 - 12, 2, rng);
    danchi(frB, 38, 11);
    // 中庭: 木・ベンチ・自転車置き場
    for (let i = 0; i < 6; i++) tree(f1.b, x0 + 8 + i * 8, 0, cz + rng.range(-3, 3), 1.2, rng.int(0, 3), rng);
    bench(f1.b, cx - 6, 0, cz + 2, 0);
    bench(f1.b, cx + 6, 0, cz - 2, PI);
    w.spawns.push({ x: cx, y: 0, z: cz, kind: 'street' });
    w.coinSpots.push({ x: cx + 3, y: 0.5, z: cz + 3 });
    w.coinSpots.push({ x: cx - 9, y: 0.5, z: cz - 2 });
  }

  // ===== 公園 =====
  function buildPark(x0: number, x1: number, z0: number, z1: number) {
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    const bb = B(cx, cz);
    for (let i = 0; i < 26; i++) {
      const x = rng.range(x0 + 3, x1 - 3),
        z = rng.range(z0 + 3, z1 - 3);
      if (Math.hypot(x - cx, z - cz) < 10) continue;
      tree(bb, x, 0, z, rng.range(0.9, 1.4), rng.int(0, 3), rng);
    }
    // 噴水
    const st = solid(0xb8b4aa, 0.8);
    bb.cyl(st, cx, 0, cz, 5, 5.2, 0.8, 24, true);
    bb.cyl(solid(0x3a9ab8, 0.05, 0.3, { transparent: true, opacity: 0.85 }), cx, 0.7, cz, 4.6, 4.6, 0.05, 24);
    bb.cyl(st, cx, 0, cz, 0.7, 1.0, 2.0, 12);
    bb.geo(new THREE.LatheGeometry([[0.1, 0], [1.2, 0.2], [1.4, 0.4], [1.2, 0.35], [0.1, 0.1]].map((p) => new THREE.Vector2(p[0], p[1])), 18), st, cx, 2.0, cz);
    for (let i = 0; i < 6; i++) bench(bb, cx + Math.cos((i / 6) * PI * 2) * 8.5, 0, cz + Math.sin((i / 6) * PI * 2) * 8.5, -(i / 6) * PI * 2 + PI / 2);
    // 遊具 (すべり台・ブランコ・ジャングルジム)
    const px = cx + 16,
      pz = cz + 14;
    const red = solid(0xd8382c, 0.4, 0.3),
      bl = solid(0x2f6fc8, 0.4, 0.3);
    bb.bx(red, px, 0, pz, px + 1.4, 2.4, pz + 1.4, { solid: true });
    for (let i = 0; i < 14; i++) bb.bx(bl, px + 1.4 + i * 0.22, 2.4 - i * 0.17, pz + 0.1, px + 1.62 + i * 0.22, 2.42 - i * 0.17, pz + 1.3);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      bb.rod(solid(0xe8c020, 0.4, 0.4), V(px - 8 + i * 1.2, 0, pz + j * 1.2), V(px - 8 + i * 1.2, 3.6, pz + j * 1.2), 0.04, 5);
    }
    bb.col(px - 6, 1.8, pz + 1.8, 5, 3.6, 3.6);
    for (let k = 0; k < 2; k++) {
      const sx = px + 6 + k * 3;
      bb.rod(bl, V(sx, 0, pz - 1), V(sx, 3, pz + 0.2), 0.05, 6);
      bb.rod(bl, V(sx, 0, pz + 1.4), V(sx, 3, pz + 0.2), 0.05, 6);
      bb.rod(steel(), V(sx + 1, 2.9, pz + 0.2), V(sx + 1, 0.5, pz + 0.2), 0.01, 3);
    }
    // 公衆トイレ
    const fr = new Fr(bb, GB(cx, cz), w, cx - 18, cz - 16, 0, rng);
    building(fr, 8, 5, 1, { style: 'plaster', ground: 'plaster', door: true, interior: 'shop', rooftop: false, signs: [{ text: 'トイレ', bg: '#2a6ac8', fg: '#ffffff' }] });
    vending(bb, cx + 18, 0, cz - 10, PI, 2);
    for (let i = 0; i < 6; i++) {
      w.spawns.push({ x: rng.range(x0 + 4, x1 - 4), y: 0, z: rng.range(z0 + 4, z1 - 4), kind: 'street' });
      w.coinSpots.push({ x: rng.range(x0 + 4, x1 - 4), y: 0.5, z: rng.range(z0 + 4, z1 - 4) });
    }
    // 垣根
    for (let x = x0; x < x1 - 3; x += 3.2) bb.bx(solid(0x2f6a30, 0.9), x, 0, z0 - 0.1, x + 3, 1.0, z0 + 0.5, { solid: true });
  }

  // ===== 新東京駅（北の新エリア） =====
  function buildStation(x0: number, x1: number, z0: number, z1: number, cx: number, cz: number) {
    const bb = B(cx, cz);
    // 駅舎: 南（道路側）を向く
    const fr = new Fr(bb, GB(cx, cz), w, cx, z1 - 16, 0, rng);
    building(fr, 44, 16, 3, { style: 'glass', ground: 'store', door: true, interior: 'lobby', signs: [{ text: '新東京駅', bg: '#1a6a3a', fg: '#ffffff' }], rooftop: true, ledge: true });
    // 大屋根のひさし
    fr.bx(solid(0xe8e8e4, 0.4, 0.3), -22, FH - 0.1, 8, 22, FH + 0.3, 12.5);
    for (const x of [-20, -10, 0, 10, 20]) fr.bx(solid(0x8c9298, 0.4, 0.8), x - 0.2, 0, 12.1, x + 0.2, FH, 12.5, { solid: true });
    // 駅前広場: タイル舗装・バス停・タクシー
    bb.bx(tmat('sidewalk', 0.85, 0, 0xe8dcc8), x0 + 2, 0, z1 - 7.5, x1 - 2, 0.05, z1, { tile: [3, 3] });
    for (let i = 0; i < 3; i++) car(bb, x0 + 8 + i * 6, 0, z1 - 4.2, PI / 2, 0xf0d020, 0);
    bench(bb, x1 - 12, 0.05, z1 - 2.5, PI);
    bench(bb, x1 - 17, 0.05, z1 - 2.5, PI);
    bb.box(signMat('バス のりば', '#1a3a8a', '#ffffff'), x1 - 8, 2.6, z1 - 2, 2.4, 0.6, 0.1);
    bb.cyl(solid(0x8c9298, 0.4, 0.8), x1 - 8, 0, z1 - 2, 0.06, 0.06, 2.3, 8);
    for (let i = 0; i < 4; i++) tree(bb, x0 + 30 + i * 7, 0.05, z1 - 6.5, 0.9, rng.int(0, 3), rng);
    // ホーム（高架）と電車
    const pz = z0 + 22;
    const py = 1.6;
    bb.bx(solid(0xb8b8b0, 0.85), x0 + 3, 0, pz - 4, x1 - 3, py, pz + 4, { solid: true });
    bb.bx(solid(0xe8c020, 0.6), x0 + 3, py, pz + 3.4, x1 - 3, py + 0.02, pz + 3.7);
    bb.bx(solid(0xe8c020, 0.6), x0 + 3, py, pz - 3.7, x1 - 3, py + 0.02, pz - 3.4);
    // ホームの屋根
    for (let x = x0 + 6; x < x1 - 4; x += 8) bb.bx(solid(0x6a7078, 0.4, 0.7), x - 0.15, py, pz - 0.15, x + 0.15, py + 3.6, pz + 0.15, { solid: true });
    bb.bx(solid(0x3a4048, 0.5, 0.4), x0 + 4, py + 3.6, pz - 3, x1 - 4, py + 3.8, pz + 3);
    bb.box(signMat('しんとうきょう  SHIN-TOKYO', '#ffffff', '#1a6a3a'), cx, py + 2.8, pz, 6, 0.7, 0.12);
    // ホームへの階段（南側から）
    const sf = new Fr(bb, GB(cx, cz), w, x0 + 5.5, pz + 4, 0, rng);
    flight(sf, 0, 9, 0, 0, py, 3, 9, solid(0xa8a8a0, 0.9));
    // 線路
    for (const tz of [pz - 7, pz + 7]) {
      bb.bx(solid(0x6a5e50, 0.95), x0, 0, tz - 1.6, x1, 0.12, tz + 1.6);
      for (const s2 of [-0.75, 0.75]) bb.bx(solid(0x9aa0a6, 0.3, 0.9), x0, 0.12, tz + s2 - 0.05, x1, 0.26, tz + s2 + 0.05);
      for (let x = x0 + 0.5; x < x1; x += 0.9) bb.bx(solid(0x4a3a2a, 0.9), x, 0.1, tz - 1.2, x + 0.25, 0.16, tz + 1.2);
    }
    // 停車中の電車（3両・北側の線路）
    const tz = pz - 7;
    for (let k = 0; k < 3; k++) {
      const xs = x0 + 8 + k * 17;
      const body = solid(0xf0f0ec, 0.35, 0.2);
      bb.bx(body, xs, 0.6, tz - 1.45, xs + 16, 3.6, tz + 1.45, { solid: true });
      bb.bx(solid(0x2a9a4a, 0.4), xs, 1.1, tz - 1.47, xs + 16, 1.4, tz + 1.47);
      bb.bx(solid(0x1a1a20, 0.3), xs + 0.6, 2.0, tz - 1.48, xs + 15.4, 3.0, tz - 1.46);
      bb.bx(solid(0x1a1a20, 0.3), xs + 0.6, 2.0, tz + 1.46, xs + 15.4, 3.0, tz + 1.48);
      for (const dx of [3, 8, 13]) bb.bx(solid(0x8c9298, 0.4, 0.6), xs + dx - 0.7, 0.7, tz - 1.49, xs + dx + 0.7, 3.2, tz - 1.47);
      bb.bx(solid(0x6a6e74, 0.5, 0.5), xs + 0.5, 3.6, tz - 1.2, xs + 15.5, 3.85, tz + 1.2);
      for (const dx of [2.5, 13.5]) bb.bx(solid(0x222226, 0.6), xs + dx - 1.2, 0.15, tz - 1.2, xs + dx + 1.2, 0.6, tz + 1.2);
    }
    for (let i = 0; i < 6; i++) {
      w.spawns.push({ x: rng.range(x0 + 6, x1 - 6), y: py, z: pz + rng.range(-2.5, 2.5), kind: 'street' });
      w.coinSpots.push({ x: rng.range(x0 + 6, x1 - 6), y: py + 0.5, z: pz + rng.range(-2.5, 2.5) });
    }
    w.spawns.push({ x: cx, y: 0.05, z: z1 - 3, kind: 'street' });
  }

  // ===== 小学校（西の新エリア） =====
  function buildSchool(x0: number, x1: number, z0: number, z1: number, cx: number, cz: number) {
    const bb = B(cx, cz);
    // 校舎: 西寄りに、東（道路側）向き
    const fr = new Fr(bb, GB(cx, cz), w, x0 + 12, cz, 1, rng);
    building(fr, 50, 12, 3, { style: 'plaster', ground: 'plaster', door: true, interior: 'office', signs: [{ text: '新東京小学校', bg: '#f4f0e8', fg: '#1a3a6a' }], ledge: true, rooftop: true });
    // 時計
    bb.cyl(solid(0xf8f8f4, 0.3), x0 + 18.3, FH * 3.3, cz, 1.2, 1.2, 0.12, 24);
    // 校庭（土）とトラック
    const gx0 = x0 + 22,
      gx1 = x1 - 3;
    bb.bx(solid(0xb89a72, 0.98), gx0, 0, z0 + 3, gx1, 0.04, z1 - 3);
    const lineM = solid(0xf4f4f0, 0.7);
    const tcx = (gx0 + gx1) / 2,
      rx = (gx1 - gx0) / 2 - 4,
      rz = (z1 - z0) / 2 - 9;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * PI * 2,
        a2 = ((i + 1) / 64) * PI * 2;
      bb.rod(lineM, V(tcx + Math.cos(a) * rx, 0.05, cz + Math.sin(a) * rz), V(tcx + Math.cos(a2) * rx, 0.05, cz + Math.sin(a2) * rz), 0.07, 4);
      bb.rod(lineM, V(tcx + Math.cos(a) * (rx - 2.4), 0.05, cz + Math.sin(a) * (rz - 2.4)), V(tcx + Math.cos(a2) * (rx - 2.4), 0.05, cz + Math.sin(a2) * (rz - 2.4)), 0.06, 4);
    }
    // サッカーゴール
    for (const s2 of [-1, 1]) {
      const gz = cz + s2 * (rz - 4);
      const gm = solid(0xf0f0ee, 0.4, 0.2);
      for (const dx of [-3, 3]) bb.rod(gm, V(tcx + dx, 0, gz), V(tcx + dx, 2.2, gz), 0.06, 6);
      bb.rod(gm, V(tcx - 3, 2.2, gz), V(tcx + 3, 2.2, gz), 0.06, 6);
      for (const dx of [-3, 3]) bb.rod(gm, V(tcx + dx, 2.2, gz), V(tcx + dx, 0, gz + s2 * 1.6), 0.04, 5);
      bb.bx(solid(0xffffff, 0.9, 0, { transparent: true, opacity: 0.35, side: THREE.DoubleSide }), tcx - 3, 0, gz + s2 * 1.55, tcx + 3, 2.1, gz + s2 * 1.6);
    }
    // 鉄棒・朝礼台
    for (let i = 0; i < 3; i++) {
      const bx = gx0 + 2 + i * 2.2;
      for (const dz of [-0.9, 0.9]) bb.rod(solid(0xd8382c, 0.5, 0.3), V(bx, 0, z0 + 8 + dz), V(bx, 1.0 + i * 0.3, z0 + 8 + dz), 0.04, 6);
      bb.rod(steel(), V(bx, 1.0 + i * 0.3, z0 + 7.1), V(bx, 1.0 + i * 0.3, z0 + 8.9), 0.02, 6);
    }
    bb.bx(solid(0x8c9298, 0.5, 0.5), gx0 + 1, 0, cz - 2, gx0 + 3.5, 1.1, cz + 2, { solid: true });
    // プール
    const px0 = x0 + 3,
      pzs = z1 - 14;
    bb.bx(solid(0xd8dcd8, 0.7), px0, 0, pzs, px0 + 17, 0.6, z1 - 3, { solid: true });
    bb.bx(solid(0x3aa8d8, 0.08, 0.1, { transparent: true, opacity: 0.85 }), px0 + 1, 0.6, pzs + 1, px0 + 16, 0.62, z1 - 4);
    for (let i = 1; i < 5; i++) bb.bx(solid(i % 2 ? 0xd82020 : 0xf0f0f0, 0.5), px0 + 1, 0.63, pzs + 1 + i * 1.8, px0 + 16, 0.66, pzs + 1.08 + i * 1.8);
    // フェンスと校門
    for (let z = z0 + 1; z < z1 - 1; z += 3) {
      if (Math.abs(z - cz) < 4) continue;
      bb.bx(solid(0x4a8a5a, 0.5, 0.4), x1 - 1.2, 0, z, x1 - 1.1, 2.2, z + 2.95, { solid: true });
    }
    for (const s2 of [-1, 1]) bb.bx(solid(0x9a9a94, 0.9), x1 - 1.6, 0, cz + s2 * 4 - 0.4, x1 - 0.6, 2.4, cz + s2 * 4 + 0.4, { solid: true });
    bb.box(signMat('新東京小学校', '#f0ece0', '#1a1a1a', true), x1 - 0.55, 1.4, cz + 4, 0.08, 1.8, 0.5);
    // 桜並木
    for (let z = z0 + 4; z < z1 - 4; z += 7) tree(bb, gx0 - 1.5, 0, z, 1.1, 1, rng);
    for (let i = 0; i < 8; i++) {
      w.spawns.push({ x: rng.range(gx0 + 3, gx1 - 3), y: 0.04, z: rng.range(z0 + 6, z1 - 6), kind: 'street' });
      w.coinSpots.push({ x: rng.range(gx0 + 3, gx1 - 3), y: 0.5, z: rng.range(z0 + 6, z1 - 6) });
    }
  }

  // ===== 新東京スタジアム（南の新エリア） =====
  function buildStadium(x0: number, x1: number, z0: number, z1: number, cx: number, cz: number) {
    const bb = B(cx, cz);
    const fx = 17,
      fz = 22; // フィールド半幅
    // 芝のフィールド（縞模様）
    for (let i = 0; i < 11; i++) {
      const za = cz - fz + (i * fz * 2) / 11;
      bb.bx(solid(i % 2 ? 0x4f9a3c : 0x5aa846, 0.95), cx - fx, 0, za, cx + fx, 0.05, za + (fz * 2) / 11);
    }
    const lm = solid(0xf4f4f0, 0.6);
    bb.bx(lm, cx - fx + 1, 0.05, cz - 0.08, cx + fx - 1, 0.06, cz + 0.08);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2,
        a2 = ((i + 1) / 40) * PI * 2;
      bb.rod(lm, V(cx + Math.cos(a) * 5, 0.06, cz + Math.sin(a) * 5), V(cx + Math.cos(a2) * 5, 0.06, cz + Math.sin(a2) * 5), 0.06, 4);
    }
    for (const s2 of [-1, 1]) {
      bb.bx(lm, cx - fx + 1, 0.05, cz + s2 * (fz - 1) - 0.08, cx + fx - 1, 0.06, cz + s2 * (fz - 1) + 0.08);
      const gz = cz + s2 * (fz - 1);
      for (const dx of [-3.6, 3.6]) bb.rod(solid(0xffffff, 0.4), V(cx + dx, 0, gz), V(cx + dx, 2.4, gz), 0.07, 6);
      bb.rod(solid(0xffffff, 0.4), V(cx - 3.6, 2.4, gz), V(cx + 3.6, 2.4, gz), 0.07, 6);
    }
    // 観客席（段々・のぼれる）: 4辺、入口のすき間あり
    const seatC = [0x2f5fa8, 0xd8382c, 0xe8c020, 0x2a9a4a];
    for (let t = 0; t < 6; t++) {
      const y = 0.4 * (t + 1),
        o = 1.4 * t;
      const m = solid(t % 2 ? 0xb8b8b0 : seatC[t % 4], 0.7);
      // 東西
      for (const s2 of [-1, 1]) {
        const xa = cx + s2 * (fx + 1 + o),
          xb = xa + s2 * 1.4;
        bb.bx(m, Math.min(xa, xb), 0, cz - fz + 3, Math.max(xa, xb), y, cz - 3, { solid: true });
        bb.bx(m, Math.min(xa, xb), 0, cz + 3, Math.max(xa, xb), y, cz + fz - 3, { solid: true });
      }
      // 南北
      for (const s2 of [-1, 1]) {
        const za = cz + s2 * (fz + 1 + o),
          zb = za + s2 * 1.4;
        bb.bx(m, cx - fx + 2, 0, Math.min(za, zb), cx - 3, y, Math.max(za, zb), { solid: true });
        bb.bx(m, cx + 3, 0, Math.min(za, zb), cx + fx - 2, y, Math.max(za, zb), { solid: true });
      }
    }
    // 外壁（背もたれ）
    const wallM = solid(0xd8d8d4, 0.6);
    const ox = fx + 1 + 8.4,
      oz = fz + 1 + 8.4;
    for (const s2 of [-1, 1]) {
      bb.bx(wallM, cx + s2 * ox - 0.3, 0, cz - fz + 3, cx + s2 * ox + 0.3, 4.2, cz - 3, { solid: true });
      bb.bx(wallM, cx + s2 * ox - 0.3, 0, cz + 3, cx + s2 * ox + 0.3, 4.2, cz + fz - 3, { solid: true });
      if (cz + s2 * oz < z1 - 0.5 && cz + s2 * oz > z0 + 0.5) {
        bb.bx(wallM, cx - fx + 2, 0, cz + s2 * oz - 0.3, cx - 3, 4.2, cz + s2 * oz + 0.3, { solid: true });
        bb.bx(wallM, cx + 3, 0, cz + s2 * oz - 0.3, cx + fx - 2, 4.2, cz + s2 * oz + 0.3, { solid: true });
      }
    }
    // 照明塔
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lx = cx + sx * (ox - 1.5),
        lz = cz + sz * (Math.min(oz, (z1 - z0) / 2) - 2);
      bb.cyl(solid(0x8c9298, 0.4, 0.8), lx, 0, lz, 0.25, 0.4, 22, 8, true);
      bb.bx(solid(0x3a3e44, 0.5, 0.5), lx - 2, 21, lz - 0.4, lx + 2, 24, lz + 0.4);
      bb.bx(solid(0xfffbe8, 0.2, 0, { emissive: new THREE.Color(0xfff2c0), emissiveIntensity: 0.9 }), lx - 1.8, 21.3, lz - sz * 0.42, lx + 1.8, 23.7, lz - sz * 0.41);
    }
    // スコアボード
    bb.box(signMat('新東京スタジアム  0 - 0', '#101418', '#f0d040'), cx, 8.5, cz - oz + 0.4, 18, 3.2, 0.4);
    bb.bx(solid(0x3a3e44, 0.5, 0.5), cx - 0.4, 0, cz - oz + 0.2, cx + 0.4, 7, cz - oz + 0.6, { solid: true });
    for (let i = 0; i < 8; i++) {
      w.spawns.push({ x: cx + rng.range(-fx + 2, fx - 2), y: 0.05, z: cz + rng.range(-fz + 2, fz - 2), kind: 'street' });
      w.coinSpots.push({ x: cx + rng.range(-fx + 2, fx - 2), y: 0.5, z: cz + rng.range(-fz + 2, fz - 2) });
    }
    for (let i = 0; i < 6; i++) w.coinSpots.push({ x: cx + rng.pick([-1, 1]) * (fx + 4 + rng.range(0, 5)), y: 2.5, z: cz + rng.range(-fz + 4, fz - 4) });
    void x0;
    void x1;
  }

  // ===== 東京タワー風ランドマーク =====
  function buildTower(cx: number, cz: number) {
    const bb = B(cx, cz);
    const red = solid(0xe8381c, 0.5, 0.2),
      wht = solid(0xf4f4f0, 0.5, 0.1);
    const fr = new Fr(bb, GB(cx, cz), w, cx, cz + 17, 0, rng);
    // 足元の建物
    building(fr, 24, 14, 2, { style: 'tile', ground: 'store', door: true, interior: 'shop', signs: [{ text: '新東京タワー 展望台', bg: '#d8381c', fg: '#ffffff' }], awning: 0xd8381c, rooftop: false });
    const base = 8;
    const top = 118;
    const leg = (sx: number, sz: number) => {
      const pts: THREE.Vector3[] = [];
      const hs = [0, 20, 45, 75, 100, top];
      const rs = [base, base * 0.7, base * 0.42, base * 0.22, base * 0.1, 0.4];
      hs.forEach((h, i) => pts.push(V(cx + sx * rs[i], h, cz + sz * rs[i])));
      return pts;
    };
    const legs = [leg(1, 1), leg(-1, 1), leg(-1, -1), leg(1, -1)];
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 5; i++) bb.rod(i % 2 ? wht : red, legs[k][i], legs[k][i + 1], 0.5 - i * 0.07, 6);
    }
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 4; k++) {
        const a = legs[k][i],
          c = legs[(k + 1) % 4][i],
          a2 = legs[k][i + 1],
          c2 = legs[(k + 1) % 4][i + 1];
        const m = i % 2 ? wht : red;
        bb.rod(m, a, c, 0.18, 5);
        bb.rod(m, a, c2, 0.14, 5);
        bb.rod(m, c, a2, 0.14, 5);
      }
    }
    // 展望台
    bb.cyl(solid(0xd8381c, 0.4, 0.3), cx, 45, cz, 9, 10, 3, 4);
    bb.bx(glassMat(), cx - 9, 45.5, cz - 9, cx + 9, 47.5, cz + 9);
    bb.cyl(wht, cx, 75, cz, 4, 4.5, 2, 4);
    bb.rod(red, V(cx, top, cz), V(cx, top + 18, cz), 0.15, 6);
    bb.cyl(solid(0xff3030, 0.3, 0, { emissive: new THREE.Color(0xff3030), emissiveIntensity: 1 }), cx, top + 17, cz, 0.3, 0.3, 1, 8);
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) bb.bx(solid(0x8a8c88, 0.9), cx + sx * base - 1.4, 0, cz + sz * base - 1.4, cx + sx * base + 1.4, 1.2, cz + sz * base + 1.4, { solid: true });
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) bb.col(cx + sx * (base - 0.5), 4, cz + sz * (base - 0.5), 1, 8, 1);
    for (let i = 0; i < 6; i++) tree(bb, cx - 24 + i * 9, 0, cz - 24, 1.1, rng.int(0, 3), rng);
    w.spawns.push({ x: cx, y: 0, z: cz - 3, kind: 'street' });
    w.coinSpots.push({ x: cx + 4, y: 0.5, z: cz });
    w.coinSpots.push({ x: cx - 4, y: 0.5, z: cz + 4 });
  }

  // ===== 神社(丘) =====
  function buildShrine(cx: number, cz: number) {
    const bb = B(cx, cz);
    const vm = solid(0xd02818, 0.5),
      stn = solid(0x9a9a94, 0.95),
      wood = tmat('wood', 0.8, 0, 0xb09070);
    // 石段 (地形に沿って)
    let prev = 0;
    const stepM = solid(0xa8a8a0, 0.95);
    for (let i = 0, z = cz + 28; z > cz + 11; i++, z -= 0.3) {
      const hh = hAt(cx, z - 0.15);
      let top = Math.ceil((hh + 0.02) / 0.18) * 0.18 + 0.18;
      top = Math.max(top, prev);
      prev = top;
      bb.bx(stepM, cx - 2.6, hh - 1, z - 0.3, cx + 2.6, top, z, { solid: true });
      if (i % 9 === 4) {
        for (const s of [-1, 1]) {
          const lx = cx + s * 3.4;
          const lh = hAt(lx, z) + 0.0;
          bb.cyl(stn, lx, lh - 0.5, z, 0.3, 0.4, 0.9 + 0.5, 6, true);
          bb.cyl(stn, lx, lh + 1.0, z, 0.45, 0.2, 0.5, 6);
          bb.bx(solid(0xf8e8a0, 0.3, 0, { emissive: new THREE.Color(0xf8c860), emissiveIntensity: 0.4 }), lx - 0.15, lh + 1.0, z - 0.15, lx + 0.15, lh + 1.45, z + 0.15);
          bb.cyl(stn, lx, lh + 1.5, z, 0.0, 0.55, 0.35, 6);
        }
      }
      if (i % 18 === 6) {
        const y0 = hAt(cx, z) - 0.5;
        for (const s of [-1, 1]) bb.cyl(vm, cx + s * 2.8, y0, z, 0.22, 0.26, 5.2, 10, true);
        bb.bx(vm, cx - 3.6, y0 + 4.5, z - 0.25, cx + 3.6, y0 + 4.85, z + 0.25);
        bb.bx(solid(0x1a1a1a, 0.5), cx - 3.9, y0 + 5.0, z - 0.3, cx + 3.9, y0 + 5.3, z + 0.3);
        bb.bx(vm, cx - 3.3, y0 + 4.05, z - 0.18, cx + 3.3, y0 + 4.25, z + 0.18);
      }
    }
    // 頂上の社殿
    const py = HILL.h;
    bb.bx(stn, cx - 9, py - 1, cz - 9, cx + 9, py + 0.4, cz + 9, { solid: true });
    bb.bx(stn, cx - 3, py + 0.4, cz + 5.5, cx + 3, py + 0.8, cz + 7, { solid: true });
    const hallZ = cz - 2;
    for (const px of [-4.5, -1.5, 1.5, 4.5]) for (const pz of [-3, 3]) bb.cyl(vm, cx + px, py + 0.4, hallZ + pz, 0.28, 0.3, 4.2, 10, true);
    bb.bx(wood, cx - 5, py + 0.4, hallZ - 3.5, cx + 5, py + 1.0, hallZ + 3.5, { solid: true });
    bb.bx(wood, cx - 4.8, py + 1.0, hallZ - 3.3, cx + 4.8, py + 4.4, hallZ - 3.0, { solid: true });
    bb.bx(wood, cx - 4.8, py + 1.0, hallZ - 3.3, cx - 4.5, py + 4.4, hallZ + 3.3, { solid: true });
    bb.bx(wood, cx + 4.5, py + 1.0, hallZ - 3.3, cx + 4.8, py + 4.4, hallZ + 3.3, { solid: true });
    // 屋根 (入母屋風)
    const roof = new THREE.ConeGeometry(8.2, 3.4, 4, 1);
    roof.rotateY(PI / 4);
    roof.scale(1.05, 1, 0.85);
    bb.geo(roof, solid(0x3a3e44, 0.5, 0.3), cx, py + 6.2, hallZ);
    bb.bx(solid(0x3a3e44, 0.5, 0.3), cx - 6.3, py + 4.3, hallZ - 4.8, cx + 6.3, py + 4.6, hallZ + 4.8);
    for (const s of [-1, 1]) bb.geo(new THREE.ConeGeometry(0.4, 1.2, 6), solid(0xe8c020, 0.3, 0.8), cx + s * 5.6, py + 4.9, hallZ + 4.5);
    // 賽銭箱と鈴
    bb.bx(wood, cx - 0.9, py + 0.8, cz + 3.2, cx + 0.9, py + 1.5, cz + 4.1, { solid: true });
    for (let i = 0; i < 9; i++) bb.bx(solid(0x1a1a1a, 0.6), cx - 0.8 + i * 0.2, py + 1.5, cz + 3.3, cx - 0.74 + i * 0.2, py + 1.52, cz + 4.0);
    bb.rod(solid(0xf0f0e8, 0.8), V(cx - 0.4, py + 4.0, cz + 2.6), V(cx - 0.4, py + 1.8, cz + 2.6), 0.07, 5);
    bb.rod(solid(0xd02818, 0.8), V(cx + 0.4, py + 4.0, cz + 2.6), V(cx + 0.4, py + 1.8, cz + 2.6), 0.07, 5);
    bb.geo(new THREE.SphereGeometry(0.28, 10, 8), solid(0xe8c020, 0.3, 0.9), cx, py + 3.9, cz + 2.7);
    bb.box(signMat('新東京神社', '#3a2a1a', '#f0d890', false), cx, py + 4.8, cz + 1.4, 3, 0.8, 0.15);
    // 木
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2,
        r = 10 + rng.range(0, 14);
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r;
      if (z > cz + 8 && Math.abs(x - cx) < 6) continue;
      tree(bb, x, hAt(x, z), z, rng.range(1.2, 1.8), 3, rng);
    }
    for (let i = 0; i < 6; i++) {
      w.spawns.push({ x: cx + rng.range(-7, 7), y: py + 0.4, z: cz + rng.range(-7, 7), kind: 'street' });
      w.coinSpots.push({ x: cx + rng.range(-8, 8), y: py + 0.9, z: cz + rng.range(-8, 8) });
    }
    // 麓の広場: 駐車場側の鳥居
    for (let i = 0; i < 10; i++) {
      const a = rng.range(0, PI * 2),
        r = rng.range(14, 30);
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r;
      w.coinSpots.push({ x, y: hAt(x, z) + 0.5, z });
    }
  }

  // ===== 外周フェンス =====
  for (const s of [-1, 1]) {
    const F = EXT - 2;
    for (let t = -F; t < F; t += 4) {
      B(s * F, t).bx(solid(0x6a7078, 0.5, 0.6), s * F - 0.05, 0, t, s * F + 0.05, 3, t + 3.9);
      B(t, s * F).bx(solid(0x6a7078, 0.5, 0.6), t, 0, s * F - 0.05, t + 3.9, 3, s * F + 0.05);
    }
  }

  // ===== スタート地点: 道路 =====
  const sps: [number, number][] = [];
  for (const a of RCS) for (const b2 of RCS) if (!(b2 > 85 && b2 < 155)) sps.push([a + 4, b2 + 4]);
  rng.shuffle(sps);
  for (const [x, z] of sps) w.starts.push({ x, y: 0, z });
  // 道路上のコイン
  for (let i = 0; i < 120; i++) {
    const rc = rng.pick(RCS),
      t = rng.range(-EXT + 10, EXT - 10);
    const hz = rng.chance(0.5);
    const x = hz ? t : rc + rng.range(-6, 6),
      z = hz ? rc + rng.range(-6, 6) : t;
    if ((z > 95 && z < 145) || RCS.some((r) => Math.abs((hz ? x : z) - r) < 8)) continue;
    w.coinSpots.push({ x, y: 0.5, z });
    if (rng.chance(0.4)) w.spawns.push({ x: x + 2, y: 0, z, kind: 'street' });
  }

  // === ビルダー出力 ===
  for (const c of chunks) w.group.add(c.build(true, true));
  for (const g of glassChunks) {
    const grp = g.build(false, false);
    grp.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).renderOrder = 2;
    });
    w.group.add(grp);
  }
  void plant;
  void konbini;
  flushProps(w.group);
  return w;
}
