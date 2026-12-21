import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wetDebris } from '../../shapes/wet-debris-curl.ts';

type Controls = 'radius' | 'pieces' | 'curl' | 'dryTime' | 'gloss' | 'wrinkle' | 'mist' | 'droplets' | 'lift';

const DUR = 2.8;
const PROMOTE = 0.82;
const CLEAR = 0.13;

function scene(fx: Fx<Controls>, calm: boolean): void {
  const { radius, pieces, curl, dryTime, gloss, wrinkle, mist, droplets, lift } = fx.p;
  const R = radius * Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const count = Math.max(1, Math.round(pieces));
  const dry = (u: number): number => ease.smooth(Math.min(1, u / dryTime));
  const clear = (u: number): number => ease.in(Math.min(1, Math.max(0, (u - PROMOTE) / CLEAR)));
  const fadeQuad = (u: number): number => 1 - ease.in(Math.min(1, Math.max(0, (u - 0.84) / 0.12)));
  const quad = (u: number): number => R * (0.88 + 0.12 * ease.outCubic(Math.min(1, u / 0.09))) * fadeQuad(u);

  // 1. The wet debris lying on the ground: flakes dry from their edges inward, rims roll up and crinkle.
  fx.shape(wetDebris, {
    name: 'debris', space: 'ground', dur: DUR, size: quad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.08 : 0.015,
    p: { pass: 0, count, curl, dry, wrinkle, gloss, clear, lift },
  });

  // 2. Wet sheen: broken glints across the damp cores that recede as the flakes dry out.
  fx.shape(wetDebris, {
    name: 'sheen', space: 'ground', dur: DUR, size: quad,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.5 : 0.12,
    p: { pass: 1, count, curl, dry, wrinkle, gloss, clear, lift },
  });

  // 3. Curled shards: small 3D pieces lifting and twisting off the ground as their edges curl dry.
  fx.mesh({
    name: 'curls', geometry: 'shards', dur: DUR,
    count: Math.max(1, Math.round(count * fx.intensity)),
    pos: [0, 0.06 * R, 0],
    radius: 0.60 * R,
    size: (u: number): number => 0.145 * R * (0.45 + 0.65 * ease.smooth(Math.min(1, Math.max(0, (u - 0.06) / 0.42)))),
    speed: 0.05 * R,
    lift: (calm ? 0.5 : 1) * 1.4 * lift * (R / 1.15),
    gravity: 0.15,
    drag: 1.4,
    spin: (calm ? 0.2 : 1) * 1.6,
    tilt: 0.25,
    variation: 0.45,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.55, emissive: 0.2,
    erode: clear,
    fallback: {
      shape: wetDebris,
      spec: {
        name: 'curls', space: 'ground', dur: DUR, size: quad,
        color: 'primary', color2: 'secondary', color3: 'core',
        glow: soft ? 0.2 : 0.04,
        p: { pass: 2, count, curl, dry, wrinkle, gloss, clear, lift },
      },
    },
  });

  // 4. Vapour: soft 3D puffs lifting off the drying flakes and curling away.
  const mistCount = Math.max(3, Math.round((3 + mist * 9) * fx.intensity));
  const puff = R * (0.9 + 0.5 * mist);
  fx.field({
    name: 'vapour', sprite: 'puff',
    at: 0.18, emit: 1.5, count: mistCount,
    life: [0.55, 0.92],
    from3d: { shape: 'box', w: 1.25 * R, h: 0.10 * R, d: 1.25 * R, at: [0, 0.14 * R, 0] },
    speed: [0.02 * R, 0.16 * R],
    gravity: -1.3 * R * (calm ? 0.45 : 1),
    drag: 0.9,
    size: [0.095 * puff, 0.19 * puff],
    sizeOver: keys([0, 0.4], [0.35, 0.95], [1, 0.7]),
    alpha: 1,
    alphaOver: fade(0.10, 0.55),
    color: ['primary', 'core', 'accent'],
    glow: soft ? 0.3 : 0.05,
    flow: { strength: (calm ? 0.04 : 0.14) * R, z: 0.09 * R, scale: 0.45 * R, scroll: 0.5 },
  });

  // 5. Water beads glistening on the wet debris, shrinking away as the surface dries.
  const beadCount = Math.max(2, Math.round(droplets * fx.intensity));
  const beadLife = dryTime * DUR;
  fx.field({
    name: 'beads', sprite: 'mote',
    at: 0.04, emit: 0.06, count: beadCount,
    life: [beadLife * 0.5, beadLife * 0.92],
    from3d: { shape: 'box', w: 1.15 * R, h: 0.07 * R, d: 1.15 * R, at: [0, 0.10 * R, 0] },
    speed: [0.0, 0.02 * R],
    gravity: 0,
    drag: 0.5,
    size: [0.04 * R, 0.09 * R],
    sizeOver: (u: number): number => 1 - u * u,
    alpha: 1,
    alphaOver: fade(0.03, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0.25,
  });

  fx.sound('hiss', { at: 0.05, volume: 0.28, pitch: 1.35 });
  fx.sound('tick', { at: DUR * dryTime * 0.55, volume: 0.32, pitch: 1.2 });
}

export default defineEffect({
  id: 'ambient.wet-debris-curling',
  title: 'Wet debris drying and curling',
  category: 'ambient',
  use: 'Place on a patch of wet scattered debris as the beads dry away, the edges roll and curl up, and faint vapour lifts off.',
  find: {
    en: ['wet debris drying and curling', 'wet scraps curling dry', 'drying leaf litter curl', 'wet paper scraps drying', 'debris drying in the sun'],
    zh: ['湿碎屑晒干卷曲', '湿纸屑卷边', '落叶晾干卷曲', '碎屑风干翘起'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DUR, extent: 1.15, extentMax: 1.5,
  kind: 'deform', objects: [],
  params: {
    radius: { default: 1.15, min: 0.85, max: 1.5, about: 'Half-size of the patch of wet debris on the ground, in units.' },
    pieces: { default: 8, min: 4, max: 8, about: 'Number of debris flakes scattered across the patch.' },
    curl: { default: 0.6, min: 0.15, max: 1, about: 'How tightly the drying edges roll up.' },
    dryTime: { default: 0.62, min: 0.35, max: 0.85, about: 'Share of the play by which the debris has finished drying.' },
    gloss: { default: 0.85, min: 0.2, max: 1.35, about: 'Strength of the wet sheen and glistening beads.' },
    wrinkle: { default: 0.5, min: 0.1, max: 1, about: 'How much the drying flakes crinkle and crease.' },
    mist: { default: 0.55, min: 0.1, max: 1, about: 'Amount of vapour that lifts off the drying debris.' },
    droplets: { default: 8, min: 3, max: 14, about: 'Number of water beads glistening on the wet debris.' },
    lift: { default: 0.35, min: 0.1, max: 0.6, about: 'How high and how far the curling shards lift and twist off the ground.' },
  },
  variants: {
    wetPaper: {
      about: 'Pale soggy paper scraps that dry fast and curl their edges sharply.',
      colors: ['#d9c9a3', '#5d6b6a', '#fff0c2', '#ffffff'],
      params: { curl: 0.92, dryTime: 0.46, gloss: 0.65, wrinkle: 0.8, pieces: 7, radius: 1.05, mist: 0.6, droplets: 10, lift: 0.42 },
    },
    dryLeaves: {
      about: 'A wide patch of rich autumn leaf litter curling up into brittle cups.',
      colors: ['#c9712e', '#4a2418', '#f2b24a', '#fff3c4'],
      params: { pieces: 8, radius: 1.4, curl: 0.85, dryTime: 0.55, gloss: 0.55, wrinkle: 0.65, mist: 0.4, droplets: 6, lift: 0.5 },
    },
    soggy: {
      about: 'Barely drying dark scraps that stay low and glossy under heavy water beads.',
      colors: ['#8a9a72', '#1e2c24', '#c7d89c', '#f4ffd9'],
      params: { curl: 0.22, dryTime: 0.85, gloss: 1.35, wrinkle: 0.25, mist: 1, droplets: 14, lift: 0.1, radius: 1.2 },
    },
    snapDry: {
      about: 'Thin warm scraps that snap dry quickly with sharp curls and rising vapour.',
      colors: ['#e7b56a', '#7c3f1d', '#ffe0a0', '#fffbe8'],
      params: { dryTime: 0.35, curl: 1, wrinkle: 1, gloss: 0.45, mist: 0.85, lift: 0.6, droplets: 4, pieces: 5, radius: 1 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
