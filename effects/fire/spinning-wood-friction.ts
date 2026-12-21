import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { materialPaint, materialShape } from '../../core/materials.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { billow, scorch } from '../../shapes/matter.ts';
import { spinningWoodTop } from '../../shapes/spinning-wood-top.ts';

type Param = 'size' | 'spin' | 'wobble' | 'sparks' | 'sparkSpeed' | 'smoke' | 'curl' | 'burn';

const DURATION = 2.0;
/** Shape quad half-size per unit of top half-width (the shader's rim sits at uv 0.58). */
const TOP = 1.724;
/** The shader's tip sits at uv -0.66; the layer is raised so the tip turns on the ground. */
const TIP = 0.66;

function buildWoodFriction(fx: Fx<Param>, calm: boolean): void {
  const { size, spin, wobble, sparks, sparkSpeed, smoke, curl, burn } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = size * k;
  const S = R * TOP;
  const phase = fx.rand.angle();
  const seed = fx.rand.next();
  const swirl = fx.rand.sign();
  const restAt = calm ? 0.82 : 0.7;
  const turns = calm ? Math.min(1.1, spin * 0.28) : spin;
  const preTurns = calm ? 0.5 : 1.8;
  const progress = (u: number): number => clamp01(u / restAt);
  // The top spins down smoothly to rest, then shrinks away into its last smoke.
  const turn = (u: number): number => {
    const p = progress(u);
    return TAU * turns * (2 * p - p * p);
  };
  const lean = (u: number): number => {
    const p = progress(u);
    const settle = 1 - 0.78 * clamp01((u - restAt) / Math.max(0.08, 0.86 - restAt));
    return wobble * (0.4 + 0.75 * p) * Math.cos(phase + TAU * preTurns * p) * settle;
  };
  const alive = (u: number): number => {
    if (u <= 0.86) return 1;
    if (u >= 0.985) return 0;
    return 1 - ease.in(clamp01((u - 0.86) / 0.125));
  };
  const heat = keys([0, 0.12], [0.06, 1], [0.42, 0.92], [restAt, 0.42], [0.9, 0], [1, 0]);
  const grow = keys([0, 0.35], [0.12, 1], [1, 1]);
  const flat = fx.look.solid > 0;

  // 1. Scorched friction scar on the ground, glowing along its fissures then cooling.
  const scarW = R * (1.15 + 0.9 * burn);
  fx.shape(scorch, {
    name: 'scorch', space: 'ground', dur: DURATION, pos: [0, 0], rot: seed * 1.4,
    size: [u => scarW * grow(u) * alive(u), u => scarW * 0.66 * grow(u) * alive(u)],
    color: 'core', color2: 'primary', color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.7], [0.06, 1], [0.55, 1], [0.82, 0.45], [0.96, 0], [1, 0]),
    glow: 0,
    p: { radius: 0.9, heat: u => burn * heat(u), cracks: Math.round(9 + 5 * burn) },
  });

  // 2. Heat pool at the grinding tip.
  // Flat styles have no soft light: a hard disc reads as the hot pool without a dithered halo.
  const pool = flat ? disc : glow;
  fx.shape(pool, {
    name: 'glow', dur: DURATION, pos: [0, R * 0.1],
    size: u => R * (flat ? 0.72 : 1) * (0.7 + 0.34 * heat(u)) * (0.9 + 0.25 * burn) * alive(u),
    color: 'secondary', color2: 'core',
    alpha: flat ? 1 : keys([0, 0.55], [0.07, 1], [0.5, 1], [0.82, 0.4], [0.95, 0], [1, 0]),
    glow: flat ? 0 : 0.85,
    p: flat ? { radius: 1, hole: 0, bloom: 1 } : { radius: 1, power: 2.2 },
  });

  // 3. The spinning wooden top itself, leaning about its grinding tip.
  fx.shape(spinningWoodTop, {
    name: 'top', dur: DURATION,
    pos: u => [0, TIP * S * alive(u)],
    size: u => S * alive(u),
    color: fx.recoloured('top') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { turn: turn, tilt: lean, grain: Math.round(7 + 2 * burn), heat: u => heat(u) * (0.55 + 0.45 * burn), seed },
  });

  // 4. A rolling bank of smoke climbing off the hot wood (ray-marched where the host supports it).
  const smokeK = Math.pow(smoke / 0.7, 0.65);
  const rise = 0.75 + 0.5 * smoke;
  fx.volume({
    name: 'smoke', fallback: billow, ...materialShape('smoke'),
    at: 0.1, dur: DURATION - 0.12,
    pos: u => [swirl * curl * 0.26 * Math.sin(u * 4.5 + phase), 0.1 + R * 0.32 + rise * ease.outCubic(u)],
    size: u => 0.55 * k * smokeK * (0.26 + 0.92 * ease.outCubic(u)) * (1 - ease.in(clamp01((u - 0.82) / 0.16))),
    thickness: 0.85,
    density: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.55, 0.8], [0.88, 0.35], [1, 0]),
    turbulence: 0.9, flow: 0.55, glow: 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.55, 0.9], [0.86, 0.4], [1, 0]),
    p: { age: u => u * 0.8, light: u => 2.25 - 0.9 * u, relief: 1 },
  });
  fx.volume({
    name: 'smoke', fallback: billow, ...materialShape('smoke'),
    at: 0.24, dur: DURATION - 0.3,
    pos: u => [swirl * curl * 0.32 * Math.sin(u * 4.2 + phase + 2.4), 0.1 + R * 0.3 + rise * 0.85 * ease.outCubic(u)],
    size: u => 0.42 * k * smokeK * (0.24 + 0.9 * ease.outCubic(u)) * (1 - ease.in(clamp01((u - 0.82) / 0.16))),
    thickness: 0.8,
    density: flat ? 1 : keys([0, 0], [0.12, 0.8], [0.55, 0.7], [0.86, 0.3], [1, 0]),
    turbulence: 1.05, flow: 0.62, glow: 0,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.85], [0.55, 0.8], [0.86, 0.35], [1, 0]),
    p: { age: u => 0.25 + u * 0.75, light: u => 2.0 - 0.8 * u, relief: 1 },
  });

  // 5. Wisps of smoke coiling up round the top (3D puffs).
  const puffs = Math.max(3, Math.round(24 * smoke * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'smoke', sprite: 'puff', at: 0.08, emit: 0.7, count: puffs,
    life: [0.55, 1.05], from: { shape: 'disc', at: [0, R * 0.22], r: 0.06 * R },
    from3d: { shape: 'sphere', at: [0, R * 0.28, 0], r: 0.1 * R },
    dir: Math.PI / 2, spread: 1.35, tilt: 0.45,
    speed: [0.35 * k, 1.5 * k * (0.7 + 0.3 * smoke)], gravity: -1.35, drag: 1.1, dragZ: 1.1,
    orbit: [swirl * curl * 0.55, swirl * curl * 1.4],
    size: [0.08 * smokeK * k, 0.17 * smokeK * k],
    sizeOver: keys([0, 0.4], [0.25, 1], [0.72, 1.45], [1, 1.1]),
    alphaOver: keys([0, 0], [0.12, 0.78], [0.5, 0.55], [1, 0]),
    color: materialPaint('smoke'), glow: 0.18,
  });

  // 6. Sharp wooden shavings ground off the rim, tumbling over the scar.
  const shavings = Math.max(2, Math.round(9 * fx.intensity * (calm ? 0.5 : 1)));
  fx.mesh({
    name: 'shavings', geometry: 'shards', at: 0.02, dur: 0.66, count: shavings, pos: [0, 0, 0.06 + R * 0.08],
    radius: 0.05 * R, size: u => 0.085 * k * (u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.16) : 1),
    speed: 2.1 * k, lift: 1.7 * k, gravity: 6.5, drag: 1.5, spin: calm ? 3 : 12, variation: 0.5,
    alpha: keys([0, 1], [0.78, 1], [0.98, 0], [1, 0]),
    color: fx.recoloured('shavings') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0, fallback: 'none',
  });

  // 7. Sparks sprayed off the grinding tip: a hot fast fan, then a sparser slow tail.
  const sparkTotal = Math.max(2, Math.round(sparks * fx.intensity * (calm ? 0.3 : 1)));
  const early = Math.round(sparkTotal * 0.76);
  for (const late of [false, true]) {
    const count = late ? sparkTotal - early : early;
    const speed = sparkSpeed * k * (calm ? 0.55 : 1) * (late ? 0.68 : 1);
    if (count > 0) fx.field({
      name: 'sparks', sprite: 'spark', at: late ? 0.3 : 0, emit: late ? 0.34 : 0.3, count,
      life: late ? [0.2, 0.44] : [0.15, 0.4],
      from: { shape: 'disc', at: [0, R * 0.1], r: 0.05 * R },
      from3d: { shape: 'sphere', at: [0, R * 0.12, 0], r: 0.06 * R },
      dir: Math.PI / 2, spread: 2.3, tilt: 0.5,
      speed: [speed * 0.5, speed], gravity: 5.2, drag: 1.15, dragZ: 1.15,
      size: [(late ? 0.045 : 0.055) * k, (late ? 0.09 : 0.11) * k],
      sizeOver: keys([0, 0.8], [0.25, 1], [1, 0]),
      aspect: [2.8, 5], rot: 'velocity',
      alphaOver: keys([0, 1], [0.55, 1], [1, 0]),
      color: materialPaint('embers'), glow: 0.95,
    });
  }

  // 8. Glowing embers lifting on the rising heat.
  const embers = Math.max(2, Math.round(sparks * 0.3 * fx.intensity * (calm ? 0.3 : 1)));
  fx.field({
    name: 'sparks', sprite: 'mote', at: 0.06, emit: 0.6, count: embers,
    life: [0.45, 0.95],
    from: { shape: 'disc', at: [0, R * 0.12], r: 0.08 * R },
    from3d: { shape: 'sphere', at: [0, R * 0.14, 0], r: 0.09 * R },
    dir: Math.PI / 2, spread: 1.7, tilt: 0.55,
    speed: [0.4 * k, 1.5 * k], gravity: -1.4, drag: 1.25, dragZ: 1.25,
    size: [0.045 * k, 0.08 * k], sizeOver: keys([0, 0.7], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0.6], [0.18, 1], [0.6, 0.85], [1, 0]),
    color: materialPaint('embers'), glow: 0.9,
  });

  fx.feel({ shake: calm ? 0 : 0.05 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.9, volume: 0.35 });
  fx.sound('hiss', { pitch: 0.8, volume: 0.5 });
}

