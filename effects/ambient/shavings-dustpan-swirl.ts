import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Controls = 'count' | 'size' | 'spread' | 'swirl' | 'lift' | 'fall' | 'gust' | 'dust';

/** Side profile of the dustpan scoop in the upright plane: lip at left, shallow floor, tall back wall. */
const PAN_OUTLINE = [
  [-0.3, 0.015], [0.53, 0.015], [0.53, 0.42], [0.47, 0.42], [0.44, 0.095], [-0.26, 0.075], [-0.3, 0.045],
] as const;
/** Handle bar rising from the back wall toward the right. */
const HANDLE_OUTLINE = [[0.5, 0.3], [1.15, 0.42], [1.15, 0.49], [0.5, 0.38]] as const;
const PAN = { kind: 'extrude', outline: PAN_OUTLINE, depth: 0.66 } as const;
const HANDLE = { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.1 } as const;

/** Where the collected shavings rest inside the pan. */
const HEAP_X = 0.09;
const HEAP_Y = 0.14;
const PAN_FLOOR = 0.096;

/** 1 until the closing begins, then down to 0: the pan and its floor marks leave nothing behind. */
const shut = (u: number): number => 1 - ease.inOut(clamp01((u - 0.86) / 0.14));

const shavingFade = keys([0, 0], [0.07, 1], [0.72, 1], [1, 0]);
const shavingSize = keys([0, 0.6], [0.1, 1], [0.72, 1], [1, 0.4]);
const heapFade = keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]);
const heapSize = keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]);
const dustFade = keys([0, 0], [0.08, 0.9], [0.7, 0.75], [1, 0]);
const dustSize = keys([0, 0.5], [0.1, 1], [0.72, 1], [1, 0.35]);
const ribbonWidth = keys([0, 0], [0.06, 1], [0.8, 1], [1, 0]);
const ringFade = keys([0, 0], [0.16, 0.6], [0.6, 0.42], [1, 0]);
const pullOver = keys([0, 0], [0.18, 0.05], [0.5, 0.42], [0.8, 0.9], [1, 0.94]);

/**
 * The dustpan lies on the floor at the origin, opening to the left. Curled shavings scattered on the floor beside
 * its mouth swirl up in a 3D arc around the lip, drop over it and pile into a heap inside the pan, while a curl of
 * sawdust and two spiral wind ribbons follow the same path through space.
 */
