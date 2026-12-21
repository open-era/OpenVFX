import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wovenDrape } from '../../shapes/woven-cloth-fold.ts';

type Params = 'radius' | 'pleats' | 'weave' | 'plaid' | 'hem' | 'fringe' | 'settle' | 'flutter'
  | 'foldTime' | 'lint' | 'dust' | 'shine';

function foldOver(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const D = fx.duration;
  const start = 0.05;
  const dur = Math.min(p.foldTime * (calm ? 1.1 : 1), 1.38);
  const land = start + dur;
  const open = (u: number) => ease.outCubic(clamp01(u / 0.085));
  const close = (u: number) => ease.smooth(clamp01((0.998 - u) / 0.108));
  const scale = (u: number) => open(u) * close(u);
  const f0 = calm ? 0.52 : 0.2;
  const foldAt = (t: number) => f0 + (1 - f0) * ease.smooth(clamp01((t - start) / dur));
  const ripple = (t: number) => {
    const a = t - land;
    if (a <= 0) return 0;
    return (calm ? 0.3 : 1) * p.settle * Math.exp(-4.2 * a) * Math.sin(10.5 * a);
  };
  const flutter = (t: number) => {
    const a = t - land;
    return (calm ? 0.16 : 1) * p.flutter * (1 - ease.smooth(clamp01(a / 0.32)));
  };
  const sheen = (t: number) => {
    if (p.shine <= 0.001) return -3;
    const a = t - land;
    return -1.95 + 3.9 * ease.smooth(clamp01((a - 0.1) / 0.8));
  };
  const clock = (u: number) => u * D;

  // A rounded ground shadow spreads as the cloth comes down over the heap.
  const spread = (u: number) => foldAt(clock(u));
  fx.shape(disc, {
    name: 'shadow', space: 'ground', glow: 0, alpha: 0.36,
    pos: [0, 0],
    size: [u => R * (1.34 + 0.16 * spread(u)) * scale(u), u => R * (0.68 + 0.09 * spread(u)) * scale(u)],
    color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
    color2: fx.recoloured('shadow', true) ? 'secondary' : 'dark',
    p: { radius: 0.95, hole: -0.1, bloom: 0 },
  });

  // The heap itself: a 3D mound pressed a little flatter as the cloth settles on it.
  const press = (t: number) => 1 - 0.05 * ease.smooth(clamp01((t - land + 0.08) / 0.2));
  const heapSize = (u: number) => R * scale(u) * press(clock(u));
  fx.mesh({
    name: 'heap', geometry: 'dome',
    size: heapSize, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.16,
    fallback: {
      shape: disc,
      spec: {
        pos: [0, 0.12],
        size: [u => heapSize(u) * 1.15, u => heapSize(u) * 1.02],
        color: 'secondary', color2: 'primary', alpha: 1,
        p: { radius: 0.86, hole: -0.1, bloom: 0 },
      },
    },
  });
  // Lumps of the pile poking out around the foot of the mound.
  fx.mesh({
    name: 'heap', geometry: 'chunks', count: Math.max(3, Math.round(8 * fx.intensity)),
    size: u => R * 0.24 * scale(u), radius: u => R * 0.94 * scale(u), pos: [0, 0, 0.08],
    speed: 0, lift: 0, gravity: 0, spin: 0,
    variation: 0.55, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.14,
    fallback: 'none',
  });

  // The woven cloth: folds down over the mound from a cap on the crown to a fringed hem on the ground.
  fx.shape(wovenDrape, {
    name: 'cloth', glow: 0,
    pos: u => [0, 0.09 * R * scale(u)],
    size: [u => 1.48 * R * scale(u), u => 1.0 * R * scale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      fold: u => foldAt(clock(u)),
      lip: 0.105,
      pleats: p.pleats, weave: p.weave, plaid: p.plaid, hem: p.hem, fringe: p.fringe,
      ripple: u => ripple(clock(u)),
      flutter: u => flutter(clock(u)),
      sheen: u => sheen(clock(u)),
      shine: p.shine,
    },
  });

  // Loose fibres shaken free as the cloth flips and drags over the pile.
  const lintN = Math.round(p.lint * fx.intensity);
  if (lintN > 0) {
    fx.field({
      name: 'lint', sprite: 'mote', count: lintN, at: 0.06, emit: dur * 0.82,
      from3d: { shape: 'box', w: 2.0 * R, h: 0.55 * R, d: 0.7 * R, at: [0, 0.45 * R, 0.05 * R] },
      life: [0.5, 0.85], speed: [0.12 * R, 0.5 * R], gravity: 0.9, drag: 1.6,
      size: [0.032 * R, 0.062 * R], sizeOver: 1,
      alphaOver: (u: number) => Math.min(1, u / 0.12) * (1 - ease.smooth(clamp01((u - 0.55) / 0.45))),
      color: ['core', 'accent', 'primary'], glow: 0.5,
    });
  }
  // Dust puffs kicked out from under the hem as it lands.
  const dustN = Math.round(p.dust * fx.intensity);
  if (dustN > 0) {
    fx.field({
      name: 'dust', sprite: 'puff', count: dustN, at: Math.max(0, land - 0.04), emit: 0.14,
      from3d: { shape: 'box', w: 2.1 * R, h: 0.16 * R, d: 0.6 * R, at: [0, 0.10 * R, 0.12 * R] },
      life: [0.35, 0.62], speed: [0.16 * R, 0.55 * R], gravity: 0.35, drag: 2.4,
      size: [0.07 * R, 0.15 * R],
      sizeOver: (u: number) => 0.55 + 0.45 * ease.outCubic(clamp01(u / 0.3)) * (1 - 0.6 * ease.smooth(clamp01((u - 0.45) / 0.55))),
      alphaOver: (u: number) => Math.min(1, u / 0.15) * (1 - ease.smooth(clamp01((u - 0.55) / 0.45))),
      color: ['secondary', 'primary', 'accent'], glow: 0.12,
    });
  }
  // Twinkling glints along the woven threads after the cloth has settled.
  const glintN = Math.max(1, Math.round((4 + 16 * p.shine) * fx.intensity));
  fx.field({
    name: 'glints', sprite: 'mote', count: glintN, at: land + 0.02, emit: 0.36,
    from3d: { shape: 'box', w: 1.9 * R, h: 0.8 * R, d: 0.6 * R, at: [0, 0.42 * R, 0.1 * R] },
    life: [0.22, 0.38], speed: [0.02 * R, 0.12 * R], gravity: 0, drag: 1.2,
    size: [0.03 * R, 0.062 * R],
    sizeOver: (u: number) => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.6)),
    alphaOver: (u: number) => Math.min(1, u / 0.3) * (1 - ease.smooth(clamp01((u - 0.62) / 0.38))),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('whoosh', { at: start + 0.03, volume: 0.3, pitch: calm ? 0.85 : 0.92 });
  fx.sound('sweep', { at: start + dur * 0.55, volume: 0.2, pitch: 1.08 });
  fx.sound('hit', { at: Math.max(0, land - 0.02), volume: 0.16, pitch: 0.62 });
}