export default defineEffect<Param>({
  id: 'fire.spinning-wood-friction',
  title: 'Spinning wood friction',
  category: 'fire',
  use: 'Place under a spinning wooden top or spindle grinding on the ground, throwing friction sparks and a coil of smoke.',
  find: {
    en: ['spinning wood sparks and smoke', 'spinning wooden top grinding', 'friction sparks and smoke from wood', 'wood spindle rubbing sparks', 'spinning peg smoking embers'],
    zh: ['旋转木头摩擦冒火花和烟', '木质陀螺摩擦起火', '木头旋转摩擦烟火', '木钻摩擦冒烟', '旋转木块火花'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 3.0,
  center: [0, 0.7],
  kind: 'spray',
  objects: ['top'],
  elemental: true,
  params: {
    size: { default: 0.46, min: 0.32, max: 0.66, about: 'Half-width of the spinning wooden top and the reach of its scorch mark.' },
    spin: { default: 4.5, min: 2, max: 8, about: 'Full turns the top makes before friction brings it to rest.' },
    wobble: { default: 0.16, min: 0.04, max: 0.28, about: 'Sideways lean of the top as it precesses on its tip.' },
    sparks: { default: 90, min: 28, max: 200, about: 'Friction sparks thrown from the grinding tip.' },
    sparkSpeed: { default: 4.6, min: 3, max: 6.5, about: 'Launch speed of the sparks in units per second.' },
    smoke: { default: 0.7, min: 0.25, max: 1.15, about: 'Amount and size of the smoke rising off the hot wood.' },
    curl: { default: 0.8, min: 0.2, max: 1.4, about: 'How far the smoke twists around the spinning top as it rises.' },
    burn: { default: 0.85, min: 0.35, max: 1, about: 'Size and heat of the scorched friction mark on the ground.' },
  },
  variants: {
    hearth: {
      about: 'A slow warm top grinds out thick oak smoke and a modest fan of embers.',
      colors: ['#c9823f', '#6a3a1e', '#ffcf7a', '#fff4d8'],
      params: { spin: 2.8, wobble: 0.2, sparks: 55, sparkSpeed: 3.2, smoke: 1.05, curl: 0.6, burn: 0.95 },
    },
    flint: {
      about: 'A fast hard top spits a dense tight spray of white-hot sparks with a thin thread of smoke.',
      colors: ['#ffd27d', '#6f8fc9', '#ffecc2', '#ffffff'],
      params: { spin: 6.8, wobble: 0.08, sparks: 170, sparkSpeed: 4.8, smoke: 0.3, curl: 0.3, burn: 0.5 },
    },
    greenwood: {
      about: 'A damp green-wood top smoulders into pale twisting smoke with only a few embers.',
      colors: ['#9bd48c', '#3f5a3f', '#d9f0c8', '#f6ffe8'],
      params: { spin: 3.4, wobble: 0.22, sparks: 34, sparkSpeed: 3, smoke: 1.15, curl: 1.35, burn: 0.55, size: 0.54 },
    },
    mini: {
      about: 'A small quick top for tight spaces, with a tidy spray of sparks and a little smoke.',
      params: { size: 0.34, spin: 5.5, wobble: 0.12, sparks: 45, sparkSpeed: 3, smoke: 0.45, curl: 0.6, burn: 0.6 },
    },
  },
  build(fx) {
    buildWoodFriction(fx, false);
  },
  reduced(fx) {
    buildWoodFriction(fx, true);
  },
});
