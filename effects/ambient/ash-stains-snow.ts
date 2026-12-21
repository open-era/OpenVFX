import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ashStain, snowPatch } from '../../shapes/ash-stains-snow.ts';

type Params = 'count' | 'fallSpeed' | 'drift' | 'flakeSize' | 'stains' | 'stainSize' | 'stainSpread' | 'snowSize' | 'speckles';

// One-shot play: ash falls from the air onto a snowbank, settles into dark soot stains, then drifts away with the snow.
const DURATION = 4.2;
// Seconds after the start when ash begins to fall.
const ASH_AT = 0.12;
// Height in units of the ash cloud overhead and the thickness of its spawn volume (kept inside `extent`).
const TOP_Y = 1.85;
const SPAWN_H = 0.32;
// Snowbank height over width.
const SNOW_ASPECT = 0.58;
// How long one stain takes to soak outward once it lands.
const SPREAD_TIME = 0.42;
// Fall acceleration before the fallSpeed parameter.
const BASE_G = 4.6;

/** Shared builder for both full and reduced-motion versions; `calm` eases the flutter and sway. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, fallSpeed, drift, flakeSize, stains, stainSize, stainSpread, snowSize, speckles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const S = snowSize * k;
  const H = S * SNOW_ASPECT;
  const sway = drift * (calm ? 0.3 : 1);
  // Soot stays the theme's dark until a game recolours the effect or the part, then follows its colours.
  const stainCore: Role = fx.recoloured('stains') ? 'secondary' : 'dark';
  const flakeSoot: Role = fx.recoloured('flakes') ? 'primary' : 'dark';
  const dustSoot: Role = fx.recoloured('ashDust') ? 'secondary' : 'dark';

  // ---- 1. The snowbank the ash settles onto (declared in objects so a game with its own snow can drop it).
  // Over a light backdrop the theme turns its hot core dark; paint the snow with the brighter main role there so the
  // dark soot stains keep strong contrast against it.
  const onLight = fx.look.backdrop === 'light';
  // The bank's quad grows in with the play and shrinks away cleanly before the end (flat themes cannot fade it).
  const snowScale = keys([0, 0.55], [0.07, 1], [0.88, 1], [0.97, 0], [1, 0]);
  fx.shape(snowPatch, {
    name: 'snow', space: 'ground', dur: DURATION,
    size: [u => S * snowScale(u), u => H * snowScale(u)],
    color: onLight ? 'primary' : 'core', color2: 'accent', color3: onLight ? 'secondary' : 'primary',
    glow: 0,
    p: { pack: 0.55 },
  });

  // ---- 2. Falling ash: every flake reaches the snow surface before its life ends (real gravity, no drift out of view).
  const g = BASE_G * fallSpeed;
  const root = Math.sqrt(fallSpeed);
  const lifeMin = 0.92 / root;
  const lifeMax = 1.04 / root;
  // Emission window leaves every landing before the snow begins to recede.
  const emit = Math.max(0.35, Math.min(1.95, 3.0 - ASH_AT - lifeMax));

  // 2a. Fine ash dust: motes drifting down through a 3D volume overhead (planar box for 2D, sphere depth for 3D).
  const dustCount = Math.round(count * 2.2 * fx.intensity);
  fx.sprites({
    name: 'ashDust', sprite: 'mote',
    at: ASH_AT, emit, count: dustCount,
    life: [lifeMin * 0.98, lifeMax * 0.98],
    from: { shape: 'box', w: S * 1.9, h: SPAWN_H, at: [0, TOP_Y] },
    flight: { from3d: { shape: 'sphere', at: [0, TOP_Y, 0], r: Math.max(0.5, S * 0.55) }, dragZ: 0.2, flowZ: 0.09 * sway },
    dir: -Math.PI / 2, spread: 0.16 + 0.1 * drift,
    speed: [0.02, 0.28],
    gravity: g, drag: 0.2,
    wobble: { amp: 0.07 * sway, freq: 1.8 },
    size: [flakeSize * 0.36 * k, flakeSize * 0.68 * k],
    aspect: [1, 1.55],
    rot: [0, TAU], spin: [-1.3 * sway, 1.3 * sway],
    sizeOver: keys([0, 0.5], [0.1, 1], [0.88, 1], [1, 0]),
    alpha: flat ? 1 : 0.8,
    alphaOver: flat ? 1 : keys([0, 0], [0.08, 1], [0.9, 1], [1, 0]),
    color: ['primary', 'secondary', dustSoot],
    glow: soft ? 0.24 : 0.02,
    each(p) {
      if (p.y <= 0.04) {
        p.alpha = 0;
        p.size = 0;
      }
    },
  });

  // 2b. Larger charred flakes tumbling down in 3D and winking out as they touch the snow.
  fx.sprites({
    name: 'flakes', sprite: 'shard',
    at: ASH_AT, emit, count: Math.round(count * fx.intensity),
    life: [lifeMin, lifeMax],
    from: { shape: 'box', w: S * 1.9, h: SPAWN_H, at: [0, TOP_Y] },
    flight: { from3d: { shape: 'sphere', at: [0, TOP_Y, 0], r: Math.max(0.4, S * 0.34) }, dragZ: 0.22, flowZ: 0.08 * sway },
    dir: -Math.PI / 2, spread: 0.14 + 0.12 * drift,
    speed: [0.04, 0.42],
    gravity: g, drag: 0.22,
    wobble: { amp: 0.1 * sway, freq: 1.5 },
    size: [flakeSize * 0.6 * k, flakeSize * 1.05 * k],
    aspect: [1.15, 1.72],
    rot: [0, TAU], spin: [-1.9 * sway, 1.9 * sway],
    sizeOver: flat ? keys([0, 0], [0.08, 1], [0.9, 0.92], [1, 0]) : keys([0, 0.35], [0.08, 1], [0.9, 0.85], [1, 0.2]),
    alpha: flat ? 1 : 0.95,
    alphaOver: flat ? 1 : keys([0, 0], [0.08, 1], [0.92, 1], [1, 0]),
    color: ['secondary', flakeSoot, flakeSoot],
    glow: soft ? 0.2 : 0.02,
    each(p) {
      // Never fall through the snow surface or drift out below the patch.
      if (p.y <= 0.05) {
        p.alpha = 0;
        p.size = 0;
      }
    },
  });

  // ---- 3. Dark ash stains settling on the snow where the flakes land.
  const n = Math.max(1, Math.round(stains));
  const tFirst = ASH_AT + lifeMin * 0.95;
  const tLast = Math.max(tFirst + 0.1, Math.min(DURATION - 1.05, ASH_AT + emit + lifeMax * 0.95));
  const startAngle = fx.rand.next() * TAU;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i += 1) {
    const frac = clamp01((i + fx.rand.next()) / n);
    const at = Math.min(DURATION - 1.05, tFirst + (tLast - tFirst) * frac);
    const dur = DURATION - at;
    const angle = startAngle + i * golden + fx.rand.range(-0.2, 0.2);
    const out = Math.sqrt((i + 0.5) / n) * stainSpread * (0.82 + 0.18 * fx.rand.next());
    const px = Math.cos(angle) * out * S * 0.9;
    const py = Math.sin(angle) * out * H * 0.86;
    const sz = stainSize * k * (0.72 + 0.56 * fx.rand.next());
    const blotSeed = fx.rand.next();
    // Each stain's quad opens as it soaks outward and shrinks away before the play ends (clean in flat themes).
    const inset = (u: number): number => {
      const t = u * dur;
      const open = 0.25 + 0.75 * ease.outCubic(clamp01(t / SPREAD_TIME));
      const close = 1 - ease.smooth(clamp01((at + t - DURATION * 0.865) / (DURATION * 0.115)));
      return open * close;
    };
    fx.shape(ashStain, {
      name: 'stains', space: 'ground', at, dur,
      pos: [px, py],
      size: [u => sz * inset(u), u => sz * inset(u)],
      color: stainCore, color2: 'secondary', color3: 'primary',
      glow: 0,
      p: { seed: blotSeed, speckles },
    });
  }

  fx.sound('hiss', { at: 0.04, pitch: 0.62, volume: 0.34 });
  fx.sound('wind', { at: 0.1, pitch: 0.86, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.ash-stains-snow',
  title: 'Ash stains on snow',
  category: 'ambient',
  use: 'Place on a snowbank where falling ash should settle into dark soot stains across the white snow.',
  find: {
    en: [
      'falling ash stains white snow', 'ash settling on snow', 'dark ash stains on snow', 'soot falling on snowfield',
      'volcanic ash on snow', 'snow ash stains', 'ash dirty snow',
    ],
    zh: ['落灰染白雪', '灰烬落在雪上', '雪地灰烬污渍', '飘灰染雪', '灰烬弄脏雪地', '火山灰落雪'],
  },
  events: ['spell.cast', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.6,
  elemental: true,
  kind: 'motes',
  objects: ['snow'],
  params: {
    count: { default: 80, min: 20, max: 200, about: 'Number of charred ash flakes drifting down onto the snow.' },
    fallSpeed: { default: 1, min: 0.55, max: 1.7, about: 'How fast the ash falls: 0.55 floats down, 1.7 pelts onto the snow.' },
    drift: { default: 1, min: 0, max: 2, about: 'How much the falling ash sways and swirls on drafts; 0 drops fairly straight.' },
    flakeSize: { default: 0.09, min: 0.05, max: 0.145, about: 'Size of the falling ash flakes and fine dust.' },
    stains: { default: 9, min: 3, max: 11, about: 'How many dark ash stains settle on the snow.' },
    stainSize: { default: 0.5, min: 0.28, max: 0.82, about: 'Radius of each dark stain soaking into the snow.' },
    stainSpread: { default: 0.72, min: 0.35, max: 0.92, about: 'How far out from the centre the stains settle, as a share of the snow patch.' },
    snowSize: { default: 2.25, min: 1.6, max: 3, about: 'Half-width of the snowbank patch in units.' },
    speckles: { default: 1, min: 0, max: 2, about: 'Strength of the powdery ash speckles dusted round each stain: 0 for none.' },
  },
  variants: {
    blizzard: {
      about: 'A fast, wind-tossed blizzard of fine ash leaves many small stains across a wide snowbank.',
      colors: ['#9fd4ff', '#4a78b5', '#e8f4ff'],
      params: { count: 190, fallSpeed: 1.5, drift: 1.8, flakeSize: 0.065, stains: 11, stainSize: 0.36, stainSpread: 0.86, snowSize: 2.8, speckles: 1.6 },
    },
    heavySoot: {
      about: 'Few heavy charcoal clumps drop straight down and leave big black stains on the snow.',
      colors: ['#5b5f68', '#23252b', '#b8bcc4'],
      glow: 0.4,
      params: { count: 46, fallSpeed: 0.8, drift: 0.35, flakeSize: 0.135, stains: 6, stainSize: 0.76, stainSpread: 0.55, speckles: 1.8 },
    },
    lightDusting: {
      about: 'A sparse shower of fine ash leaves only a few small faint stains before the snow clears.',
      colors: ['#d8dde4', '#8b929c', '#f4f6f9'],
      params: { count: 26, drift: 1.4, flakeSize: 0.06, stains: 4, stainSize: 0.3, speckles: 0.5 },
      parts: { flakes: { density: 0.55 } },
    },
    slowDrift: {
      about: 'Lazily drifting flakes settle slowly with wide, soft stains while the snow lingers longer.',
      speed: 0.78,
      glow: 0.6,
      params: { count: 64, fallSpeed: 0.62, drift: 1.6, flakeSize: 0.1, stains: 10, stainSize: 0.58, speckles: 1.3 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
