// @ts-nocheck
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCharacter } from './chars3d';

/** キャラ選択画面用の3Dプレビュー（サムネイル生成＋回転表示） */
export class Previewer {
  renderer: any; scene = new THREE.Scene(); camera: any; model: any = null; def: any = null; raf = 0; t = 0; last = 0; canvas: HTMLCanvasElement; w: number; h: number; running = false;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.w = canvas.width; this.h = canvas.height;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1); this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.4;
    this.scene.add(new THREE.HemisphereLight(0xdfeaff, 0x8a7a6a, 1.1));
    const d = new THREE.DirectionalLight(0xfff1dc, 2.4); d.position.set(2.5, 4, 4); this.scene.add(d);
    const r = new THREE.DirectionalLight(0x9ab8ff, 0.8); r.position.set(-3, 2, -2); this.scene.add(r);
    this.camera = new THREE.PerspectiveCamera(30, this.w / this.h, 0.1, 50);
  }
  set(def: any, full = true) {
    if (this.model) { this.scene.remove(this.model.root); this.model = null; }
    this.def = def; this.model = buildCharacter(def); this.model.setTint(1); this.scene.add(this.model.root);
    const hgt = def.cm / 100;
    if (full) { this.camera.position.set(0, hgt * 0.54, hgt * 2.05 + 0.35); this.camera.lookAt(0, hgt * 0.5, 0); }
    else { this.camera.position.set(0, hgt * 0.54, hgt * 2.05 + 0.35); this.camera.lookAt(0, hgt * 0.5, 0); }
    for (let i = 0; i < 40; i++) this.model.animate(0.05, { run: 0, atk: -1, style: def.anim, cast: null });
  }
  render() { this.renderer.render(this.scene, this.camera); }
  thumb(def: any, size = [150, 190]) {
    this.renderer.setSize(size[0], size[1], false); this.camera.aspect = size[0] / size[1]; this.camera.updateProjectionMatrix();
    this.set(def, true); this.model.root.rotation.y = 0.5; this.render();
    const url = this.canvas.toDataURL('image/png');
    this.renderer.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    return url;
  }
  start() {
    if (this.running) return; this.running = true; this.last = performance.now();
    const loop = (ts: number) => {
      if (!this.running) return; this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (ts - this.last) / 1000); this.last = ts; this.t += dt;
      if (this.model) {
        const c = this.t % 5.2; const atk = c > 3.6 && c < 4.3 ? (c - 3.6) / 0.7 : -1;
        this.model.animate(dt, { run: 0, atk, style: this.def.anim, combo: 0, cast: null });
        this.model.root.rotation.y = Math.sin(this.t * 0.55) * 0.9 + 0.25;
      }
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  dispose() { this.stop(); this.renderer.dispose(); this.renderer.forceContextLoss && this.renderer.forceContextLoss(); }
}
