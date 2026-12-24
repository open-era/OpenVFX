import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { groundMist, mistWall } from '../../shapes/hollow-mist-column.ts';

type P = 'radius' | 'hollow' | 'height' | 'depth' | 'puffs' | 'rise' | 'curl' | 'puffSize' | 'pool' | 'glints';

/** Seamless loop period: a whole number of drawings in every stepped theme, and twice the longest puff life. */
const PERIOD = 3;
const RELEASE = 0.9;

/** One builder for the normal and reduced-motion (`calm`) versions. */
function draw(fx: Fx<P>, calm: boolean): void {
  const { radius, hollow, height, depth, puffs, rise, curl, puffSize, pool, glints } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const H = height * k;
  const R = radius * k;
  const clear = clamp01(hollow);
  const inner = R * clear;
  const W = Math.max(0.05, (R - inner) * 0.5);
  const cx = (R + inner) * 0.5;
  const halfDepth = R * 0.55 * depth * k;
  const swirl = curl * (calm ? 0.45 : 1);
  const lift = rise * k;
  const poolR = R * pool;
  const S = Math.max(poolR * (flat ? 0.76 : 0.85), inner * 1.25);
  const hole = clamp01(inner / Math.max(0.06, S));
  const phaseA = fx.rand.range(0, 1);
  const phaseB = fx.rand.range(0, 1);
  const phaseG = fx.rand.range(0, 1);
  const seedA = fx.rand.range(1, 17);
  const seedB = fx.rand.range(1, 17);
  const seedG = fx.rand.range(1, 17);

  // Endings over the release: the vapour thins by its veil in soft themes and shrinks shut in every theme.
  const closeWall = { size: keys([0, 1], [0.45, 0.86], [0.95, 0]), p: { veil: keys([0, 1], [0.5, 1], [0.95, 0]) } };
  const closeBase = { size: keys([0, 1], [0.5, 0.9], [0.95, 0]), p: { veil: keys([0, 1], [0.45, 1], [0.95, 0]) } };
  const closePuff = { size: keys([0, 1], [0.55, 0.92], [0.98, 0]) };

  // ---- 1. The column body: two upright ray-marched banks of vapour standing on either side of an
  //         empty core. Left and right are placed in space at x = -cx and x = +cx, with real depth
  //         (thickness) along z; the 2D view draws each bank's soft wall shape in the same place.
  for (const side of [-1, 1] as const) {
    fx.volume({
      name: 'mist', material: 'steam', fallback: mistWall,
      pos: [side * cx, H * 0.5, 0],
      size: [W, H * 0.5],
      thickness: halfDepth / W,
      density: 1.08,
      turbulence: 0.6 + 0.42 * swirl,
      flow: calm ? 0.10 : 0.30 + 0.12 * swirl,
      color: 'secondary', color2: 'primary', color3: 'core',
      glow: soft ? 0.14 : 0.02,
      p: {
        seed: side < 0 ? seedA : seedB, phase: side < 0 ? phaseA : phaseB,
        curl: swirl, billow: 0.3 + 0.28 * swirl + 0.55 * depth, side, veil: 1,
      },
      close: closeWall,
    });
  }

  // ---- 2. Billows: soft puffs born around the foot of each wall and lifted by real buoyancy
  //         (negative gravity). They fan through depth by depthOffset and drift gently outward,
  //         so the hollow middle stays clear while the column breathes around it.
  const boxW = W * (1 + 0.35 * depth);
  const boxH = H * 0.15;
  const fan = 0.55 + 0.35 * depth;
  const depthSpan = halfDepth * 2;
  const rate = Math.max(1, puffs * fx.intensity * 0.5);
  const puff = puffSize * k * (flat ? 0.72 / Math.max(1, chunk) : 1);
  const puffLife: [number, number] = [PERIOD * 0.25, PERIOD * 0.5];
  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'billows', sprite: 'puff', material: 'steam',
      rate, life: puffLife,
      from: { shape: 'box', w: boxW, h: boxH, at: [side * cx, H * 0.18] },
      dir: side > 0 ? 0 : Math.PI, spread: fan,
      speed: [0.08 * k, 0.46 * k],
      gravity: -lift, drag: 1.15,
      wobble: { amp: calm ? 0.05 : 0.11 * (0.6 + 0.4 * swirl), freq: 1.3 },
      depthOffset: p => (p.r[2] - 0.5) * depthSpan * (0.5 + 0.5 * p.u),
      size: [puff * 0.72, puff],
      sizeOver: keys([0, 0.2], [0.18, 0.86], [0.68, 1.04], [1, 1.16]),
      alpha: soft ? 0.9 : 1,
      alphaOver: keys([0, 0], [0.14, 0.9], [0.55, 0.95], [0.8, 0.72], [1, 0]),
      color: ['secondary', 'primary', 'accent', 'accent', 'core'],
      glow: soft ? 0.26 : 0.05,
      close: closePuff,
    });
  }

  // ---- 3. Glints: tiny beads of condensation catching the light as they ride the vapour up.
  const glintRate = Math.max(0, glints * fx.intensity * 0.5);
  if (glintRate > 0) {
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'glints', sprite: 'mote',
        rate: glintRate, life: puffLife,
        from: { shape: 'box', w: boxW, h: boxH, at: [side * cx, H * 0.16] },
        dir: side > 0 ? 0 : Math.PI, spread: 1.2,
        speed: [0.08 * k, 0.42 * k],
        gravity: -lift, drag: 1.15,
        wobble: { amp: calm ? 0.04 : 0.09, freq: 1.7 },
        depthOffset: p => (p.r[2] - 0.5) * depthSpan * 1.1 * (0.35 + 0.65 * p.u),
        size: [0.04, 0.08],
        sizeOver: keys([0, 0.4], [0.2, 1], [0.72, 0.8], [1, 0]),
        alphaOver: keys([0, 0], [0.14, 0.9], [0.6, 0.65], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.8 : 0.25,
        close: closePuff,
      });
    }
  }

  // ---- 4. Base: ragged mist pooled on the floor around the foot of the column, with a clear hole
  //         in the middle matching the hollow core. It lies on the ground (space: 'ground').
  fx.shape(groundMist, {
    name: 'base', space: 'ground', pos: [0, 0],
    material: 'steam',
    size: S,
    color: 'core', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.06 : 0.01,
    p: { seed: seedG, phase: phaseG, curl: swirl, hole, veil: 1 },
    close: closeBase,
  });

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.78 });
}

