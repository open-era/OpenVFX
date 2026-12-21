import { clamp01, defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { crystalOutline } from '../../shapes/crystal-outline.ts';

type Params = 'height' | 'shards' | 'burst' | 'dissolve' | 'crack' | 'trace' | 'erase' | 'line' | 'facet' | 'dust';

/** Total play length in seconds. */
const DUR = 2.4;

function draw(fx: Fx<Params>) {
  const { height, shards, burst: throwSpeed, dissolve, crack, trace, erase, line, facet, dust } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const motion = fx.reduced ? 0.32 : 1;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const halfH = H / 2;
  const phase = fx.rand.next();
  const shardN = Math.max(6, Math.round(shards * fx.intensity));
  const dustN = Math.max(6, Math.round(dust * fx.intensity));

  // 1. The intact crystal: a faceted prism shaft, a pointed crown and two smaller flank crystals standing on
  //    the floor, all one object part ('crystal'). It holds until the break, then gives way to the shards.
  fx.mesh({
    name: 'crystal', geometry: 'column', count: 1, variation: 0,
    pos: [0, 0, 0], size: H * 0.5, dur: crack,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.28,
    fallback: {
      shape: disc, spec: {
        name: 'crystal', dur: crack, pos: [0, H * 0.26], size: H * 0.115,
        color: 'primary', color2: 'accent', p: { hole: -0.1, radius: 0.85 },
      },
    },
  });
  fx.mesh({
    name: 'crystal', geometry: 'spikes', count: 1, variation: 0,
    pos: [0, 0, H * 0.5], size: H * 0.5, dur: crack,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.68, emissive: 0.34,
    fallback: {
      shape: disc, spec: {
        name: 'crystal', dur: crack, pos: [0, H * 0.76], size: H * 0.1,
        color: 'accent', color2: 'primary', p: { hole: -0.1, radius: 0.85 },
      },
    },
  });
  fx.mesh({
    name: 'crystal', geometry: 'spikes', count: 2, variation: 0,
    pos: [0, 0, 0], radius: H * 0.16, size: H * 0.45, dur: crack,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.58, emissive: 0.3,
    fallback: {
      shape: disc, spec: {
        name: 'crystal', dur: crack, pos: [0, H * 0.17], size: H * 0.2,
        color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.85 },
      },
    },
  });

  // 2. The break: a hot burst of light at the waist of the crystal.
  fx.shape(burst, {
    name: 'flash', at: crack - 0.02, dur: 0.2,
    pos: [0, H * 0.52], size: u => H * 0.34 * (0.5 + 0.75 * ease.out(u)),
    color: 'core', color2: 'accent', alpha: u => 1 - u * u, glow: soft ? 0.75 : 0.2,
    p: { radius: ramp(0.88, 0.28, ease.out), spikes: 10, sharp: 2.2, inner: 0.05, jitter: 0.75 },
  });

  // 3. Broken facets: shards of the crystal thrown outward in 3D from the shatter waist, tumbling, falling
  //    and crumbling to nothing as they dissolve.
  fx.mesh({
    name: 'shards', geometry: 'shards', count: shardN, variation: 0.55,
    pos: [0, 0, H * 0.52], radius: H * 0.11,
    size: u => H * 0.105 * (1 - 0.3 * u),
    speed: throwSpeed * motion, lift: 1.25 * motion, gravity: 3.6, drag: 1.05, spin: 6.5,
    erode: u => clamp01(u * u * 1.06),
    at: crack, dur: dissolve,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.72, emissive: 0.45,
    fallback: {
      shape: burst, spec: {
        name: 'shards', at: crack, dur: dissolve, pos: [0, H * 0.5],
        size: u => H * 0.34 * (0.4 + 0.75 * ease.out(u)),
        color: 'accent', color2: 'primary', alpha: u => 1 - u * u,
        p: { radius: 0.82, spikes: 11, sharp: 2, inner: 0.05, jitter: 0.7 },
      },
    },
  });

  // 4. Fine crystal motes shed through the break volume, drifting out on a 3D box emission and settling.
  fx.field({
    name: 'dust', sprite: 'mote',
    at: crack, emit: Math.min(dissolve * 0.62, 0.78), count: dustN,
    life: [0.42, 0.78],
    from3d: { shape: 'box', w: 0.3 * H, h: 0.95 * H, d: 0.3 * H, at: [0, H * 0.52, 0] },
    speed: [0.25 * throwSpeed * motion, 0.85 * throwSpeed * motion], gravity: 1.4, drag: 1.4,
    size: [0.055 * k, 0.115 * k], aspect: [1.2, 2.1], rot: [0, TAU], spin: [-4 * motion, 4 * motion],
    sizeOver: fall(0.25), alphaOver: fade(0.08, 0.45),
    color: ['core', 'accent', 'primary', 'secondary'], glow: soft ? 0.55 : 0.12,
  });

  // 5. Quick glittering sparks thrown from the same waist.
  fx.field({
    name: 'glints', sprite: 'spark',
    at: crack - 0.02, count: Math.max(4, Math.round(shardN * 1.25)),
    life: [0.3, 0.62],
    from3d: { shape: 'sphere', r: 0.13 * H, at: [0, H * 0.52, 0] },
    speed: [0.6 * throwSpeed * motion, 1.9 * throwSpeed * motion], gravity: 3.2, drag: 1.2,
    size: [0.045 * k, 0.09 * k], aspect: [1.8, 3.2], rot: 'velocity',
    sizeOver: fall(0.3), alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.8 : 0.2,
  });

  // 6. Ground contact: a shock ring and a forked fracture scar on the floor at the crystal's foot, both
  //    eroding away with the break.
  fx.shape(ring, {
    name: 'shock', space: 'ground', at: crack, dur: Math.min(0.62, dissolve),
    size: u => 0.68 * H * (0.45 + 0.8 * ease.out(u)),
    color: 'accent', color2: 'primary', alpha: u => 1 - u * u, glow: soft ? 0.3 : 0.1,
    p: { radius: 0.7, width: u => 0.16 * (1 - 0.85 * u), bloom: 0.8 },
  });
  fx.mesh({
    name: 'shock', geometry: 'cracks', count: 1, variation: 0,
    pos: [0, 0, 0.006], rot: phase * TAU,
    size: u => 0.62 * H * (0.75 + 0.35 * ease.out(u)),
    erode: u => clamp01(u * 1.1),
    at: crack, dur: Math.min(0.72, dissolve),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.45, emissive: 0.3,
    fallback: {
      shape: ring, spec: {
        name: 'shock', space: 'ground', at: crack, dur: Math.min(0.72, dissolve),
        size: u => H * 0.62 * (0.5 + 0.45 * ease.out(u)), color: 'primary', color2: 'accent',
        alpha: u => 1 - u * u, p: { radius: 0.7, width: u => 0.13 * (1 - u), bloom: 0.5 },
      },
    },
  });

  // 7. What is left: the thin crystal silhouette traced on from the ground up in the crystal's place, held
  //    bright, then breaking into dashes and dissolving at the end.
  const outlineDur = Math.max(0.4, DUR - crack);
  const traceSpan = Math.min(trace, outlineDur * 0.5);
  const outlineEnd = 0.9;
  const eraseStart = clamp01((outlineDur - erase) / outlineDur - (1 - outlineEnd));
  const outlineHalfH = H * 0.6075;
  const outlineHalfW = H * 0.3305;
  // The shader has already erased the line by u = outlineEnd; shrink the empty quad to nothing over the tail so
  // the frame measures no shape area left at the end.
  const tail = (u: number) => clamp01((1 - u) / 0.07);
  fx.shape(crystalOutline, {
    name: 'outline', at: crack, dur: outlineDur,
    pos: [0, halfH],
    size: [u => outlineHalfW * tail(u), u => outlineHalfH * tail(u)],
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.32 : 0.1,
    p: {
      width: line / outlineHalfH,
      draw: u => 1.2 * ease.out(clamp01((u * outlineDur) / Math.max(0.05, traceSpan))),
      erase: u => clamp01((u - eraseStart) / Math.max(0.02, outlineEnd - eraseStart)),
      facet,
    },
  });

  fx.feel({ at: crack, shake: 0.18, hitstop: 25, zoom: 0.02 });
  fx.sound('chime', { at: Math.max(0, crack - 0.16), pitch: 1.42, volume: 0.18 });
  fx.sound('hit', { at: crack, pitch: 1.28, volume: 0.42 });
  fx.sound('sparkle', { at: crack + 0.04, pitch: 1.18, volume: 0.38 });
  fx.sound('shimmer', { at: crack + traceSpan * 0.5, pitch: 1.1, volume: 0.22 });
  fx.sound('sweep', { at: Math.max(0.1, DUR - erase - 0.05), pitch: 0.95, volume: 0.14 });
}

