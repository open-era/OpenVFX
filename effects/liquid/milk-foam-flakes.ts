import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { milkFroth, milkMound, milkPuddle } from '../../shapes/milk-foam.ts';

type Controls = 'radius' | 'spring' | 'collapse' | 'froth' | 'flakes' | 'flakeSize' | 'flutter' | 'crumbs' | 'fizz' | 'scum';

const D = 2.8;
const TAU = Math.PI * 2;

const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));

function paint(fx: Fx<Controls>): void {
  const { radius, spring, collapse, froth, flakes, flakeSize, flutter, crumbs, fizz, scum } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  // A reduced-motion play slumps in place: flakes barely spring or tumble.
  const motion = fx.reduced ? 0.3 : 1;
  const phase = fx.rand.range(0, 1);
  const phase2 = fx.rand.range(0, 1);
  const c = collapse;
  const tOf = (u: number): number => u * D;
  // Seconds into the play: the heap sinks and the froth drains; the dome has dissolved by heapEnd.
  const heapEnd = Math.min(2.25, 1.32 / c);
  const sink = (u: number): number => ease.inOut(seg(tOf(u), 0.16, 1.16 / c));
  const erode = (u: number): number => ease.in(seg(tOf(u), 0.6, heapEnd));
  const drain = (u: number): number => seg(tOf(u), 0.06, 1.05 / c);
  const crumble = (u: number): number => ease.in(seg(tOf(u), 0.22, 1.28 / c));
  // The heap body slumps in place, then vanishes as the last froth breaks away.
  const moundGrow = (u: number): number => (1 - 0.66 * sink(u)) * (1 - 0.95 * ease.in(seg(tOf(u), heapEnd - 0.3, heapEnd)));
  const crownGrow = (u: number): number => (1 - 0.6 * sink(u)) * (1 - 0.92 * ease.in(seg(tOf(u), heapEnd - 0.28, heapEnd)));
  const frothFade = (u: number): number => 1 - ease.out(seg(tOf(u), heapEnd - 0.18, heapEnd));
  const emit = Math.min(0.95, 0.92 / Math.max(0.85, c));

  // 1. Wet milky scum spreading across the floor under the heap: the ground contact mark.
  const poolGrow = (u: number): number => ease.outCubic(seg(tOf(u), 0, 1.5 / c));
  const scumSize = (u: number): number => k * R * (0.64 + (0.4 + 0.42 * scum) * poolGrow(u));
  const scumAlpha = (u: number): number => ease.out(seg(tOf(u), 0, 0.1)) * (1 - ease.in(seg(tOf(u), 1.4, 2.2)));
  fx.shape(milkPuddle, {
    name: 'scum', space: 'ground', dur: D, size: scumSize,
    color: 'accent', color2: 'primary', color3: 'core', alpha: scumAlpha, glow: 0.03,
    p: { grow: poolGrow, wet: (u: number): number => 1 - 0.7 * ease.in(seg(tOf(u), 1.25, 2.2)), rim: 1, phase },
  });

  // 2. Froth collar lying on the floor round the foot of the dome, breaking into gaps as it crumbles.
  fx.shape(milkFroth, {
    name: 'froth', space: 'ground', dur: D,
    size: (u: number): number => k * R * 1.5 * (1 - 0.38 * sink(u)) * (1 - 0.92 * ease.in(seg(tOf(u), heapEnd - 0.32, heapEnd))),
    color: 'core', color2: 'secondary', color3: 'accent', alpha: frothFade, glow: 0.08,
    p: { drain, crumble, cells: froth * 0.8, phase: phase2 },
  });

  // 3. The heap itself: a real dome on the floor that slumps and erodes into nothing, with a smaller
  //    clump on one side so the raft of foam is not a perfect circle.
  fx.mesh({
    name: 'heap', geometry: 'dome', size: (u: number): number => k * R * moundGrow(u),
    variation: 0.02, rot: phase * TAU, erode,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: 0.12,
    fallback: {
      shape: milkMound,
      spec: {
        dur: D, pos: (u: number): [number, number] => [0, 0.5 * R * moundGrow(u)],
        size: [(u: number): number => 1.1 * R * moundGrow(u), (u: number): number => 0.64 * R * moundGrow(u)],
        color: 'primary', color2: 'secondary', color3: 'core', alpha: frothFade, glow: 0.06,
        p: { drain, crumble, phase },
      },
    },
  });
  const lobeGrow = (u: number): number => (1 - 0.7 * sink(u)) * (1 - 0.95 * ease.in(seg(tOf(u), heapEnd - 0.3, heapEnd)));
  fx.mesh({
    name: 'heap', geometry: 'dome', size: (u: number): number => k * R * 0.36 * lobeGrow(u),
    pos: [0.62 * R, 0.34 * R, 0], variation: 0.03, rot: phase2 * TAU, erode,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: 0.12,
    fallback: {
      shape: milkMound,
      spec: {
        dur: D, pos: (u: number): [number, number] => [0.58 * R * lobeGrow(u), 0.28 * R * lobeGrow(u)],
        size: [(u: number): number => 0.42 * R * lobeGrow(u), (u: number): number => 0.25 * R * lobeGrow(u)],
        color: 'primary', color2: 'secondary', color3: 'core', alpha: frothFade, glow: 0.06,
        p: { drain, crumble, phase: phase2 },
      },
    },
  });

  // 4. The froth caps crowning the dome: glossy cells that drain downward and pop away.
  fx.shape(milkFroth, {
    name: 'froth', dur: D,
    pos: (u: number): [number, number] => [0, 0.5 * R * crownGrow(u)],
    size: [(u: number): number => 1.2 * R * crownGrow(u), (u: number): number => 0.64 * R * crownGrow(u)],
    color: 'core', color2: 'secondary', color3: 'accent', alpha: frothFade, glow: 0.08,
    p: { drain, crumble, cells: froth, phase },
  });
  fx.shape(milkFroth, {
    name: 'froth', dur: D,
    pos: (u: number): [number, number] => [0.58 * R * lobeGrow(u), 0.34 * R * lobeGrow(u)],
    size: [(u: number): number => 0.62 * R * lobeGrow(u), (u: number): number => 0.34 * R * lobeGrow(u)],
    color: 'core', color2: 'secondary', color3: 'accent', alpha: frothFade, glow: 0.08,
    p: { drain, crumble, cells: froth * 1.15, phase: phase2 },
  });

  // 5. Milk-foam flakes peeling off the heap in 3D: they spring out, flutter, and melt into the wet floor.
  fx.sprites({
    name: 'flakes', sprite: 'petal',
    at: 0.14, emit, count: Math.max(4, Math.round(flakes * fx.intensity)), life: [1.1, 1.6],
    from: { shape: 'disc', at: [0, 0.36 * R], r: 0.58 * R },
    flight: { from3d: { shape: 'sphere', at: [0, 0.62 * R, 0], r: 0.56 * R }, tilt: 0.5, dragZ: 2.1, flowZ: 0.24 * flutter * motion },
    spread: 1.1,
    speed: [0.6 * spring * k * motion, 1.9 * spring * k * motion],
    drag: 2, gravity: 1.6,
    wobble: { amp: 0.13 * flutter * k * motion, freq: 1.5 },
    size: [flakeSize * k * 0.55, flakeSize * k * 1.15],
    aspect: [1.15, 1.9],
    rot: [-1.3, 1.3], spin: [-2.8 * flutter * motion, 2.8 * flutter * motion],
    color: ['core', 'primary'],
    sizeOver: keys([0, 0], [0.1, 1], [0.74, 0.94], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.78, 1], [1, 0]),
    glow: 0.04,
    each(p) {
      const settle = clamp01((p.y + 0.02) * 8);
      p.size *= settle;
      p.alpha *= clamp01((p.y + 0.07) * 8);
      p.rot += 0.55 * (1 - settle) * Math.sin(p.age * 5 + p.r[1] * TAU);
    },
  });

  // 6. Fine crumbs of foam peppering off in 3D, falling away under gravity.
  fx.sprites({
    name: 'crumbs', sprite: 'mote',
    at: 0.14, emit, count: Math.max(3, Math.round(crumbs * fx.intensity)), life: [0.6, 1.05],
    from: { shape: 'disc', at: [0, 0.36 * R], r: 0.58 * R },
    flight: { from3d: { shape: 'sphere', at: [0, 0.58 * R, 0], r: 0.58 * R }, tilt: 0.55, dragZ: 1.9, flowZ: 0.32 * flutter * motion },
    spread: 1.4,
    speed: [0.55 * spring * k * motion, 1.8 * spring * k * motion],
    drag: 1.9, gravity: 2.4,
    wobble: { amp: 0.07 * flutter * k * motion, freq: 2.2 },
    size: [0.028 * k, 0.062 * k],
    rot: [-3, 3], spin: [-3 * motion, 3 * motion],
    color: ['core', 'primary'],
    sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
    alphaOver: keys([0, 1], [0.62, 1], [1, 0]),
    glow: 0.28,
    each(p) {
      const settle = clamp01((p.y + 0.02) * 9);
      p.size *= settle;
      p.alpha *= clamp01((p.y + 0.06) * 9);
    },
  });

  // 7. Loose bubbles swelling on the froth and popping as the heap settles.
  fx.sprites({
    name: 'fizz', sprite: 'ring',
    at: 0.02, emit: Math.min(1.1, 1 / Math.max(0.8, c)), count: Math.max(2, Math.round(fizz * fx.intensity)), life: [0.4, 0.8],
    from: { shape: 'disc', at: [0, 0.52 * R], r: 0.6 * R },
    flight: { from3d: { shape: 'sphere', at: [0, 0.52 * R, 0], r: 0.64 * R }, tilt: 0.45, dragZ: 1.6 },
    spread: 2.2,
    speed: [0.12 * k, 0.42 * k],
    drag: 2.4, gravity: -1.5 * motion,
    size: [0.055 * k, 0.125 * k],
    color: ['core', 'primary'],
    sizeOver: keys([0, 0.12], [0.3, 1], [0.78, 1.05], [0.9, 1.32], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.82, 1], [1, 0]),
    glow: 0.4,
  });
  fx.sound('bubble', { at: 0.3, volume: 0.3, pitch: 1.3 });
  fx.sound('pop', { at: 0.86, volume: 0.2, pitch: 1.45 });
}