function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { count, size, spread, swirl, lift, fall, gust, dust } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const startX = -(0.68 + 0.3 * lift);
  const startY = 0.11;
  const pace = calm ? 0.78 : 1;
  const swirlOrbit: [number, number] = [-swirl * 1.12 * pace, -swirl * 0.85 * pace];

  // Solid dustpan on the floor: an extruded scoop and its handle, both standing in space.
  fx.mesh({
    name: 'dustpan', geometry: PAN, size: (u) => shut(u), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.1, alpha: 1, fallback: 'none',
  });
  fx.mesh({
    name: 'dustpan', geometry: HANDLE, size: (u) => shut(u), pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.12, alpha: 1, fallback: 'none',
  });

  // Curled shavings: scattered on the floor beside the mouth, lifted in an arc over the lip into the pan.
  fx.sprites({
    name: 'shavings', sprite: 'drop', count: Math.max(3, Math.round(count * fx.intensity * (calm ? 0.6 : 1))),
    emit: calm ? 0.85 : 0.55, life: calm ? [1.35, 1.6] : [1.55, 2.05],
    from: { shape: 'box', w: 0.92 * spread, h: 0.24, at: [startX, startY] },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.46 * spread + Math.sin(p.age * 2.3 + p.r[1] * TAU) * 0.16 * (1 - p.u),
    dir: 0, spread: 1.3, speed: [0.25 * k, 0.8 * k],
    orbit: swirlOrbit, pull: { to: [HEAP_X, HEAP_Y], over: pullOver },
    gravity: 1.9 * fall, drag: 1.1,
    size: [size * 0.55 * k, size * k], aspect: [1.35, 2.05], rot: [0, TAU], spin: [-5.5, 5.5],
    sizeOver: shavingSize, alphaOver: shavingFade,
    color: ['core', 'accent', 'secondary', 'primary'], glow: 0.4,
  });

  // Fine sawdust caught in the same swirl: born through a 3D volume round the lift-off, curling in depth into the pan.
  fx.field({
    name: 'sawdust', sprite: 'mote', count: Math.max(8, Math.round(dust * fx.intensity * (calm ? 0.5 : 1))),
    at: 0.04, emit: calm ? 0.85 : 0.62, life: calm ? [1.2, 1.5] : [1.45, 1.85],
    from3d: { shape: 'box', at: [startX, startY + 0.04, 0], w: 0.92 * spread, h: 0.28, d: 0.46 * spread },
    dir: 0, spread: 1.25, tilt: 0.42 + 0.12 * lift,
    speed: [0.35 * k, 1.05 * k],
    orbit: swirlOrbit, pull: { to: [HEAP_X, HEAP_Y], over: pullOver },
    gravity: 1.7 * fall, drag: 1,
    flow: { strength: 0.26 * k, scale: 0.5, scroll: 1.7, z: 0.1 * (calm ? 0.4 : 1) },
    size: [0.026 * k, 0.06 * k], aspect: [1, 1.6], rot: [0, TAU], spin: [-5, 5],
    sizeOver: dustSize, alphaOver: dustFade,
    color: ['core', 'accent', 'secondary', 'primary'], glow: 0.42,
  });

  // Resting curls pile up inside the pan as the swirl delivers them.
  fx.field({
    name: 'shavings', sprite: 'drop', count: Math.max(6, Math.round((count * 2.4 + 12) * fx.intensity * (calm ? 0.6 : 1))),
    at: calm ? 1 : 0.92, emit: calm ? 0.45 : 0.48, life: calm ? [1.15, 1.3] : [1.3, 1.45],
    from3d: { shape: 'box', at: [HEAP_X, 0.15, 0], w: 0.44, h: 0.12, d: 0.48 },
    rot: [0, TAU],
    size: [size * 0.58 * k, size * 0.98 * k], aspect: [1.4, 2.05],
    sizeOver: heapSize, alphaOver: heapFade,
    color: ['secondary', 'core', 'accent', 'primary'], glow: 0.28,
  });

  // Swirl ribbons: two curved bands of moving air spiralling through depth from the floor into the pan.
  const r0Base = 0.6 + 0.3 * lift;
  const swirlPath = (phase: number, rScale: number, depth: number) => {
    const a0 = Math.PI * 1.04;
    const a1 = 0.12;
    const r0 = r0Base * rScale;
    return (s: number, _u: number): Vec3 => {
      const a = a0 + (a1 - a0) * s + 0.05 * Math.sin(TAU * 2 * s + phase);
      const r = r0 + (0.27 - r0) * Math.pow(s, 0.9);
      const z = Math.sin(a * 1.7 + phase) * depth * (0.45 + 0.55 * r / r0);
      return [0.05 + Math.cos(a) * r, 0.08 + Math.sin(a) * r * 0.94 + 0.02 * Math.sin(TAU * s + phase), z];
    };
  };
  const ribbon = (phase: number, rScale: number, depth: number, width: number): void => {
    fx.ribbon({
      name: 'swirl', at: 0.06, dur: 2.62, segments: 34,
      path: swirlPath(phase, rScale, depth),
      head: (u) => ease.outCubic(clamp01(u / 0.5)),
      tail: (u) => ease.inOut(clamp01((u - 0.3) / 0.58)),
      width: (u) => 0.115 * gust * width * ribbonWidth(u) * k,
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.65),
      color: ['secondary', 'core', 'primary', 'accent'], alpha: 0.9, glow: 0.4,
    });
  };
  ribbon(0, 1, 0.32, 1);
  ribbon(2.2, 0.82, 0.26, 0.72);

  // Contact marks on the floor: the swept swirl ring where the shavings lift, and the heap's shadow in the pan.
  fx.shape(ring, {
    name: 'floor', space: 'ground', at: 0.12, dur: 1.6,
    pos: [startX + 0.08, 0], size: [0.5 * spread, 0.34 * spread],
    color: 'primary', color2: 'secondary', alpha: ringFade, glow: 0.15,
    p: { radius: (u) => 0.58 + 0.26 * u, width: (u) => 0.11 * (1 - 0.72 * u), bloom: 0.55 },
  });
  const shade: Role = fx.recoloured('floor') ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'floor', space: 'ground', dur: fx.duration, pos: [HEAP_X, 0, PAN_FLOOR],
    size: [
      (u) => 0.25 * ease.inOut(clamp01((u - 0.3) / 0.22)) * shut(u),
      (u) => 0.19 * ease.inOut(clamp01((u - 0.3) / 0.22)) * shut(u),
    ],
    color: shade, color2: shade, alpha: 0.42, glow: 0,
    p: { radius: 0.72, hole: -0.1, bloom: 0.45 },
  });

  fx.sound('whoosh', { at: 0.06, volume: calm ? 0.18 : 0.26, pitch: 0.9 });
  fx.sound('sweep', { at: 0.86, volume: calm ? 0.16 : 0.22, pitch: 0.95 });
}

