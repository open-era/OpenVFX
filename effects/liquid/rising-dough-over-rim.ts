import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { doughBowl, doughPool } from '../../shapes/rising-dough.ts';

type Params = 'width' | 'dome' | 'spill' | 'lobes' | 'drips' | 'rise' | 'steam';

// World height of the bowl rim and the half-height of the bowl shape quad, as shares of the bowl half-width W.
const RIM_H = 0.904;
const FOOT_HALF = 0.658;
const DURATION = 2.6;
const DOME_DUR = 2.25;
const SPILL_DUR = 1.5;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, dome, spill, lobes, drips, rise, steam } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const rimH = RIM_H * W;
  const h0 = rimH - 0.17 * W;
  const domeW = W * dome;
  const D = DURATION;

  // Timeline anchored on the rise phase, so the spill and the drops always follow the dome.
  const spillAt = Math.max(0.26, rise - 0.14);
  const domeDur = DOME_DUR;
  const uPeak = clamp01(rise / domeDur);

  // Dome grows quickly out of the mouth, holds, then dissolves away before the end.
  const domeSize = (u: number): number => {
    if (u <= uPeak) return 0.12 + 0.88 * ease.outCubic(clamp01(u / uPeak));
    if (u <= 0.78) return 1;
    return 1 - 0.88 * ease.inCubic(clamp01((u - 0.78) / 0.22));
  };
  const domeErode = (u: number): number => ease.inOut(clamp01((u - 0.80) / 0.16));
  const lobeSize = (u: number): number => {
    const grow = 0.30 + 0.70 * ease.outCubic(clamp01(u / 0.28));
    const sink = 1 - 0.32 * ease.inCubic(clamp01((u - 0.55) / 0.38));
    return grow * sink;
  };
  const lobeErode = (u: number): number => ease.inOut(clamp01((u - 0.58) / 0.30));
  const lobeTilt = (u: number): number => 0.06 + 0.36 * ease.outCubic(clamp01(u / 0.50));
  const poolAt = rise + 0.45;
  const poolDur = Math.min(1.5, D - poolAt - 0.06);
  const poolGrow = (u: number): number =>
    (0.34 + 0.66 * ease.outCubic(clamp01(u / 0.55))) * (1 - ease.inCubic(clamp01((u - 0.72) / 0.26)));
  const poolAlpha = keys([0, 0.2], [0.18, 1], [0.74, 1], [0.96, 0], [1, 0]);
  const steamEnv = fade(0.24, 0.48);

  // 1. Warm floury steam rising behind the loaf: a volumetric box in 3D with the billow bank as its flat shape.
  if (steam > 0) {
    fx.volume({
      name: 'steam',
      material: 'steam',
      fallback: billow,
      at: 0.18,
      dur: 2.2,
      pos: u => [W * 0.18 * Math.sin(u * 3.6 + 0.5), W * (1.24 + 0.42 * ease.outCubic(u))],
      size: u => W * (0.32 + 0.26 * ease.outCubic(u)),
      thickness: 0.9,
      density: u => Math.min(1, steam * 0.9 * steamEnv(u)),
      turbulence: 0.85,
      flow: 0.55,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.2,
      alpha: steamEnv,
      p: { age: u => 0.06 + 0.42 * u, light: u => 2.0 - 0.7 * u, relief: 1 },
    });
  }

  // 2. Puddle of spilled dough spreading on the floor round the foot of the bowl.
  fx.shape(doughPool, {
    name: 'pool',
    space: 'ground',
    at: poolAt,
    dur: poolDur,
    pos: u => [0, -W * (0.04 + 0.10 * u)],
    size: [u => W * 1.2 * poolGrow(u), u => W * 0.52 * poolGrow(u)],
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    alpha: poolAlpha,
    glow: 0.12,
    p: { radius: 0.82, spread: 0.85 + 0.15 * spill, sheen: 1 },
  });

  // 3. The mixing bowl: the prop object the dough rises out of.
  const bowlAlpha = keys([0, 1], [0.88, 1], [0.97, 0], [1, 0]);
  fx.shape(doughBowl, {
    name: 'bowl',
    dur: D,
    pos: [0, FOOT_HALF * (W / 0.95)],
    size: [W / 0.95, FOOT_HALF * (W / 0.95)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: bowlAlpha,
    glow: 0.1,
    p: { sheen: 1 },
  });

  // 4. The dough dome swelling out of the mouth and above the rim: a 3D hemisphere mesh.
  fx.mesh({
    name: 'dome',
    geometry: 'dome',
    dur: domeDur,
    pos: [0, 0, h0],
    size: u => domeW * domeSize(u),
    variation: 0,
    rot: fx.rand.range(0, TAU),
    erode: domeErode,
    rim: 1.15,
    emissive: 0.1,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    fallback: {
      shape: disc,
      spec: {
        dur: domeDur,
        pos: u => [0, 0.866 * (h0 + 0.72 * domeW * domeSize(u))],
        size: u => domeW * domeSize(u) * 0.94,
        color: 'primary',
        color2: 'core',
        alpha: u => 1 - ease.inOut(clamp01((u - 0.82) / 0.14)),
      },
    },
  });

  // 5. Thick sticky folds rolling over the front rim and sagging down the side: rounded 3D lobes.
  const nLobes = Math.max(2, Math.round(lobes));
  const arc = 1.95;
  for (let i = 0; i < nLobes; i++) {
    const t = nLobes > 1 ? (i / (nLobes - 1)) * 2 - 1 : 0;
    const theta = -Math.PI / 2 + t * (arc / 2);
    const rr = 0.94 * W;
    const lx = Math.cos(theta) * rr;
    const laway = Math.sin(theta) * rr;
    const lh = rimH + 0.02 * W;
    const start = spillAt + i * 0.045;
    const lobeDur = Math.min(SPILL_DUR, D - start - 0.10);
    fx.mesh({
      name: 'spill',
      geometry: 'dome',
      at: start,
      dur: lobeDur,
      pos: [lx, laway, lh],
      radius: 0.04 * W,
      size: u => 0.46 * W * lobeSize(u),
      variation: 0.38,
      speed: 0.26 * W,
      lift: 0.30 * W * (1 - 0.35 * t * t) * (calm ? 0.65 : 1),
      gravity: 1.6 * W * spill * (calm ? 0.8 : 1),
      drag: 1.5,
      spin: calm ? 0.12 : 0.4,
      tilt: u => lobeTilt(u) * (0.88 + 0.12 * Math.abs(t)) * (calm ? 0.8 : 1),
      erode: lobeErode,
      rim: 1.05,
      emissive: 0.08,
      color: 'core',
      color2: 'secondary',
      color3: 'accent',
      fallback: {
        shape: disc,
        spec: {
          at: start,
          dur: lobeDur,
          pos: [lx, 0.5 * laway + 0.866 * lh],
          size: u => 0.44 * W * lobeSize(u),
          color: 'primary',
          color2: 'secondary',
          alpha: u => clamp01((1 - u) / 0.3),
        },
      },
    });
  }

  // 6. Sticky drops sliding down the front of the bowl from the lip: 3D flight with a planar box for flat hosts.
  fx.sprites({
    name: 'drips',
    sprite: 'mote',
    at: rise + 0.06,
    emit: 0.68,
    count: Math.round(drips * fx.intensity),
    life: [0.40, 0.64],
    from: { shape: 'box', w: 1.6 * W, h: 0.10 * W, at: [0, 0.42 * W] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.42 * W, 0.62 * W], r: 0.2 * W }, tilt: 0.15, dragZ: 1.4, flowZ: 0 },
    dir: -Math.PI / 2,
    spread: 1.4,
    speed: [0.25 * W, 0.85 * W],
    gravity: 4.8 * W * (calm ? 0.85 : 1),
    drag: 1.5,
    size: [0.045 * W, 0.095 * W],
    aspect: [0.85, 1.35],
    rot: [-0.6, 0.6],
    spin: [-1.5, 1.5],
    sizeOver: keys([0, 0.45], [0.15, 1], [0.72, 0.9], [1, 0.3]),
    alphaOver: fade(0.1, 0.5),
    color: ['core', 'primary', 'secondary'],
    glow: 0.25,
  });

  // 7. Sounds: a soft swell while the dough rises, a wet drip as it folds over, a bubble as it pools.
  fx.sound('rise', { volume: 0.55, pitch: 0.9 });
  fx.sound('drip', { at: spillAt, volume: 0.5, pitch: 0.8 });
  fx.sound('bubble', { at: poolAt, volume: 0.35, pitch: 0.7 });
}