export default defineEffect({
  id: 'arcane.crystal-shatter-outline',
  title: 'Crystal shatters into outline',
  category: 'arcane',
  use: 'Place on a standing crystal or crystal cluster when it bursts into facets that dissolve and leaves only a thin crystal outline.',
  find: {
    en: ['shattered crystal dissolves into outline', 'crystal breaks leaving outline', 'crystal cluster shatters', 'crystal facets dissolve', 'broken crystal silhouette'],
    zh: ['水晶碎裂消散', '水晶碎成轮廓', '晶体碎解', '水晶裂成剪影', '水晶碎裂留下轮廓'],
  },
  events: ['hit.heavy', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 3.1,
  center: [0, 1.05],
  elemental: true,
  kind: 'debris',
  objects: ['crystal'],
  params: {
    height: { default: 1.9, min: 1.5, max: 2.4, about: 'Height of the standing crystal cluster in units.' },
    shards: { default: 22, min: 10, max: 34, about: 'Number of broken facets thrown free when the crystal shatters.' },
    burst: { default: 1.8, min: 0.9, max: 2.4, about: 'Outward speed of the thrown crystal facets in units per second.' },
    dissolve: { default: 1.0, min: 0.55, max: 1.15, about: 'Seconds the broken facets take to crumble away.' },
    crack: { default: 0.5, min: 0.32, max: 0.75, about: 'Seconds the intact crystal holds before it shatters.' },
    trace: { default: 0.3, min: 0.15, max: 0.55, about: 'Seconds the crystal outline takes to trace on after the break.' },
    erase: { default: 0.5, min: 0.25, max: 0.7, about: 'Seconds the outline takes to dissolve away at the end.' },
    line: { default: 0.055, min: 0.03, max: 0.085, about: 'Thickness of the crystal outline in effect units.' },
    facet: { default: 0.75, min: 0.3, max: 1, about: 'Strength of the inner facet ridges inside the crystal outline.' },
    dust: { default: 54, min: 16, max: 78, about: 'Fine crystal motes shed as the crystal breaks apart.' },
  },
  variants: {
    sapphire: {
      about: 'A tall deep-blue crystal that breaks slowly into a broad shower of facets.',
      colors: ['#5fc8ff', '#1c4fa8', '#d9f4ff', '#ffffff'],
      speed: 0.85,
      params: { height: 2.15, shards: 26, burst: 2, dissolve: 1.02, dust: 62, line: 0.06 },
    },
    rubyBurst: {
      about: 'A red crystal that bursts quickly into a tight hard spray of small glowing shards.',
      colors: ['#ff3b5c', '#8c1132', '#ffd5a8'],
      speed: 1.18,
      params: { height: 1.7, shards: 30, burst: 2.3, dissolve: 0.62, dust: 30, line: 0.04, trace: 0.18 },
    },
    ghostOutline: {
      about: 'A pale crystal that sheds only a few facets so the thin outline lingers almost alone.',
      colors: ['#d8f7ff', '#6b7fa8', '#ffffff'],
      params: { height: 2.2, shards: 10, burst: 1.1, dust: 18, trace: 0.5, erase: 0.68, line: 0.038, facet: 0.5 },
    },
    mini: {
      about: 'A compact low crystal cluster that breaks into a few bright chips close to the ground.',
      scale: 0.75,
      params: { height: 1.55, shards: 12, burst: 1.2, dissolve: 0.75, dust: 26, line: 0.055 },
    },
  },
  build(fx) { draw(fx); },
});