export default defineEffect({
  id: 'ambient.shavings-dustpan-swirl',
  title: 'Wood shavings swirl into dustpan',
  category: 'ambient',
  use: 'Place on a floor beside scattered wood shavings to show a swirl of air sweeping the curls over the lip of a dustpan and collecting them inside after a cut or sanding.',
  find: {
    en: ['wood shavings swirl into dustpan', 'sweep shavings into dustpan', 'curled wood shavings whirl into pan', 'shavings gathering in a dustpan', 'sawdust swirl into dustpan'],
    zh: ['木刨花旋进簸箕', '木屑扫入垃圾铲', '刨花旋转落入簸箕', '清扫木屑入簸箕'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: 2.8,
  extent: 1.5,
  extentMax: 1.75,
  center: [-0.12, 0.42],
  kind: 'motes',
  objects: ['dustpan'],
  params: {
    count: { default: 20, min: 10, max: 30, about: 'Number of curling shavings whirled into the dustpan.' },
    size: { default: 0.13, min: 0.09, max: 0.18, about: 'Half-width of each curled shaving.' },
    spread: { default: 1, min: 0.6, max: 1.4, about: 'Width and depth of the scattered shavings before they lift.' },
    swirl: { default: 2.4, min: 1.6, max: 3.2, about: 'How fast the shavings whirl around the lip, in radians per second.' },
    lift: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the swirl from the pan mouth, raising the arc over the lip.' },
    fall: { default: 1, min: 0.5, max: 1.6, about: 'Weight pulling the shavings down into the pan.' },
    gust: { default: 1, min: 0.55, max: 1.5, about: 'Thickness and strength of the swirl wind ribbons.' },
    dust: { default: 170, min: 70, max: 260, about: 'Number of fine sawdust motes caught in the swirl.' },
  },
  variants: {
    cedar: {
      about: 'Broad warm cedar curls swirl slowly and settle in a loose pile.',
      colors: ['#e2a56a', '#8a4f2b', '#ffd7a0', '#fff4e2'],
      speed: 0.92,
      params: { count: 14, size: 0.17, swirl: 2, fall: 0.85 },
    },
    sawdust: {
      about: 'A quick fine sweep leaves only small pale flecks and a thick cloud of sawdust.',
      colors: ['#f2dcb0', '#b78a55', '#fff1cf', '#fffaf0'],
      speed: 1.15,
      params: { count: 10, size: 0.095, dust: 260, swirl: 2.9 },
    },
    heavy: {
      about: 'A dense armful of thick curls tumbles heavily over the lip into the pan.',
      speed: 0.85,
      params: { count: 30, size: 0.18, fall: 1.5, lift: 1.2, dust: 130 },
    },
    brisk: {
      about: 'A fast high gust sweeps a tall spiral of curls quickly over the lip.',
      speed: 1.25,
      params: { swirl: 3.2, gust: 1.5, lift: 1.5, dust: 220 },
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});