export default defineEffect({
  id: 'smoke.hollow-mist-column',
  title: 'Hollow mist column',
  category: 'smoke',
  use: 'Place on a figure, altar or pedestal to raise a standing pillar of rising vapour that wraps around it with a clear hollow centre.',
  find: {
    en: ['mist column with clear center', 'hollow mist pillar', 'ring of rising vapour', 'vapour column around a hollow core', 'steam pillar clear middle', 'mist sleeve around target'],
    zh: ['中空雾柱', '中心清澈的雾柱', '中空蒸汽柱', '环形雾柱', '围绕目标的雾柱'],
  },
  events: ['weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.35,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.35,
  center: [0, 0.7],
  kind: 'vapour',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.02, min: 0.72, max: 1.28, about: 'Outer half-width of the column in units.' },
    hollow: { default: 0.36, min: 0.26, max: 0.54, about: 'Share of the column radius left clear in the middle.' },
    height: { default: 2.35, min: 1.85, max: 3.05, about: 'Height of the vapour column in units.' },
    depth: { default: 1, min: 0.55, max: 1.45, about: 'Thickness of the vapour walls through the depth of the scene.' },
    puffs: { default: 26, min: 10, max: 52, about: 'Rising vapour puffs per second around the column.' },
    rise: { default: 2.05, min: 0.9, max: 2.8, about: 'Buoyancy lifting the vapour upward.' },
    curl: { default: 0.7, min: 0.25, max: 1.25, about: 'How strongly the vapour billows and curls.' },
    puffSize: { default: 0.26, min: 0.17, max: 0.36, about: 'Size of the largest rising puffs in units.' },
    pool: { default: 1.35, min: 0.75, max: 1.6, about: 'Reach of the pooled mist on the ground as a multiple of the column radius.' },
    glints: { default: 9, min: 0, max: 20, about: 'Tiny condensing glints drifting up per second; 0 for none.' },
  },
  variants: {
    warmSpring: {
      about: 'A warmer, wider column of slow amber steam rising from a broad ground pool.',
      colors: ['#b8744c', '#6b4027', '#ffb168', '#fff3de'], speed: 0.85,
      params: { radius: 1.05, hollow: 0.48, height: 2.3, pool: 1.5, rise: 1.45, puffs: 20, curl: 0.55, puffSize: 0.28 },
    },
    frostPillar: {
      about: 'A tall, narrow icy column of crisp vapour that rises fast and curls little.',
      colors: ['#8cc9ee', '#39699e', '#c8f1ff', '#f4feff'],
      params: { radius: 0.76, hollow: 0.48, height: 3.0, depth: 0.8, puffSize: 0.2, rise: 2.6, curl: 0.35, puffs: 34, glints: 14 },
    },
    thickGhost: {
      about: 'A broad violet shroud of dense rolling vapour with a narrow clear core.',
      colors: ['#9a78e0', '#43307f', '#d6b8ff', '#fdf5ff'], speed: 0.8,
      params: { radius: 1.2, hollow: 0.3, height: 2.35, depth: 1.35, puffSize: 0.33, rise: 1.15, curl: 1.1, puffs: 44, pool: 1.5 },
    },
    mini: {
      about: 'A compact low column for small targets and tight spaces.',
      scale: 0.68,
      params: { radius: 0.74, hollow: 0.42, height: 1.9, pool: 1.2, puffs: 18, puffSize: 0.2, rise: 1.5, curl: 0.6, glints: 6 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
