import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { antlerBlades, antlerCastShadow, antlerLawn } from '../../shapes/bouncing-antler-shadow.ts';

type Knob =
  | 'radius'
  | 'spread'
  | 'tines'
  | 'fan'
  | 'bounceHeight'
  | 'bounces'
  | 'sway'
  | 'lightAngle'
  | 'softness'
  | 'shade'
  | 'tufts'
  | 'dust'
  | 'fluff';

// 2.0 s loop: whole number of drawn frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel)
// and whole bounce phases, while every particle lifetime stays under the release.
const DURATION = 2;
const RELEASE = 0.55;

/** Shared builder for the normal play and the calm reduced-motion one. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const R = p.radius * (0.9 + 0.1 * k);
  const cycles = Math.max(1, Math.min(4, Math.round(p.bounces)));
  const sub = DURATION / cycles;
  const amp = (calm ? 0.1 : 1) * p.bounceHeight;
  const sway = p.sway * (calm ? 0.25 : 1);
  const castX = Math.sin(p.lightAngle);
  const tufts = Math.max(2, Math.round(p.tufts));
  const shSoft = Math.max(0.02, p.softness);

  // Per-play seeded phases: each play's bounce tilt, side hop and wind run differently, and the loop stays seamless.
  const seed = fx.rand.range(1, 24);
  const ph0 = fx.rand.range(0, TAU);
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const ph3 = fx.rand.range(0, TAU);

  // A smooth periodic hop: 0 at each touchdown, 1 at the top, with a flat contact cusp.
  const phaseOf = (u: number): number => {
    const t = u * cycles;
    return t - Math.floor(t);
  };
  const hop = (u: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * phaseOf(u))), 1.4);
  const lift = (u: number): number => hop(u) * amp;
  // Blades splay and the shadow flattens as the antlers reach the grass.
  const press = (u: number): number => Math.pow(1 - hop(u), 2) * (calm ? 0.15 : Math.min(1, amp + 0.2));
  // Tines trail the bounce: lag opposite the vertical speed of the hop, plus a slow wind sway.
  const whip = (u: number): number => {
    const ph = phaseOf(u);
    const s = Math.sin(Math.PI * ph);
    const vel = s < 1e-5 ? 0 : 1.4 * Math.pow(s, 0.4) * Math.cos(Math.PI * ph);
    return (-vel * 0.26 * Math.min(1.5, amp) + sway * 0.4 * Math.sin(TAU * u + ph2)) * (calm ? 0.15 : 1);
  };
  // Side to side hop of the shadow, one slow swing per loop so alternate bounces go right and left.
  const sideHop = (u: number): number => Math.sin(TAU * u + ph0);

  // ---- 1. The lawn patch, laid flat on the ground.
  const closeScale = (u: number): number => Math.max(0, 1 - 1.25 * u * u) ** 2;
  const close = { size: closeScale };
  const recLawn = fx.recoloured('lawn');
  fx.shape(antlerLawn, {
    name: 'lawn',
    space: 'ground',
    size: [R * 1.26, R * 1.19],
    color: recLawn ? 'primary' : 'good',
    color2: 'secondary',
    color3: recLawn ? 'accent' : 'primary',
    alpha: 1,
    glow: 0,
    close,
    p: { seed, turfTint: recLawn ? 0.06 : 0.38, rough: 0.5, rec: recLawn ? 1 : 0 },
  });

  // ---- 2. Upright rows of grass blades standing across the patch, bent flat at each touchdown.
  const rows = [
    { x: 0, y: 0.52, w: 0.82, h: 0.13, n: 1, ph: 0.0 },
    { x: -0.06, y: 0.02, w: 0.88, h: 0.115, n: 0, ph: 1.1 },
    { x: 0.05, y: -0.46, w: 0.78, h: 0.095, n: -1, ph: 2.3 },
  ];
  const recBlades = fx.recoloured('blades');
  for (const row of rows) {
    fx.shape(antlerBlades, {
      name: 'blades',
      space: 'ground',
      facing: 'upright',
      pos: (u): [number, number, number] => [row.x * R, row.y * R, row.h * R * closeScale(u)],
      size: [row.w * R, row.h * R],
      color: recBlades ? 'primary' : 'good',
      color2: recBlades ? 'secondary' : 'primary',
      color3: 'accent',
      alpha: 1,
      glow: 0,
      close,
      p: {
        seed: seed + row.ph * 3.0,
        tufts: Math.max(2, tufts + row.n),
        bend: (u) => press(u) * 0.85,
        sway: sway / 0.16,
        phase: (u) => TAU * u + row.ph + ph1,
        rec: recBlades ? 1 : 0,
      },
    });
  }

  // ---- 3. The hero: a big antler shadow (two branching beams and four tines each) bouncing over the grass.
  // At the top of each hop it spreads, lifts away from the light and pales; on touchdown it flattens and darkens.
  const ratio = (u: number): number => (lift(u) / Math.max(amp, 0.001)) * (calm ? 0.15 : 1);
  const shX = (u: number): number =>
    castX * R * (0.04 + 0.22 * lift(u)) + R * 0.15 * hop(u) * sideHop(u) * Math.min(1, amp + 0.25) * (calm ? 0.15 : 1);
  const shY = (u: number): number => -0.04 * R * lift(u);
  const shSX = (u: number): number => 1 + 0.08 * lift(u) - 0.06 * press(u) * Math.min(1, amp + 0.15);
  const shSY = (u: number): number => 1 - 0.22 * press(u) * Math.min(1, amp + 0.15) + 0.06 * lift(u);
  const shRot = (u: number): number =>
    (0.07 * Math.min(1.5, amp) * Math.sin(TAU * cycles * u + ph3) + 0.16 * sway * Math.sin(TAU * u + ph1)) *
    (calm ? 0.3 : 1);
  const recShadow = fx.recoloured('antlerShadow');
  fx.shape(antlerCastShadow, {
    name: 'antlerShadow',
    space: 'ground',
    pos: (u): [number, number] => [shX(u), shY(u)],
    size: [(u) => R * 1.01 * shSX(u), (u) => R * 0.79 * shSY(u)],
    rot: shRot,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : 0.96,
    glow: 0,
    close,
    p: {
      seed,
      spread: p.spread,
      tines: p.tines,
      fan: p.fan,
      flex: whip,
      soft: (u) => Math.min(0.30, shSoft * (1 + 0.35 * ratio(u))),
      shade: (u) => p.shade * (1 - 0.16 * ratio(u)),
      rec: recShadow ? 1 : 0,
    },
  });

  // ---- 4. Dust kicked up from the grass at each touchdown, in a thin slab in space at floor level
  // (left out of the still reduced-motion version so it never flashes a bright cell).
  const dustN = calm ? 0 : Math.round(p.dust);
  if (dustN > 0) {
    const dn = Math.max(1, Math.round(dustN * fx.intensity));
    fx.field({
      name: 'dust',
      sprite: 'puff',
      dur: sub,
      count: dn,
      life: [0.2, 0.38],
      size: [0.10, 0.20],
      sizeOver: fall(0.3),
      from3d: { shape: 'box', w: R * 1.25, h: 0.04, d: R * 0.55, at: [castX * R * 0.05, 0.05, 0] },
      dir: Math.PI / 2,
      spread: 2.2,
      tilt: 0.26,
      speed: [0.4, 1.5],
      gravity: 1.6,
      drag: 2.8,
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.15, 1], [0.55, 0.9], [1, 0]),
      glow: soft ? 0.3 : 0,
      close: { size: keys([0, 1], [0.2, 0]) },
    });
  }

  // ---- 5. Loose grass fluff and seed down lifted by each bounce, drifting up in the air above the lawn.
  const fluffN = Math.round(p.fluff);
  if (fluffN > 0) {
    fx.field({
      name: 'fluff',
      sprite: 'mote',
      rate: fluffN * (calm ? 0.35 : 1) * fx.intensity,
      life: [0.3, 0.5],
      size: calm ? [0.038, 0.068] : [0.055, 0.10],
      sizeOver: keys([0, 0.7], [0.6, 1], [1, 0.5]),
      from3d: { shape: 'box', w: R * 1.5, h: 0.3, d: R * 0.85, at: [0, 0.24, 0] },
      dir: Math.PI / 2,
      spread: 1.1,
      tilt: 0.35,
      speed: calm ? [0.1, 0.25] : [0.18, 0.5],
      gravity: -1.0,
      drag: 0.9,
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
      glow: soft ? (calm ? 0.25 : 0.55) : 0,
      flow: { strength: calm ? 0.04 : 0.16, scale: 0.9, scroll: 0.7 },
      close: { size: keys([0, 1], [0.2, 0]) },
    });
  }

  fx.sound('whoosh', { loop: true, volume: 0.04, pitch: 0.62 });
}

export default defineEffect({
  id: 'shadow.bouncing-antler-shadow',
  title: 'Bouncing antler shadow on grass',
  category: 'shadow',
  use: 'Place on a grassy patch where an antlered stag bobs or bounds, casting a big tined antler shadow that bounces over the grass.',
  find: {
    en: [
      'bouncing antler shadow on grass',
      'antler shadow bouncing on the lawn',
      'cast shadow of stag antlers bobbing',
      'branching antler silhouette jumping on grass',
      'buck antler shadow hop on turf',
    ],
    zh: ['鹿角影子在草地上弹跳', '跳动的鹿角投影', '草坪上晃动的鹿角阴影', '雄鹿鹿角剪影弹跳'],
  },
  events: [],
  kind: 'shadow',
  objects: ['lawn', 'blades'],
  timing: 'loop',
  duration: DURATION,
  attack: 0,
  release: RELEASE,
  extent: 2.6,
  extentMax: 4.1,
  params: {
    radius: { default: 2.2, min: 1.5, max: 3, about: 'Half span of the grassy patch in world units.' },
    spread: { default: 1, min: 0.72, max: 1.3, about: 'How wide the antler rack spreads across the lawn.' },
    tines: { default: 1, min: 0.55, max: 1.45, about: 'Length of the tines branching off each antler beam.' },
    fan: { default: 1, min: 0.55, max: 1.35, about: 'How far the tines fan inward toward each other.' },
    bounceHeight: { default: 1, min: 0.25, max: 1.5, about: 'Strength of the bounce: how far the shadow hops, spreads and flattens.' },
    bounces: { default: 2, min: 1, max: 4, about: 'Bounces of the antler shadow in one two-second loop.' },
    sway: { default: 0.16, min: 0.04, max: 0.32, about: 'Side-to-side sway of the antler tips and grass blades.' },
    lightAngle: { default: 0.55, min: -1.1, max: 1.1, about: 'Angle of the light to the right of the antlers in radians; the shadow leans this way as it rises.' },
    softness: { default: 0.12, min: 0.03, max: 0.26, about: 'Softness of the cast shadow edge from crisp to a wide penumbra.' },
    shade: { default: 0.82, min: 0.5, max: 0.96, about: 'Depth and darkness of the shadow over the grass.' },
    tufts: { default: 5, min: 3, max: 8, about: 'Grass clumps along each row of blades.' },
    dust: { default: 14, min: 0, max: 26, about: 'Dust puffs kicked up at each touchdown; 0 for none.' },
    fluff: { default: 12, min: 0, max: 24, about: 'Grass fluff and seed down lifted per second; 0 for none.' },
  },
  variants: {
    rut: {
      about: 'A towering, wide-antlered buck bounces once with a heavy thud over dry amber grass.',
      colors: ['#d7b25e', '#4e355f', '#ffe59a'],
      params: { radius: 2.6, spread: 1.28, tines: 1.35, fan: 1.15, bounceHeight: 1.35, bounces: 1, sway: 0.12, lightAngle: 0.95, shade: 0.9, softness: 0.16, tufts: 4, dust: 18, fluff: 10 },
    },
    fawn: {
      about: 'A small fawn antler shadow patters lightly across a compact lawn with no dust.',
      scale: 0.85,
      params: { radius: 1.7, spread: 0.78, tines: 0.7, fan: 0.85, bounceHeight: 0.65, bounces: 4, sway: 0.1, softness: 0.08, shade: 0.72, tufts: 7, dust: 0, fluff: 3 },
    },
    gusty: {
      about: 'A breezy gust whips the tines and lifts seed fluff while the shadow springs faster.',
      speed: 1.25,
      params: { radius: 2.3, sway: 0.32, fan: 1.3, fluff: 18, tufts: 3, bounceHeight: 1.15, bounces: 3, lightAngle: -0.85, softness: 0.18, dust: 8 },
    },
    dusk: {
      about: 'A low sun stretches the shadow far across thick dark grass under a deep violet shade.',
      speed: 0.85,
      colors: ['#5fa55a', '#1f2f52', '#f4ffb0'],
      params: { radius: 2.8, lightAngle: 1.1, bounceHeight: 1.4, shade: 0.95, softness: 0.2, tufts: 8, spread: 1.18, dust: 14, fluff: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
