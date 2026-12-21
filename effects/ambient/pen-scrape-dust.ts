import { clamp01, defineEffect, ease, fade, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { paperScrape, penNib } from '../../shapes/pen-scrape-dust.ts';

type Params =
  | 'length'
  | 'strokeTime'
  | 'roughness'
  | 'scratchWidth'
  | 'fibres'
  | 'dust'
  | 'dustSize'
  | 'nibSize';

const DURATION = 1.5;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays. In `calm` mode the nib does not rock, and the scraped
 * fibres and dust lift gently and fall close to the line instead of scattering wide.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.length;
  const T = fx.p.strokeTime;
  const rough = fx.p.roughness;
  const w = fx.p.scratchWidth;
  const fibres = fx.p.fibres;
  const dust = fx.p.dust;
  const dustSize = fx.p.dustSize;
  const nibSize = fx.p.nibSize;

  // Per-play phase: the hand wobble of the scratch and the nib is different on every seed.
  const phase = fx.rand.next();
  const ph = phase * TAU;

  // ---- timing: approach, scrape, nib lift, the dry scratch lingers and then wipes away from its start
  const t0 = 0.10;
  const strokeEnd = t0 + T;
  const liftDur = 0.30;
  const nibDur = strokeEnd + liftDur;
  const eraseStart = strokeEnd + 0.16;
  const eraseDur = Math.min(0.36, DURATION - 0.08 - eraseStart);
  const eraseEnd = eraseStart + eraseDur;

  // ---- geometry: the stroke runs along +x from -L/2 to +L/2, wobbling slightly up and down
  const x0 = -L / 2;
  const x1 = L / 2;
  const halfH = 2.8 * w;
  const jitter = (s: number): number => {
    const sum = Math.sin(s * 19 + ph) * 0.55 + Math.sin(s * 43 + ph * 2.3) * 0.30 + Math.sin(s * 97 + ph * 4.1) * 0.15;
    return sum * 0.5 * rough;
  };
  const lineY = (s: number): number => jitter(s) * halfH;
  const strokeAt = (s: number): Vec2 => [x0 + (x1 - x0) * s, lineY(s)];
  const progress = (t: number): number => clamp01((t - t0) / T);

  // ---- 1. The dry scraped groove lying flat on the paper/desk: revealed by the nib, erased from the start once it lifts
  fx.shape(paperScrape, {
    name: 'scratch',
    space: 'ground',
    dur: eraseEnd,
    pos: [0, 0, 0.02],
    facing: 'floor',
    size: [L / 1.72, halfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.18,
    p: {
      head: (u) => progress(u * eraseEnd),
      tail: (u) => {
        const t = u * eraseEnd;
        if (t <= eraseStart) return 0;
        return Math.min(1.05, (t - eraseStart) / (eraseDur * 0.94));
      },
      rough,
      phase,
    },
  });

  // ---- 2. The pen nib: stands upright at a natural writing lean and rides the wobbling floor groove
  const S0 = 0.50 * nibSize;
  const lean = -0.24;
  const nibLen = Math.hypot(0.28, 0.96);
  const nibN = [0, 0.28 / nibLen, 0.96 / nibLen] as const;
  const nibState = (t: number): { tx: number; ty: number; tz: number; rot: number; scale: number } => {
    if (t < t0) {
      const q = clamp01(t / t0);
      return { tx: x0, ty: 0.02 + 0.30 * (1 - ease.outCubic(q)), tz: -lineY(0), rot: lean - 0.10 * (1 - q), scale: 1 };
    }
    if (t <= strokeEnd) {
      const s = progress(t);
      const rock = calm ? 0 : 0.035 * Math.sin(s * TAU * 2.5 + ph);
      return { tx: x0 + (x1 - x0) * s, ty: 0.02, tz: -lineY(s), rot: lean + rock, scale: 1 };
    }
    const q = clamp01((t - strokeEnd) / liftDur);
    const out = ease.outCubic(q);
    const shrink = Math.max(0, 1 - ease.in(clamp01((q - 0.40) / 0.60)));
    return { tx: x1 + 0.20 * out, ty: 0.02 + 0.36 * out, tz: -lineY(1) + 0.16 * out, rot: lean - 0.14 * out, scale: shrink };
  };
  fx.shape(penNib, {
    name: 'nib',
    dur: nibDur,
    pos: (u) => {
      const n = nibState(u * nibDur);
      const s = S0 * n.scale;
      const ly = 0.82 * s * Math.cos(n.rot);
      return [n.tx - 0.82 * s * Math.sin(n.rot), n.ty + ly * nibN[2], n.tz - ly * nibN[1]] as const;
    },
    facing: nibN,
    size: (u) => S0 * nibState(u * nibDur).scale,
    rot: (u) => nibState(u * nibDur).rot,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.10,
    p: { shine: (u) => 1 + 0.18 * Math.sin(u * TAU * 2) },
  });

  // ---- 3. Scraped paper fibres curling up off the groove in 3D at four stations along the stroke
  const fibrePer = Math.max(1, Math.round((fibres * fx.intensity) / 4));
  for (let i = 0; i < 4; i += 1) {
    const s = (i + 0.5) / 4;
    const at = t0 + s * T;
    const pt0 = strokeAt(s);
    fx.sprites({
      name: 'fibres',
      at,
      dur: 0.50,
      sprite: 'spark',
      count: fibrePer,
      life: [0.26, calm ? 0.34 : 0.44],
      from: { shape: 'point', at: [pt0[0], 0.02] },
      dir: UP,
      spread: calm ? 1.0 : 2.0,
      speed: calm ? [0.36, 0.95] : [0.55, 1.85],
      wobble: { amp: calm ? 0.015 : 0.05, freq: 3 },
      gravity: 2.2,
      drag: 2.0,
      size: [0.038, 0.070],
      aspect: [2.8, 5.6],
      rot: [-0.7, 0.7],
      spin: calm ? [-1.5, 1.5] : [-6, 6],
      color: ['accent', 'core'],
      alphaOver: fade(0.06, 0.52),
      depthOffset: (pt) => -pt0[1] + (pt.r[3]! - 0.5) * (calm ? 0.36 : 1.15) * (0.18 + pt.u),
      glow: 0.7,
    });
  }

  // ---- 4. Fine paper dust motes lifting and settling in 3D at the same stations
  const motePer = Math.max(1, Math.round((dust * fx.intensity) / 4));
  for (let i = 0; i < 4; i += 1) {
    const s = (i + 0.5) / 4;
    const at = t0 + s * T;
    const pt0 = strokeAt(s);
    fx.sprites({
      name: 'dust',
      at,
      dur: 0.62,
      sprite: 'mote',
      count: motePer,
      life: [0.34, 0.56],
      from: { shape: 'point', at: [pt0[0], 0.02] },
      dir: UP,
      spread: calm ? 1.0 : 1.9,
      speed: calm ? [0.28, 0.75] : [0.45, 1.25],
      gravity: 0.55,
      drag: 1.9,
      size: [0.048 * dustSize, 0.105 * dustSize],
      sizeOver: ramp(0.75, 1.25, ease.out),
      color: ['secondary', 'primary'],
      alphaOver: fade(0.06, 0.50),
      depthOffset: (pt) => -pt0[1] + (pt.r[3]! - 0.5) * (calm ? 0.42 : 1.35) * (0.20 + pt.u),
      glow: 0.8,
    });
  }

  // ---- 5. Soft dust puffs lifting off the scrape in 3D
  const puffPer = Math.max(1, Math.round(dust * fx.intensity * 0.04));
  for (let i = 0; i < 4; i += 1) {
    const s = (i + 0.5) / 4;
    const at = t0 + s * T;
    const pt0 = strokeAt(s);
    fx.sprites({
      name: 'dust',
      at,
      dur: 0.56,
      sprite: 'puff',
      count: puffPer,
      life: [0.32, 0.46],
      from: { shape: 'point', at: [pt0[0], 0.02] },
      dir: UP,
      spread: calm ? 0.7 : 1.3,
      speed: calm ? [0.24, 0.50] : [0.42, 0.90],
      gravity: 0.22,
      drag: 1.4,
      size: [0.046 * dustSize, 0.085 * dustSize],
      sizeOver: ramp(0.75, 1.7, ease.out),
      color: ['accent', 'core'],
      alphaOver: fade(0.22, 0.48),
      depthOffset: (pt) => -pt0[1] + (pt.r[3]! - 0.5) * (calm ? 0.30 : 0.95) * (0.25 + pt.u),
      glow: 0.45,
    });
  }

  // ---- 6. Sound: a dry scratch as the nib crosses the paper and a small tick as it lifts
  fx.sound('sweep', { at: t0, volume: 0.5, pitch: 1.3 });
  fx.sound('tick', { at: strokeEnd, volume: 0.22, pitch: 1.45 });
}

export default defineEffect({
  id: 'ambient.pen-scrape-dust',
  title: 'Dry pen scrape',
  category: 'ambient',
  use: 'Place at the start of a pencil or pen mark on dry paper when the nib scrapes up dry fibres and a little paper dust.',
  find: {
    en: ['pen scrape', 'dry paper scrape', 'pen scratch dust', 'nib on paper', 'scratch line', 'paper fibres', 'dry scratch'],
    zh: ['钢笔划纸', '干纸刮擦', '笔尖刮纸', '纸纤维刮痕', '干刮纸屑'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.3,
  kind: 'trace',
  objects: ['nib'],
  params: {
    length: { default: 2.4, min: 1.4, max: 3.2, about: 'How long the scraped line is in units.' },
    strokeTime: { default: 0.55, min: 0.28, max: 0.85, about: 'Seconds the nib takes to cross the paper.' },
    roughness: { default: 0.5, min: 0, max: 1, about: 'How much the scratch and the hand wobble and fray; 0 for a straight line.' },
    scratchWidth: { default: 0.09, min: 0.045, max: 0.16, about: 'Width of the scraped groove in units.' },
    fibres: { default: 16, min: 5, max: 30, about: 'How many paper fibres curl up off the scrape.' },
    dust: { default: 24, min: 6, max: 44, about: 'How many fine dust motes and puffs lift off the paper.' },
    dustSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the lifted dust motes and puffs.' },
    nibSize: { default: 1, min: 0.6, max: 1.3, about: 'Size of the pen nib.' },
  },
  variants: {
    lightFlick: {
      about: 'A quick light flick of the nib leaving a short narrow scratch with few fibres and almost no dust.',
      params: { length: 1.8, strokeTime: 0.32, scratchWidth: 0.055, roughness: 0.35, fibres: 8, dust: 9, dustSize: 0.8, nibSize: 0.9 },
    },
    deepEtch: {
      about: 'A slow heavy scoring pass that tears a wide ragged groove with a dense shower of fibres and thick dust.',
      params: { length: 3.2, strokeTime: 0.8, scratchWidth: 0.16, roughness: 1, fibres: 30, dust: 44, dustSize: 1.35, nibSize: 1.25 },
    },
    dustStorm: {
      about: 'A dusty dry scrape that lifts a big pale cloud of paper dust over a thin scratch.',
      colors: ['#d9c8a2', '#8a6a3c', '#fff6df'],
      params: { length: 2.8, strokeTime: 0.6, scratchWidth: 0.05, roughness: 0.2, fibres: 6, dust: 44, dustSize: 1.5, nibSize: 1 },
    },
    bareScratch: {
      about: 'The scraped groove, fibres and dust appear on their own with the pen nib hidden, for a game that draws its own pen.',
      params: { length: 2.4, strokeTime: 0.5, fibres: 14, dust: 18 },
      parts: { nib: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
