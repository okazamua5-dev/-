import * as THREE from 'three';
import { RNG } from './util';

export const TW = 7.2; // ファサード1タイルの幅(m)
export const TH = 3.6; // 1階分の高さ(m)

function cv(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function toTex(c: HTMLCanvasElement, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
const grey = (v: number) => {
  const g = Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${g},${g},${g})`;
};
function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, rng: RNG, dark = true) {
  for (let i = 0; i < n; i++) {
    const v = dark ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${rng.range(0.02, a)})`;
    const s = rng.range(1, 3);
    g.fillRect(rng.range(0, w), rng.range(0, h), s, s);
  }
}

type Ch = [string, number, number];

function paintFacade(style: string, pass: number): HTMLCanvasElement {
  const c = cv(512, 256);
  const g = c.getContext('2d')!;
  const rng = new RNG(style.length * 77 + 3);
  const F = (ch: Ch, x: number, y: number, w: number, h: number) => {
    g.fillStyle = pass === 0 ? ch[0] : grey(ch[pass] as number);
    g.fillRect(x, y, w, h);
  };
  const GL = (x: number, y: number, w: number, h: number, c1: string, c2: string, rough = 0.06) => {
    if (pass === 0) {
      const gr = g.createLinearGradient(x, y, x + w * 0.6, y + h);
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.fillRect(x, y, w, h);
      // 反射のハイライト
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath();
      g.moveTo(x, y + h * 0.6);
      g.lineTo(x + w * 0.5, y);
      g.lineTo(x + w * 0.75, y);
      g.lineTo(x, y + h * 0.9);
      g.fill();
    } else F(['', rough, 0.95], x, y, w, h);
  };
  switch (style) {
    case 'glass': {
      F(['#33444f', 0.5, 0.3], 0, 0, 512, 256);
      for (let i = 0; i < 4; i++) {
        GL(i * 128 + 4, 4, 120, 176, '#78b3c9', '#2a5468');
        F(['#46555e', 0.45, 0.7], i * 128 + 4, 184, 120, 68);
        F(['#9aa8b0', 0.3, 0.9], i * 128 + 4, 184, 120, 3);
      }
      for (let i = 0; i < 4; i++) F(['#c9d1d6', 0.3, 0.9], i * 128, 0, 5, 256);
      F(['#c9d1d6', 0.3, 0.9], 0, 0, 512, 5);
      F(['#c9d1d6', 0.3, 0.9], 0, 180, 512, 5);
      break;
    }
    case 'tile': {
      F(['#cdbca3', 0.85, 0], 0, 0, 512, 256);
      if (pass === 0) {
        g.strokeStyle = 'rgba(90,70,50,0.18)';
        for (let y = 0; y < 256; y += 16) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(512, y);
          g.stroke();
        }
        for (let x = 0; x < 512; x += 32) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, 256);
          g.stroke();
        }
        speckle(g, 512, 256, 900, 0.1, rng);
      }
      for (const wx of [40, 296]) {
        F(['#f1f1ee', 0.5, 0.1], wx - 8, 44, 192, 140);
        GL(wx, 52, 84, 124, '#6e8e9e', '#2d4655');
        GL(wx + 92, 52, 84, 124, '#6e8e9e', '#2d4655');
        if (pass === 0 && rng.chance(0.6)) {
          g.fillStyle = 'rgba(230,220,200,0.75)';
          g.fillRect(wx + 92, 52, 84, rng.range(30, 80));
        }
        F(['#a89f8c', 0.8, 0], wx - 14, 184, 204, 12);
        F(['#a89f8c', 0.8, 0], wx - 14, 34, 204, 10);
      }
      F(['#8c8372', 0.9, 0], 0, 244, 512, 12);
      break;
    }
    case 'apt': {
      F(['#eee9df', 0.9, 0], 0, 0, 512, 256);
      if (pass === 0) speckle(g, 512, 256, 700, 0.08, rng);
      for (const wx of [24, 280]) {
        F(['#9ba2a7', 0.4, 0.8], wx, 56, 208, 130);
        GL(wx + 5, 61, 98, 120, '#5f808f', '#294452');
        GL(wx + 109, 61, 94, 120, '#5f808f', '#294452');
        if (pass === 0 && rng.chance(0.5)) {
          g.fillStyle = 'rgba(240,210,170,0.6)';
          g.fillRect(wx + 109, 61, 94, 120);
        }
      }
      F(['#d6dce0', 0.4, 0.8], 0, 160, 512, 6);
      F(['#d6dce0', 0.4, 0.8], 0, 214, 512, 6);
      for (let x = 0; x < 512; x += 14) F(['#c9d0d4', 0.4, 0.8], x, 166, 3, 48);
      F(['#cfc9bd', 0.9, 0], 0, 222, 512, 34);
      F(['#b9b2a4', 0.9, 0], 0, 246, 512, 10);
      break;
    }
    case 'office': {
      F(['#a2a7a8', 0.92, 0], 0, 0, 512, 256);
      if (pass === 0) speckle(g, 512, 256, 1200, 0.1, rng);
      F(['#5f6466', 0.8, 0.1], 0, 0, 512, 22);
      GL(0, 46, 512, 150, '#27414f', '#101e27', 0.04);
      for (let i = 0; i <= 4; i++) F(['#6d7377', 0.5, 0.6], i * 128 - 2, 40, 6, 162);
      F(['#6d7377', 0.5, 0.6], 0, 40, 512, 6);
      F(['#6d7377', 0.5, 0.6], 0, 196, 512, 6);
      F(['#7b8083', 0.9, 0], 0, 232, 512, 24);
      break;
    }
    case 'brick': {
      F(['#bfb5a8', 0.95, 0], 0, 0, 512, 256);
      const cols = ['#8e4a3a', '#9b5443', '#7f4033', '#a35a46', '#86463a'];
      for (let y = 0; y < 256; y += 12)
        for (let x = (y / 12) % 2 ? -16 : 0; x < 512; x += 32) {
          if (pass === 0) {
            g.fillStyle = rng.pick(cols);
            g.fillRect(x + 1, y + 1, 30, 10);
          } else F(['', 0.9, 0], x + 1, y + 1, 30, 10);
        }
      for (const wx of [50, 300]) {
        F(['#d8d3c8', 0.8, 0], wx - 12, 34, 172, 12);
        F(['#f0efe9', 0.5, 0.1], wx - 6, 46, 160, 150);
        GL(wx, 52, 72, 138, '#6a8794', '#25414f');
        GL(wx + 80, 52, 72, 138, '#6a8794', '#25414f');
        F(['#d8d3c8', 0.8, 0], wx - 12, 196, 172, 12);
      }
      break;
    }
    case 'dark': {
      F(['#15191d', 0.3, 0.7], 0, 0, 512, 256);
      for (let i = 0; i < 8; i++) GL(i * 64 + 6, 4, 52, 190, '#25333e', '#05090d', 0.03);
      for (let i = 0; i < 8; i++) F(['#aab3b9', 0.25, 0.95], i * 64, 0, 4, 256);
      F(['#aab3b9', 0.25, 0.95], 0, 196, 512, 4);
      F(['#2a2f33', 0.5, 0.6], 0, 200, 512, 56);
      break;
    }
    case 'store': {
      F(['#e9e9e6', 0.5, 0.1], 0, 0, 512, 256);
      F(['#3d4348', 0.55, 0.3], 0, 218, 512, 38);
      for (let i = 0; i < 3; i++) {
        GL(i * 171 + 8, 38, 156, 174, '#a9d2e0', '#4d7e92', 0.03);
        F(['#bfc6cb', 0.3, 0.9], i * 171 + 3, 32, 5, 186);
      }
      F(['#bfc6cb', 0.3, 0.9], 509, 32, 3, 186);
      F(['#bfc6cb', 0.3, 0.9], 0, 32, 512, 6);
      F(['#bfc6cb', 0.3, 0.9], 0, 212, 512, 6);
      F(['#2d5fa8', 0.5, 0.1], 0, 0, 512, 28);
      F(['#f2f2f2', 0.5, 0.1], 0, 28, 512, 4);
      break;
    }
    case 'shutter': {
      F(['#9aa1a6', 0.42, 0.85], 0, 0, 512, 256);
      for (let y = 0; y < 256; y += 8) F(['#7d8489', 0.5, 0.8], 0, y, 512, 2);
      F(['#5e656a', 0.5, 0.8], 0, 238, 512, 18);
      F(['#222', 0.6, 0.2], 240, 200, 30, 8);
      if (pass === 0) {
        speckle(g, 512, 256, 400, 0.15, rng);
        g.fillStyle = 'rgba(40,40,40,0.35)';
        g.fillRect(40, 60, 70, 40);
      }
      break;
    }
    case 'plaster': {
      F(['#e4d9c6', 0.92, 0], 0, 0, 512, 256);
      if (pass === 0) speckle(g, 512, 256, 1500, 0.12, rng);
      for (const wx of [60, 316]) {
        F(['#5b4a3c', 0.6, 0.1], wx - 6, 50, 148, 140);
        GL(wx, 56, 66, 128, '#6e8e9e', '#2d4655');
        GL(wx + 72, 56, 64, 128, '#6e8e9e', '#2d4655');
        F(['#cbbfa8', 0.8, 0], wx - 12, 190, 160, 10);
      }
      break;
    }
  }
  if (pass === 0) {
    // 汚れ・雨だれ
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(30,30,30,${rng.range(0.02, 0.06)})`;
      g.fillRect(rng.range(0, 512), rng.range(0, 150), rng.range(2, 6), rng.range(40, 120));
    }
  }
  return c;
}

const facadeCache = new Map<string, THREE.MeshStandardMaterial>();
export function facade(style: string): THREE.MeshStandardMaterial {
  let m = facadeCache.get(style);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    map: toTex(paintFacade(style, 0)),
    roughnessMap: toTex(paintFacade(style, 1), false),
    metalnessMap: toTex(paintFacade(style, 2), false),
    roughness: 1,
    metalness: 1,
    side: THREE.DoubleSide,
  });
  facadeCache.set(style, m);
  return m;
}

const solidCache = new Map<string, THREE.MeshStandardMaterial>();
export function solid(color: number | string, rough = 0.7, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const k = `${color}|${rough}|${metal}|${JSON.stringify(extra)}`;
  let m = solidCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color as THREE.ColorRepresentation), roughness: rough, metalness: metal, ...extra });
    solidCache.set(k, m);
  }
  return m;
}

export const glassMat = () =>
  solid(0x9fd0e6, 0.04, 0.9, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });

function procTex(name: string): THREE.CanvasTexture {
  const rng = new RNG(name.length * 131 + name.charCodeAt(0));
  const c = cv(256, 256);
  const g = c.getContext('2d')!;
  switch (name) {
    case 'concrete': {
      g.fillStyle = '#a7a8a6';
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, 4000, 0.18, rng);
      speckle(g, 256, 256, 1500, 0.1, rng, false);
      break;
    }
    case 'sidewalk': {
      g.fillStyle = '#b4b0a8';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64)
        for (let x = 0; x < 256; x += 64) {
          g.fillStyle = `rgb(${170 + rng.int(0, 20)},${166 + rng.int(0, 20)},${158 + rng.int(0, 18)})`;
          g.fillRect(x + 2, y + 2, 60, 60);
        }
      speckle(g, 256, 256, 2500, 0.12, rng);
      break;
    }
    case 'asphalt': {
      g.fillStyle = '#3b3d40';
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, 6000, 0.25, rng);
      speckle(g, 256, 256, 2500, 0.15, rng, false);
      break;
    }
    case 'floor': {
      g.fillStyle = '#c9cbc7';
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, 2200, 0.08, rng);
      g.strokeStyle = 'rgba(60,60,60,0.35)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, 256, 256);
      break;
    }
    case 'woodfloor': {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = `rgb(${150 + rng.int(-14, 14)},${104 + rng.int(-10, 10)},${62 + rng.int(-8, 8)})`;
        g.fillRect(0, i * 32, 256, 32);
        g.fillStyle = 'rgba(40,20,5,0.5)';
        g.fillRect(0, i * 32, 256, 1.5);
        for (let j = 0; j < 30; j++) {
          g.strokeStyle = `rgba(70,40,15,${rng.range(0.05, 0.2)})`;
          g.beginPath();
          const y = i * 32 + rng.range(2, 30);
          g.moveTo(0, y);
          g.lineTo(256, y + rng.range(-1, 1));
          g.stroke();
        }
        g.fillStyle = 'rgba(40,20,5,0.5)';
        g.fillRect(rng.range(0, 256), i * 32, 1.5, 32);
      }
      break;
    }
    case 'carpet': {
      g.fillStyle = '#5b6a7a';
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, 9000, 0.25, rng);
      speckle(g, 256, 256, 4000, 0.15, rng, false);
      break;
    }
    case 'grass': {
      g.fillStyle = '#5c8a3a';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${rng.int(40, 110)},${rng.int(110, 170)},${rng.int(30, 70)},0.35)`;
        g.fillRect(rng.range(0, 256), rng.range(0, 256), 1.5, rng.range(2, 6));
      }
      break;
    }
    case 'wood': {
      g.fillStyle = '#9a6a3c';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = `rgba(${rng.int(50, 90)},30,10,${rng.range(0.1, 0.35)})`;
        g.lineWidth = rng.range(0.5, 2);
        g.beginPath();
        const y = rng.range(0, 256);
        g.moveTo(0, y);
        g.bezierCurveTo(80, y + rng.range(-8, 8), 160, y + rng.range(-8, 8), 256, y + rng.range(-4, 4));
        g.stroke();
      }
      break;
    }
    case 'brushed': {
      g.fillStyle = '#b9bdc1';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const v = rng.int(120, 235);
        g.strokeStyle = `rgba(${v},${v},${v + 4},0.3)`;
        g.beginPath();
        const y = rng.range(0, 256);
        g.moveTo(0, y);
        g.lineTo(256, y);
        g.stroke();
      }
      break;
    }
    case 'fabric': {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 3) {
        g.fillStyle = y % 6 ? '#9a9a9a' : '#6a6a6a';
        g.fillRect(0, y, 256, 1.5);
      }
      for (let x = 0; x < 256; x += 3) {
        g.fillStyle = x % 6 ? 'rgba(160,160,160,0.5)' : 'rgba(80,80,80,0.5)';
        g.fillRect(x, 0, 1.5, 256);
      }
      // シワ
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(${rng.pick([30, 220])},${rng.pick([30, 220])},${rng.pick([30, 220])},0.25)`;
        g.lineWidth = rng.range(1, 4);
        g.beginPath();
        const x = rng.range(0, 256),
          y = rng.range(0, 256);
        g.moveTo(x, y);
        g.quadraticCurveTo(x + rng.range(-40, 40), y + rng.range(-20, 20), x + rng.range(-60, 60), y + rng.range(10, 60));
        g.stroke();
      }
      break;
    }
    case 'road': {
      g.fillStyle = '#34363a';
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, 7000, 0.3, rng);
      break;
    }
  }
  const t = toTex(c, name !== 'fabric');
  return t;
}
const tcache = new Map<string, THREE.CanvasTexture>();
export function tex(name: string, rx = 1, ry = 1) {
  let t = tcache.get(name);
  if (!t) tcache.set(name, (t = procTex(name)));
  const c = t.clone();
  c.needsUpdate = true;
  c.repeat.set(rx, ry);
  return c;
}

const texMatCache = new Map<string, THREE.MeshStandardMaterial>();
/** タイル貼りマテリアル（UVはビルダーのtileで1m=1/タイルサイズ） */
export function tmat(name: string, rough = 0.85, metal = 0, tint?: number) {
  const k = name + rough + metal + tint;
  let m = texMatCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: tex(name), roughness: rough, metalness: metal, color: tint ?? 0xffffff });
    texMatCache.set(k, m);
  }
  return m;
}
export function fabricMat(color: number | string, rough = 0.92) {
  const k = 'fab' + color;
  let m = texMatCache.get(k);
  if (!m) {
    const bm = tex('fabric', 3, 3);
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color as THREE.ColorRepresentation), roughness: rough, metalness: 0, bumpMap: bm, bumpScale: 1.2 });
    texMatCache.set(k, m);
  }
  return m;
}

const fontStack = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo",sans-serif';
const signCache = new Map<string, THREE.MeshStandardMaterial>();
export function signMat(text: string, bg: string, fg: string, vertical = false, glow = true): THREE.MeshStandardMaterial {
  const k = text + bg + fg + vertical;
  let m = signCache.get(k);
  if (m) return m;
  const W = vertical ? 128 : 512,
    H = vertical ? 512 : 128;
  const c = cv(W, H);
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (vertical) {
    const chars = [...text];
    const sz = Math.min(92, (H - 40) / chars.length);
    g.font = `900 ${sz}px ${fontStack}`;
    chars.forEach((ch, i) => g.fillText(ch, W / 2, 20 + sz * (i + 0.5)));
  } else {
    const sz = Math.min(88, (W - 40) / [...text].length);
    g.font = `900 ${sz}px ${fontStack}`;
    g.fillText(text, W / 2, H / 2 + 4);
  }
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.1, emissive: glow ? new THREE.Color(0xffffff) : new THREE.Color(0), emissiveMap: glow ? t : null, emissiveIntensity: glow ? 0.45 : 0 });
  signCache.set(k, m);
  return m;
}

export function labelMat(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, rough = 0.6) {
  const c = cv(w, h);
  draw(c.getContext('2d')!, w, h);
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
}

export function makeSkyEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const g = new THREE.SphereGeometry(50, 32, 16);
  const cols: number[] = [];
  const pos = g.attributes.position;
  const top = new THREE.Color(0x4f8fe0),
    hor = new THREE.Color(0xdfeaf5),
    bot = new THREE.Color(0x6f6a62);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 50;
    const c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(bot, Math.min(1, -y * 3));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 4.6) }));
  sun.position.set(30, 30, 20);
  scene.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.02);
  pm.dispose();
  return rt.texture;
}
