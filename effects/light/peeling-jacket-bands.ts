import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { jacketBands, jacketShell } from '../../shapes/peeling-jacket-bands.ts';

const S = 1.5;
const D = 2.0;
const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = unit(v);
  return t * t * (3 - 2 * t);
};
const smoothstep = (a: number, b: number, x: number) => smooth((x - a) / (b - a));

const torsoW = (y: number) => 0.435 + 0.115 * smoothstep(-0.72, 0.34, y) + 0.02 * smoothstep(0.28, 0.42, y);

/** Half the horizontal width of the jacket silhouette at shape height y, for the crease ribbon. */
function halfXAt(y: number): number {
  let m = 0;
  if (y >= -0.80 && y <= 0.505) m = Math.max(m, Math.min(torsoW(y), 0.20 + (0.505 - y) / 0.30));
  for (let i = 0; i <= 82; i++) {
    const t = -0.06 + (0.82 * i) / 82;
    const yc = 0.36 - 0.8947 * t;
    const xc = 0.50 + 0.4474 * t;
    const hw = 0.125 + 0.045 * (1 - smoothstep(0.0, 0.72, t));
    if (Math.abs(y - yc) <= 0.4474 * hw) m = Math.max(m, xc + (0.8947 / 0.4474) * (y - yc));
  }
  if (y >= 0.455 && y <= 0.665) m = Math.max(m, 0.19 + 0.06 * Math.max(y - 0.46, 0));
  return m;
}

type PName = 'span' | 'drop' | 'stripes' | 'width' | 'peel' | 'curl' | 'shine' | 'sparkles' | 'shed' | 'pace';

