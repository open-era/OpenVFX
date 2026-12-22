import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { deckPlanks, deckSplash, deckWet } from '../../shapes/bow-spray-settle.ts';

type Controls = 'count' | 'rain' | 'reach' | 'fan' | 'crest' | 'dropSize' | 'wetness' | 'splash';

const DURATION = 2.4;

// The curved bulwark across the bow, cut from its side outline and extruded across the boat's width.
const bulwark: readonly Vec2[] = [
  [0.14, 0.0], [0.16, 0.22], [0.08, 0.36], [-0.06, 0.44], [-0.24, 0.5],
  [-0.36, 0.45], [-0.24, 0.32], [-0.16, 0.19], [-0.14, 0.0],
];

/** Normal and reduced-motion plays share one builder so the two cannot drift apart. */
function spray(fx: Fx<Controls>, calm: boolean): void {
  const { count, rain, reach, fan, crest, dropSize, wetness, splash } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const mot = calm ? 0.72 : 1;
  const phase = fx.rand.range(1, 16);
  const bowX = -0.27 * k;
  const deckX = 0.95 * k;
  // The deck's shader keeps its boards inside 86% of the quad; size it so the boards span the same deck.
  const deckW = 1.163 * k;
  const deckH = 0.93 * k;
  // The deck opens and shrinks away cleanly in flat themes, where a fade would leave a ghost.
  const env = (u: number): number => {
    const t = u * DURATION;
    return ease.outCubic(clamp01(t / 0.14)) * ease.smooth(clamp01((DURATION - t) / 0.36));
  };
  const dir = 1.12;
  const speed: [number, number] = [2.9 * k * reach * mot, 4.3 * k * reach * mot];
  const gravity = 9.4 * k;

  // ---- 1. The planked deck the spray settles onto (object).
  fx.shape(deckPlanks, {
    name: 'deck', space: 'ground', dur: DURATION, pos: [deckX, 0, 0],
    size: [u => deckW * env(u), u => deckH * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { planks: 6, phase },
  });

  // ---- 2. The wet sheen and puddles spreading across the boards where the droplets land.
  fx.shape(deckWet, {
    name: 'wet', space: 'ground', dur: DURATION, pos: [deckX, 0, 0.022 * k],
    size: [u => deckW * env(u), u => deckH * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grow: u => wetness * ease.outCubic(clamp01((u * DURATION - 0.42) / 0.82)), phase, gloss: 0.85 },
  });

  // ---- 3. The boat's curved bow: a cut bulwark across the deck's width and a turned stem post.
  fx.mesh({
    name: 'bow', pos: [0, 0, 0], size: u => k * env(u), color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.35, emissive: 0.06, geometry: { kind: 'extrude', outline: bulwark, depth: 1.4, bevel: 0.025 },
    fallback: 'none',
  });
  fx.mesh({
    name: 'bow', pos: u => [-0.25 * k * env(u), 0, 0.42 * k * env(u)], size: u => k * env(u),
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.3, emissive: 0.08,
    geometry: { kind: 'lathe', profile: [[0.06, 0], [0.048, 0.13], [0.028, 0.25], [0, 0.34]], segments: 10 },
    fallback: 'none',
  });

  // ---- 4. The bow wave: a curling sheet of whitewater thrown up from the waterline, sweeping up and forward across the depth.
  const waveDur = 0.95;
  fx.ribbon({
    name: 'bowWave', dur: waveDur, segments: 22, color: ['primary', 'primary', 'accent', 'core'], glow: 0.22,
    head: u => ease.outCubic(clamp01(u / 0.26)),
    tail: u => ease.in(clamp01((u - 0.34) / 0.6)),
    width: u => 0.44 * crest * k * mot * keys([0, 0], [0.16, 1], [0.52, 0.9], [0.88, 0], [1, 0])(u),
    taper: s => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.42),
    path: (s, u): Vec3 => {
      const q = clamp01(s);
      const th = Math.PI * q;
      const sn = Math.sin(th);
      const rise = ease.outCubic(clamp01(u / 0.3));
      const fall = ease.in(clamp01((u - 0.4) / 0.6));
      const h = crest * mot * 1.18 * rise * (1 - 0.35 * fall);
      const a = 0.45 + 0.4 * rise + 0.4 * u;
      const x = -0.34 + a * (1 - Math.cos(th)) * 0.5;
      const y = 0.06 + h * Math.pow(sn, 0.75);
      const z = (-0.5 + q) * (1 + 0.24 * sn * (0.5 + 0.5 * u));
      return [x * k, y * k, z * k];
    },
  });

  // ---- 5. Fine mist bursting off the bow, filling the volume around the crest with depth.
  fx.field({
    name: 'bowWave', sprite: 'mote', count: 150 * fx.intensity, at: 0, emit: 0.16,
    from3d: { shape: 'box', at: [bowX, 0.16 * k, 0], w: 0.26 * k, h: 0.14 * k, d: 0.9 * k },
    dir: 1.2, spread: 1.4, tilt: 0.25,
    speed: [0.5 * k * mot * (0.55 + 0.45 * crest), 1.9 * k * mot * (0.55 + 0.45 * crest)],
    gravity: 3.5 * k, drag: 1.4, life: [0.26, 0.5],
    size: [0.032 * dropSize * k, 0.075 * dropSize * k],
    sizeOver: keys([0, 0.5], [0.14, 1], [0.6, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.12,
    flow: { strength: 0.35 * k, scale: 0.4 * k, scroll: 1.6, z: 0.3 * k },
  });

  // ---- 6. The bow spray fan: droplets flung up and out from the waterline, spread through depth.
  fx.sprites({
    name: 'spray', sprite: 'mote', count: count * fx.intensity, at: 0, emit: 0.34,
    from: { shape: 'box', at: [bowX, 0.18 * k], w: 0.3 * k, h: 0.2 * k },
    dir, spread: fan, speed, gravity, drag: 0.05, life: [0.62, 1.02],
    size: [0.03 * dropSize * k, 0.07 * dropSize * k],
    sizeOver: keys([0, 0.5], [0.1, 1], [0.62, 0.9], [0.88, 0.55], [1, 0]),
    alphaOver: 1, depthOffset: p => (p.r[3] - 0.5) * 1.1 * k,
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.16,
    each(p) {
      const deck = 0.014 * k;
      if (p.y <= deck) { p.alpha = 0; return; }
      const drop = clamp01(1 - (p.y - deck) / (0.14 * k));
      p.aspect *= 1 + 0.5 * drop * drop;
      p.size *= 1 + 0.15 * drop;
    },
  });

  // ---- 7. Heavy drops that arc up and land on the boards, flattening over the last hand's width.
  fx.sprites({
    name: 'spray', sprite: 'drop', count: rain * fx.intensity, at: 0, emit: 0.1,
    from: { shape: 'box', at: [bowX, 0.18 * k], w: 0.28 * k, h: 0.18 * k },
    dir, spread: fan * 0.92, speed, gravity, drag: 0.05, life: [0.62, 1.0],
    size: [0.038 * dropSize * k, 0.08 * dropSize * k], aspect: [1.05, 1.55],
    sizeOver: keys([0, 0.55], [0.08, 1], [0.88, 0.92], [1, 0]),
    alphaOver: 1, depthOffset: p => (p.r[3] - 0.5) * 1.32 * k,
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.16,
    each(p) {
      const deck = 0.012 * k;
      if (p.y <= deck) { p.alpha = 0; return; }
      const drop = clamp01(1 - (p.y - deck) / (0.16 * k));
      p.aspect *= 1 + 0.7 * drop * drop;
      p.size *= 1 + 0.18 * drop;
    },
  });

  // ---- 8. Splat rings and settled beads on the boards, each grid cell firing at its own landing moment.
  fx.shape(deckSplash, {
    name: 'splash', space: 'ground', dur: DURATION, pos: [deckX, 0, 0.034 * k],
    size: [u => deckW * env(u), u => deckH * env(u)],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.18,
    p: { phase, ring: splash, drop: dropSize },
  });

  // ---- 9. Little rebound droplets kicked back up off the deck as the drops land.
  fx.sprites({
    name: 'splash', sprite: 'mote', count: 56 * fx.intensity, at: 0.57, emit: 0.52,
    from: { shape: 'box', at: [deckX, 0.045 * k], w: 1.5 * k, h: 0.05 * k },
    dir: Math.PI / 2, spread: 1.9, speed: [0.5 * splash * mot * k, 1.55 * splash * mot * k],
    gravity: 9.6 * k, drag: 0.2, life: [0.17, 0.33],
    size: [0.022 * dropSize * k, 0.042 * dropSize * k],
    sizeOver: keys([0, 0.55], [0.14, 1], [0.7, 0.8], [1, 0]), alphaOver: 1,
    depthOffset: p => (p.r[3] - 0.5) * 1.3 * k + 0.02 * k,
    color: ['core', 'accent', 'primary'], glow: 0.22,
    each(p) { if (p.y <= 0.025 * k) p.alpha = 0; },
  });

  fx.feel({ at: 0.03, shake: 0.07 * crest, zoom: 0.012 });
  fx.sound('splash', { at: 0.03, pitch: 0.95, volume: 0.76 });
  fx.sound('water', { at: 0.56, pitch: 1.06, volume: 0.44 });
}

export default defineEffect({
  id: 'water.bow-spray-settle',
  title: 'Bow spray settling onto deck',
  category: 'water',
  use: 'Place at the bow of a boat on water when the hull throws a fan of spray up and out that comes down and wets the planked deck.',
  find: {
    en: ['boat spray settling onto deck', 'bow spray landing on the deck', 'hull splash wetting the deck', 'waves washing over the bow', 'spray falling on boat planks'],
    zh: ['船头浪花落上甲板', '船首水花洒在甲板', '海浪打湿甲板', '船头溅水落甲板', '甲板积水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION, extent: 1.33, extentMax: 1.5, center: [0.68, 0.36],
  kind: 'spray', objects: ['deck', 'bow'], elemental: true,
  params: {
    count: { default: 200, min: 70, max: 380, about: 'Number of droplets in the bow spray fan.' },
    rain: { default: 55, min: 20, max: 110, about: 'Heavy drops thrown up that arc down and land on the deck.' },
    reach: { default: 1, min: 0.86, max: 1.05, about: 'Launch speed and reach of the spray, in multiples of the default arc.' },
    fan: { default: 0.68, min: 0.45, max: 0.9, about: 'Angular width of the spray cone in radians.' },
    crest: { default: 0.72, min: 0.35, max: 1.05, about: 'Height and size of the curling bow wave sheet.' },
    dropSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the droplets, landed beads and splashes.' },
    wetness: { default: 0.72, min: 0.32, max: 1, about: 'How much of the deck turns wet and pooled.' },
    splash: { default: 1, min: 0.6, max: 1.45, about: 'Spread of the splat rings and rebound droplets on impact.' },
  },
  variants: {
    lightSpray: {
      about: 'A brief, narrow bow splash that throws few drops and leaves the boards only slightly damp.',
      params: { count: 105, rain: 24, fan: 0.5, crest: 0.48, dropSize: 0.8, wetness: 0.38, splash: 0.78 }, speed: 1.12,
    },
    heavyDrench: {
      about: 'A tall storm bow wave that throws a broad fan and soaks the whole deck in glossy puddles.',
      params: { count: 360, rain: 100, reach: 1.04, fan: 0.88, crest: 1.02, dropSize: 1.25, wetness: 1, splash: 1.35 },
      speed: 0.9, colors: ['#2ea6b2', '#16465c', '#a6e8e2', '#f2fffd'],
      parts: { deck: { colors: ['#39b4bd', '#194459', '#d4f3ea'] } },
    },
    deckOnly: {
      about: 'A sharp close slap of big drops onto a boat deck the game already draws, with no bow art.',
      params: { count: 130, rain: 95, reach: 0.94, dropSize: 1.28, splash: 1.3, wetness: 0.85 },
      speed: 1.16, parts: { bow: { off: true } },
    },
    slowSwell: {
      about: 'A slow, low swell that lifts a wide lazy sheet of spray and lets it settle gently.',
      params: { count: 150, rain: 66, reach: 0.9, fan: 0.8, crest: 0.95, dropSize: 1.08, wetness: 0.86 },
      speed: 0.74,
    },
  },
  build: fx => spray(fx, false),
  reduced: fx => spray(fx, true),
});