export default defineEffect({
  id: 'liquid.rising-dough-over-rim',
  title: 'Rising dough spilling over the rim',
  category: 'liquid',
  use: 'Play on a mixing bowl in a kitchen as bread dough swells above the rim, folds over the side and pools.',
  find: {
    en: [
      'rising dough spilling over rim',
      'dough doming over bowl',
      'bread dough overflowing bowl',
      'sticky dough spill',
      'overproofed dough rising',
    ],
    zh: ['面团溢出碗沿', '发面鼓起溢出', '面团发酵膨起', '面包面团漫出碗', '粘稠面团溢出'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.58,
  extentMax: 1.85,
  center: [0, 0.52],
  kind: 'liquid',
  objects: ['bowl'],
  params: {
    width: { default: 0.92, min: 0.8, max: 1.05, about: 'Half-width of the bowl and the dough at the rim.' },
    dome: { default: 0.92, min: 0.55, max: 1.18, about: 'Height of the risen dough dome, in bowl half-widths.' },
    spill: { default: 1, min: 0.55, max: 1.25, about: 'How far the sticky folds sag down the side of the bowl.' },
    lobes: { default: 3, min: 2, max: 4, about: 'Number of thick dough folds rolling over the front rim.' },
    drips: { default: 80, min: 24, max: 150, about: 'Number of sticky drops sliding down the bowl side.' },
    rise: { default: 0.8, min: 0.45, max: 1.1, about: 'Seconds the dough takes to dome above the rim.' },
    steam: { default: 0.7, min: 0, max: 1.2, about: 'Opacity of the warm floury steam; 0 for none.' },
  },
  variants: {
    souffle: {
      about: 'A tall airy dome swells slowly and barely spills over the rim.',
      params: { dome: 1.18, spill: 0.55, lobes: 2, drips: 40, rise: 1.05, steam: 1 },
      speed: 0.9,
    },
    stickyBun: {
      about: 'A heavy sticky dough creeps far down the bowl with many folds and drops.',
      params: { dome: 0.82, spill: 1.25, lobes: 4, drips: 150, steam: 0.35, rise: 0.65 },
    },
    ryeLoaf: {
      about: 'A smaller dark rye loaf rises modestly with a light warm steam.',
      colors: ['#b98a54', '#6a4526', '#e8c98f', '#fff2d8'],
      params: { width: 0.82, dome: 0.78, spill: 0.85, steam: 0.45 },
    },
    overproofed: {
      about: 'A runaway overproofed batch surges up fast and spills everywhere.',
      params: { dome: 1.15, spill: 1.25, lobes: 4, drips: 135, rise: 0.45, steam: 0.9 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