function make(fx: Fx<PName>, calm: boolean): void {
  const { span, drop, stripes, width, peel, curl, shine, sparkles, shed, pace } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const nStripes = Math.max(1, Math.round(stripes));
  const fit = (u: number) => smooth(u / 0.07) * smooth((0.985 - u) / 0.13);
  const halfW = (u: number) => S * span * fit(u);
  const halfH = (u: number) => S * span * drop * fit(u);
  const bw = S * span;
  const bh = S * span * drop;
  const peelAt = (u: number) => {
    const t0 = unit((u - 0.06) / 0.66);
    const shaped = unit(t0 + (pace - 1) * t0 * (1 - t0));
    return calm ? smooth(unit(t0)) : smooth(shaped);
  };
  const crease = (u: number) => -1.04 + 2.02 * peel * peelAt(u);

  // Revealed inner jacket with the glowing reflective bands, drawn first so the shell covers it.
  fx.shape(jacketBands, {
    name: 'bands', color: 'core', color2: 'primary', color3: 'accent',
    size: [halfW, halfH], glow: 0.7,
    p: { peel: u => crease(u), stripes: nStripes, band: width * k, shine, phase: u => (calm ? u * 0.35 : u) },
  });

  // The peeling outer cloth shell.
  fx.shape(jacketShell, {
    name: 'jacket', color: 'secondary', color2: 'primary', color3: 'accent',
    size: [halfW, halfH], glow: 0.08,
    p: { peel: u => crease(u), roll: curl },
  });

  // The curled fold's bright lip, riding the crease as it sweeps up.
  const curlVis = (u: number) => {
    const y = crease(u);
    return smooth((u - 0.05) / 0.08) * smooth((0.80 - u) / 0.11)
      * smoothstep(-0.86, -0.68, y) * smoothstep(0.78, 0.64, y);
  };
  const ribbonPath = (s: number, u: number): [number, number] => {
    const yBase = crease(u);
    const spanX = Math.max(0.05, halfXAt(yBase) * 0.87);
    const x = (2 * s - 1) * spanX;
    const y = yBase + 0.055 * Math.sin(x * 2.6 + 0.7);
    return [x * halfW(u), y * halfH(u)];
  };
  fx.ribbon({
    name: 'curl', dur: D, path: ribbonPath, tail: 0, head: 1,
    width: u => 0.105 * curl * k * span * fit(u),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
    color: ['accent', 'core', 'primary'], alpha: u => curlVis(u), glow: 0.85, segments: 36,
  });

  // Glints twinkling over the bands as they are uncovered.
  fx.sprites({
    name: 'sparkles', sprite: 'flare', at: 0.24, emit: 1.06,
    count: Math.round(sparkles * fx.intensity), life: [0.30, 0.62],
    from: { shape: 'box', w: 0.98 * bw, h: 0.74 * bh, at: [0, -0.05 * bh] },
    speed: calm ? [0, 0.06] : [0.10, 0.52], drag: 1.3,
    size: [0.026, 0.052], aspect: [1, 1.4], rot: [0, Math.PI],
    sizeOver: u => Math.pow(Math.sin(Math.PI * unit(u)), 0.75),
    alphaOver: u => Math.min(1, u * 5) * Math.min(1, (1 - u) * 5),
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // Small foil chips shed from the peeling edge, falling under gravity.
  if (!calm) {
    fx.sprites({
      name: 'chips', sprite: 'shard', at: 0.26, emit: 0.96,
      count: Math.round(shed * fx.intensity), life: [0.34, 0.60],
      from: { shape: 'line', from: [-0.36 * bw, -0.56 * bh], to: [0.36 * bw, 0.20 * bh] },
      dir: Math.PI / 2, spread: 2.3, speed: [0.8, 2.0], gravity: 5.2, drag: 1.7,
      size: [0.016, 0.034], aspect: [1.3, 2.0], spin: [-9, 9],
      sizeOver: u => Math.min(1, u * 6) * (1 - 0.9 * u * u),
      alphaOver: u => Math.min(1, u * 6) * Math.min(1, (1 - u) * 4),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
  }

  fx.sound('sweep', { at: 0.14, volume: 0.55 });
  fx.sound('shimmer', { at: 0.42, volume: 0.5 });
  fx.sound('sparkle', { at: 0.78, volume: 0.35 });
}

export default defineEffect({
  id: 'light.peeling-jacket-bands',
  title: 'Peeling jacket bands',
  category: 'light',
  use: "Center on a character's torso when a hi-vis jacket shell peels back from the hem and its glowing reflective bands flare alight.",
  find: {
    en: ['peeling jacket glowing reflective bands', 'hi-vis jacket peel reveal', 'glowing reflective safety bands', 'jacket shell curling open', 'reflective jacket strips glow'],
    zh: ['夹克剥开露出反光条', '发光反光带夹克', '反光条夹克脱皮', '夜跑反光夹克'],
  },
  events: ['pickup.powerup', 'pickup.item'],
  timing: 'once',
  duration: D,
  extent: 1.7,
  extentMax: 2.0,
  kind: 'peel',
  objects: ['jacket'],
  params: {
    span: { default: 1, min: 0.82, max: 1.22, about: 'Width of the jacket and its bands.' },
    drop: { default: 1, min: 0.82, max: 1.22, about: 'Height of the jacket from hem to collar.' },
    stripes: { default: 3, min: 1, max: 5, about: 'Number of horizontal reflective bands across the torso.' },
    width: { default: 0.105, min: 0.065, max: 0.155, about: 'Thickness of each reflective band.' },
    peel: { default: 0.62, min: 0.42, max: 0.96, about: 'How far up the jacket the outer shell peels before it holds.' },
    curl: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the rolled fold and its bright lip.' },
    shine: { default: 1, min: 0.45, max: 1.5, about: 'Brightness and glow spill of the reflective bands.' },
    sparkles: { default: 16, min: 6, max: 36, about: 'Number of glints twinkling over the revealed bands.' },
    shed: { default: 10, min: 4, max: 24, about: 'Number of foil chips shed from the peeling edge.' },
    pace: { default: 1, min: 0.72, max: 1.35, about: 'Speed of the peel sweep relative to the middle of the play.' },
  },
  variants: {
    hiviz: {
      about: 'Lime safety bands wrap a slate grey jacket in four broad stripes and peel back high.',
      colors: ['#e6ff35', '#2e3a44', '#8be02a', '#ffffff'],
      params: { stripes: 4, width: 0.14, peel: 0.74, shine: 1.2 },
    },
    storm: {
      about: 'One wide pale-blue band glows across a deep indigo jacket while many glints drift out slowly.',
      colors: ['#7fd8ff', '#24306b', '#b58cff', '#f2fbff'],
      speed: 0.86,
      params: { stripes: 1, width: 0.15, peel: 0.55, sparkles: 30, pace: 0.8, curl: 0.8 },
    },
    ember: {
      about: 'Five narrow orange bands flare fast and hot on a dark plum jacket, shedding many chips.',
      colors: ['#ff7a1f', '#5a1a2e', '#ffd23f', '#fff3c4'],
      params: { stripes: 5, width: 0.07, peel: 0.9, curl: 1.35, pace: 1.3, shed: 22, shine: 1.3 },
    },
    stealth: {
      about: 'A near-black jacket parts slowly to a soft teal band with little glow and only a few glints.',
      colors: ['#39d7c8', '#12161d', '#2a8f9a', '#d9fffb'],
      glow: 0.85,
      params: { stripes: 3, width: 0.075, shine: 0.55, sparkles: 8, shed: 5, curl: 0.68 },
    },
  },
  build(fx) {
    make(fx, !!fx.reduced);
  },
  reduced(fx) {
    make(fx, true);
  },
});