export default defineEffect({
  id: 'ambient.woven-cloth-fold',
  title: 'Woven cloth folding over heap',
  category: 'ambient',
  use: 'Play on a heap of goods or earth in a storeroom, stall or room scene as a woven cloth folds over it and settles.',
  find: {
    en: ['woven cloth folding over heap', 'cloth draped over a pile', 'plaid blanket covering a mound', 'woven throw folding down', 'fabric settling over heap'],
    zh: ['编织布折叠盖在堆上', '格子布盖住堆积物', '布匹覆盖土堆', '织物垂落覆盖'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4, extent: 1.6, extentMax: 1.85,
  kind: 'peel', objects: ['heap'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.26, about: 'Half-width of the heap and the cloth in units.' },
    pleats: { default: 7, min: 4, max: 11, about: 'Number of gathered pleats radiating down the drape.' },
    weave: { default: 10, min: 6, max: 15, about: 'Woven threads per unit across the cloth.' },
    plaid: { default: 3.4, min: 2.2, max: 5.2, about: 'How many plaid sett repeats cross the cloth.' },
    hem: { default: 0.11, min: 0.04, max: 0.2, about: 'Depth of the wavy hem once the cloth has landed.' },
    fringe: { default: 0.15, min: 0.06, max: 0.22, about: 'Length of the fringe tassels along the hem.' },
    settle: { default: 0.5, min: 0.15, max: 0.95, about: 'Strength of the bounce and ripple as the cloth settles.' },
    flutter: { default: 0.35, min: 0.05, max: 0.8, about: 'Swing of the hem and fringe while folding over.' },
    foldTime: { default: 0.9, min: 0.55, max: 1.25, about: 'Seconds the cloth takes to fold over the heap.' },
    lint: { default: 14, min: 0, max: 30, about: 'Loose fibres shaken off the cloth; 0 for none.' },
    dust: { default: 10, min: 0, max: 18, about: 'Dust puffs kicked from under the hem; 0 for none.' },
    shine: { default: 0.55, min: 0, max: 1, about: 'Strength of the late light sweep and thread glints; 0 leaves a few glints only.' },
  },
  variants: {
    tartan: {
      about: 'A bold crimson and forest tartan blanket folds slowly over a broad heap with a heavy settle.',
      colors: ['#b0242f', '#2f5d3a', '#f2d7a0', '#2a3b2f'], speed: 0.82,
      params: { radius: 1.12, plaid: 3, weave: 11, pleats: 9, hem: 0.15, settle: 0.8, foldTime: 1.05, lint: 18 },
    },
    linen: {
      about: 'Pale unbleached linen with fine bands folds quickly and lightly with a short fringe.',
      colors: ['#d8c9a6', '#8f7a56', '#f6efdd'], speed: 1.18,
      params: { radius: 0.86, pleats: 5, weave: 14, plaid: 4.6, hem: 0.06, fringe: 0.06, settle: 0.3, flutter: 0.6, foldTime: 0.58, lint: 8, dust: 6 },
    },
    woolRug: {
      about: 'A thick grey-blue wool rug with deep pleats drapes heavily and settles with a long fringe.',
      colors: ['#4a6a86', '#233a52', '#d9c48d'], speed: 0.8,
      params: { radius: 1.2, pleats: 10, weave: 7, plaid: 2.5, hem: 0.19, fringe: 0.17, settle: 0.92, flutter: 0.2, foldTime: 1.12, dust: 16 },
    },
    mini: {
      about: 'A small checked napkin cloth folds briskly over a tiny heap for quick tabletop scenes.',
      colors: ['#e8695b', '#7a2d4d', '#ffe2a8'], speed: 1.3, scale: 0.72,
      params: { radius: 0.8, pleats: 4, weave: 8, plaid: 5, hem: 0.08, fringe: 0.06, settle: 0.35, flutter: 0.55, foldTime: 0.55, lint: 6, dust: 5 },
    },
  },
  build: fx => foldOver(fx, false),
  reduced: fx => foldOver(fx, true),
});
