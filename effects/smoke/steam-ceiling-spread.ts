import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ceilingPlume, ceilingSpread } from '../../shapes/steam-ceiling-plume.ts';

type Params = 'ceiling' | 'spread' | 'plume' | 'wisps' | 'mist' | 'drift' | 'curl';

// 2 s: a whole number of drawings in the stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
const UP = Math.PI / 2;

/** Both the full and the reduced-motion versions share one builder; `calm` slows the mist down and thins it. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { ceiling, spread, plume, wisps, mist, drift, curl } = fx.p as Record<Params, number>;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.5 : 1;
  const H = ceiling;
  const R = spread;
  const pw = plume;
  const turb = curl * (calm ? 0.45 : 1);
  const airy = flat ? 1 / fx.look.chunk : 1;
  const swing = calm ? 0.35 : 1;

  // 1. plume: a ray-marched upright column of steam climbing from the source to the ceiling.
  // The ordinary shape fallback draws the same column in 2D hosts, and its flow is periodic in the loop.
  fx.volume({
    name: 'plume', material: 'steam', fallback: ceilingPlume,
    dur: PERIOD, pos: [0, H * 0.5], size: [pw, H * 0.5],
    thickness: 0.85, density: 0.95, turbulence: turb, flow: 0.3,
    color: 'core', color2: 'primary', color3: 'secondary',
    p: { flow: (u) => (1 - Math.cos(TAU * u)) * swing, billow: turb, density: 1 },
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // 2. ceilingMist: a wide, flat ray-marched slab of mist pooling against the underside of the ceiling.
  // The billow fallback rolls periodically so the loop closes cleanly.
  fx.volume({
    name: 'ceilingMist', material: 'steam', fallback: ceilingSpread,
    dur: PERIOD, pos: [0, H - 0.18 - 0.1 * mist], size: [R, 0.36 + 0.14 * mist],
    thickness: 0.9, density: 0.85 * mist, turbulence: turb, flow: 0.25,
    alpha: soft ? 0.8 : 1,
    color: 'accent', color2: 'primary', color3: 'secondary',
    p: {
      flow: (u) => (1 - Math.cos(TAU * u)) * swing,
      billow: turb,
      density: 0.7 + 0.35 * mist,
    },
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // 3. risingMist: 3D puffs launched up the plume from a box at the source, arriving at the ceiling and fading.
  fx.field({
    name: 'risingMist', sprite: 'puff',
    rate: (5 + 1.6 * wisps) * k * calmK,
    life: [0.55, 1],
    from3d: { shape: 'box', w: pw * 1.1, h: 0.12, d: pw * 1.1, at: [0, 0.08, 0] },
    dir: UP, spread: 0.3,
    speed: [H * 1, H * 1.4],
    gravity: -H * 0.25, drag: 0.8, gravityZ: 0, dragZ: 0.8,
    size: [(0.14 + 0.2 * pw) * airy, (0.24 + 0.28 * pw) * airy],
    sizeOver: keys([0, 0.2], [0.22, 0.72], [0.68, 1], [0.92, 0.86], [1, 0]),
    alpha: soft ? 0.5 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.76, 0.9], [0.94, 0], [1, 0]),
    flow: { strength: 0.24 * turb * calmK, scale: 0.65, scroll: 0.9, z: 0.16 * calmK },
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.22 : 0,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // 4. ceilingMist puffs: 3D particles born at the ceiling that roll outward across it and thin away.
  fx.field({
    name: 'ceilingMist', sprite: 'puff',
    rate: (7 + 3 * mist) * k * calmK,
    life: [0.5, 1],
    from3d: { shape: 'box', w: R * 0.3, h: 0.12, d: R * 0.3, at: [0, H - 0.08, 0] },
    speed: [R * 0.4 * (0.65 + 0.35 * drift), R * 1.3 * (0.65 + 0.35 * drift)],
    gravity: -0.14 * mist, drag: 1.6, gravityZ: 0, dragZ: 1.6,
    size: [(0.14 + 0.17 * pw) * airy, (0.24 + 0.26 * pw) * airy],
    sizeOver: keys([0, 0.3], [0.25, 1], [0.72, 1.05], [1, 0]),
    alpha: soft ? 0.58 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.74, 0.85], [1, 0]),
    flow: { strength: 0.18 * turb * calmK, scale: 0.6, scroll: 0.7, z: 0.12 * calmK },
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.18 : 0,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // 5. wisps: fine glinting motes carried up the column with the steam.
  fx.field({
    name: 'wisps', sprite: 'mote',
    rate: (2 + 0.8 * wisps) * k * calmK,
    life: [0.5, 1],
    from3d: { shape: 'sphere', r: pw * 0.45, at: [0, 0.1, 0] },
    dir: UP, spread: 0.32,
    speed: [H * 0.75, H * 1.15],
    gravity: -H * 0.2, drag: 0.6, gravityZ: 0, dragZ: 0.6,
    size: [0.035 * airy, 0.07 * airy],
    sizeOver: keys([0, 0.15], [0.2, 1], [0.75, 0.85], [1, 0]),
    alpha: soft ? 0.7 : 1,
    alphaOver: keys([0, 0], [0.15, 1], [0.75, 0.8], [1, 0]),
    flow: { strength: 0.32 * turb * calmK, scale: 0.5, scroll: 1.1, z: 0.2 * calmK },
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.35 : 0,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.sound('hiss', { loop: true, volume: 0.16, pitch: 0.8 });
}

export default defineEffect({
  id: 'smoke.steam-ceiling-spread',
  title: 'Steam hitting a ceiling',
  category: 'smoke',
  use: 'Play at a steam source under a low ceiling when rising vapour should climb, strike the ceiling overhead and spread across it.',
  find: {
    en: ['rising steam hitting ceiling', 'steam plume hitting ceiling', 'steam climbs to ceiling and spreads', 'ceiling condensation steam', 'vapour striking the roof'],
    zh: ['上升蒸汽撞到天花板', '蒸汽升到天花板散开', '室内蒸汽顶到屋顶', '蒸汽在天花板铺开', '热气上升遇到顶棚'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.3,
  release: 0.6,
  extent: 1.9,
  extentMax: 3.6,
  center: [0, 1.15],
  kind: 'vapour',
  objects: [],
  params: {
    ceiling: { default: 2.3, min: 1.4, max: 3.2, about: 'Height of the ceiling above the steam source.' },
    spread: { default: 1.7, min: 0.9, max: 2.5, about: 'Half-width of the mist patch spreading across the ceiling.' },
    plume: { default: 0.65, min: 0.4, max: 0.9, about: 'Half-width of the rising steam column.' },
    wisps: { default: 5, min: 2, max: 9, about: 'How much loose rising steam and fine motes climb the column.' },
    mist: { default: 1, min: 0.3, max: 1.6, about: 'Density of the mist pooling against the ceiling.' },
    drift: { default: 0.7, min: 0.2, max: 1.4, about: 'How far the ceiling mist creeps outward from the point of contact.' },
    curl: { default: 1, min: 0.4, max: 1.8, about: 'How much the steam curls and billows as it rises.' },
  },
  variants: {
    narrowRoom: {
      about: 'A low tight ceiling over a narrow steam source.',
      params: { ceiling: 1.75, spread: 1.2, plume: 0.44, wisps: 4, mist: 1.15, drift: 0.5, curl: 1.2 },
    },
    highHall: {
      about: 'A tall broad hall where the plume climbs high and spreads wide.',
      params: { ceiling: 3, spread: 2.3, plume: 0.78, wisps: 8, mist: 1.25, drift: 1.2, curl: 1.35 },
    },
    faintSteam: {
      about: 'A thin gentle wisp of steam barely misting the ceiling.',
      params: { mist: 0.45, wisps: 2, plume: 0.4, drift: 0.3, curl: 0.5 }, speed: 0.75,
    },
  },
  build: (fx) => make(fx as Fx<Params>, false),
  reduced: (fx) => make(fx as Fx<Params>, true),
});