export default defineEffect({
  id: 'liquid.milk-foam-flakes',
  title: 'Milk foam collapsing into flakes',
  category: 'liquid',
  use: 'Play over a milky drink or a puddle of milk where a raft of foam slumps, drains and breaks apart into pale flakes that scatter and settle.',
  find: {
    en: ['milk foam collapsing into flakes', 'milk froth crumbling into flakes', 'foam raft flaking apart', 'suds breaking into flake pieces', 'milk foam slumping and flaking'],
    zh: ['奶泡塌陷成薄片', '奶泡碎裂成片', '泡沫塌下掉渣', '牛奶泡沫碎成屑'],
  },
  events: ['water.splash'],
  timing: 'once', duration: D,
  extent: 2.25, extentMax: 3.3, center: [0, 0.78],
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    radius: { default: 0.98, min: 0.78, max: 1.2, about: 'Radius of the foam heap in units.' },
    spring: { default: 1, min: 0.5, max: 1.5, about: 'How hard flakes spring up and out as they break free.' },
    collapse: { default: 1, min: 0.65, max: 1.5, about: 'How quickly the heap slumps and breaks apart (higher is faster).' },
    froth: { default: 3.6, min: 2.8, max: 5.2, about: 'Density of bubbles packing the froth cap.' },
    flakes: { default: 60, min: 26, max: 96, about: 'Number of milk-foam flakes that break off the heap.' },
    flakeSize: { default: 0.16, min: 0.11, max: 0.22, about: 'Half-width of each flake in units.' },
    flutter: { default: 1, min: 0.4, max: 1.75, about: 'Sideways wobble and tumble of drifting flakes.' },
    crumbs: { default: 38, min: 12, max: 72, about: 'Tiny crumbs of foam peppering off the heap.' },
    fizz: { default: 16, min: 4, max: 30, about: 'Loose bubbles swelling and popping on the froth.' },
    scum: { default: 0.72, min: 0.32, max: 1.05, about: 'How far the wet milk ring spreads across the floor.' },
  },
  variants: {
    skim: {
      about: 'A thin quick skim of foam that sheds a few small flakes and clears fast.',
      speed: 1.3, params: { radius: 0.84, collapse: 1.4, flakes: 32, flakeSize: 0.11, crumbs: 16, scum: 0.5 },
    },
    heavyCream: {
      about: 'A tall rich cap of cream that sloughs off in big pale flakes over longer.',
      speed: 0.86, colors: ['#fff4e0', '#d9b98a', '#ffcf8b', '#fffdf7'],
      params: { radius: 1.16, collapse: 0.7, flakes: 92, flakeSize: 0.22, froth: 4.6, scum: 0.95, crumbs: 68 },
    },
    flurry: {
      about: 'A lively break-up into many spinning flakes with extra crumbs and fizz, for a gust or a quick stir.',
      speed: 1.1, params: { collapse: 1.2, spring: 1.45, flutter: 1.6, flakes: 94, crumbs: 70, fizz: 28, flakeSize: 0.13 },
    },
    gentle: {
      about: 'A slow quiet settle whose bubbles and wet ring linger after the heap has gone.',
      speed: 0.8, params: { collapse: 0.72, spring: 0.6, flutter: 0.6, flakes: 40, flakeSize: 0.19, froth: 2.9, fizz: 8 },
      parts: { crumbs: { off: true } },
    },
  },
  build: paint,
});
