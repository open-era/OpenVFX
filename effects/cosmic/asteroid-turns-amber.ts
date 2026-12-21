import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { materialShape } from '../../core/materials.ts';
import { amberCrust, coldRim, heatVeil, sunHalo, sunlitRock } from '../../shapes/asteroid-amber.ts';

type Params = 'radius' | 'warm' | 'front' | 'turns' | 'rough' | 'embers' | 'halo' | 'haze' | 'dust' | 'cool';

/** Three whole seconds: 45 drawings in toon at 15 a second and 36 in pixel at 12. */
const DURATION = 3;
/** The rock polygon's radius in its own uv, so a quad of R / ROCK shows the rock at radius R. */
const ROCK = 0.7;
/** When the heat front finishes crossing the sunlit face and the warm bloom peaks, as a fraction of the play. */
const WARMED = 0.66;
/** When the rock starts shrinking away, so no theme is left with a ghost. */
const CLEAR = 0.86;

/** Shared by the full and the reduced-motion builds; `calm` only slows the turn and settles the drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, warm, front, turns, rough, embers, halo, haze, dust, cool } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const quad = R / ROCK;
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, TAU);
  const speedK = 0.72 + 0.28 * Math.min(1.4, k);

  // Heat rises steadily from the first moment to WARMED, then holds while the rock glows amber.
  const rise = (u: number): number => ease.smooth(clamp01(u / WARMED));
  // Everything stays whole until CLEAR, then shrinks away cleanly before the play ends.
  const shut = (u: number): number => (u <= CLEAR ? 1 : 1 - ease.in(clamp01((u - CLEAR) / (0.985 - CLEAR))));
  const turn = (u: number): number => phase + TAU * turns * (calm ? 0.34 : 1) * u;
  const warmAt = (u: number): number => warm * rise(u);
  const frontAt = (u: number): number => front * ease.smooth(clamp01((u - 0.03) / (WARMED - 0.03)));
  const bloomAt = (u: number): number => (0.07 + 0.93 * rise(u)) * shut(u);
  const shapeTurn = (u: number): number => turn(u);

  // ---- 1. halo: the warm bloom of heated light around the sunlit side, behind the rock.
  const haloR = quad * (flat ? 1.1 : 1.58) * halo;
  fx.shape(sunHalo, {
    name: 'halo',
    pos: [-0.26 * R, 0.26 * R],
    size: (u) => haloR * (0.66 + 0.34 * rise(u)) * shut(u),
    color: 'core',
    color2: 'gold',
    glow: soft ? 0.55 : 0.08,
    alpha: (u) => (flat ? 0.92 : 0.72) * bloomAt(u),
    p: { radius: 0.94, power: 2.1 },
  });

  // ---- 2. asteroid: the cold faceted stone body, slowly turning in space.
  fx.shape(sunlitRock, {
    name: 'asteroid',
    size: (u) => quad * shut(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'gold',
    glow: soft ? 0.12 : 0,
    alpha: 1,
    p: {
      rough,
      turn: shapeTurn,
      seed,
      cool,
      glint: (u) => 0.45 + 0.35 * rise(u),
    },
  });

  // ---- 3. asteroid: the amber heat crust spreading over the sunlit face, hottest on the sunward limb.
  fx.shape(amberCrust, {
    name: 'asteroid',
    size: (u) => quad * shut(u),
    color: 'gold',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.42 : 0.12,
    alpha: 1,
    p: {
      rough,
      turn: shapeTurn,
      seed,
      front: frontAt,
      warm: warmAt,
      bloom: soft ? 0.6 * warm : 0,
    },
  });

  // ---- 4. coldRim: cool starlight rim on the shadowed limb, laid over the stone and steady while it warms.
  fx.shape(coldRim, {
    name: 'coldRim',
    size: (u) => quad * 1.03 * shut(u),
    color: 'accent',
    color2: 'secondary',
    glow: soft ? 0.35 : 0.05,
    alpha: (u) => (flat ? 1 : 0.92) * shut(u),
    p: {
      rough,
      turn: (u) => turn(u) * 0.6 + 0.35,
      seed,
      width: (u) => 0.09 + 0.02 * rise(u),
    },
  });

  // ---- 5. haze: faint heated vapour lifting off the sunlit face (3D volume with an ordinary heat-veil fallback).
  fx.volume({
    ...materialShape('fire'),
    name: 'haze',
    fallback: heatVeil,
    pos: (u) => [-0.38 * R, 0.24 * R + 0.42 * R * u],
    at: 0.12,
    dur: DURATION - 0.12,
    size: [(u) => 0.66 * R * (0.55 + 0.45 * rise(u)) * shut(u), (u) => 0.78 * R * (0.6 + 0.4 * rise(u)) * shut(u)],
    thickness: 0.65,
    density: (u) => haze * (0.18 + 0.82 * rise(u)) * shut(u),
    turbulence: calm ? 0.5 : 0.8,
    flow: calm ? 0.35 : 0.75,
    glow: soft ? 0.3 : 0,
    alpha: (u) => (flat ? 1 : 0.85) * shut(u),
    p: {
      rise: (u) => 0.35 * u,
      wisp: 0.5,
      heat: (u) => (flat ? 1 : 0.3 + 0.7 * rise(u)),
    },
  });

  // ---- 6. embers: warm motes born on the sunlit face, lifting off into 3D space and cooling to ember red.
  const emberLife: readonly [number, number] = [0.55, 1.15];
  const emberAt = 0.22;
  const emberEmit = Math.max(0.2, DURATION - 0.34 - emberAt - emberLife[1]);
  fx.field({
    name: 'embers',
    sprite: 'mote',
    at: emberAt,
    emit: emberEmit,
    count: Math.max(4, Math.round(embers * n)),
    life: emberLife,
    from3d: { shape: 'sphere', at: [-0.34 * R, 0.28 * R, 0.16 * R], r: 0.62 * R },
    dir: Math.PI * 0.72,
    spread: 1.5,
    tilt: 0.32,
    speed: [0.32 * speedK * R, 1.05 * speedK * R],
    drag: 0.95,
    dragZ: 0.6,
    gravity: -0.16 * R,
    gravityZ: 0.1,
    flow: { strength: calm ? 0.07 : 0.22, scale: 0.55, scroll: calm ? 0.25 : 0.6, z: 0.12 },
    size: [0.048 * k * R, 0.092 * k * R],
    sizeOver: keys([0, 0.12], [0.16, 1], [0.72, 0.8], [1, 0]),
    alpha: flat ? 0.95 : 0.95,
    alphaOver: fade(0.12, 0.34),
    color: ['gold', 'primary', 'secondary'],
    glow: soft ? 0.9 : 0.4,
  });

  // ---- 7. dust: cool starlight specks drifting around the asteroid in 3D, catching the cold rim's light.
  const dustLife: readonly [number, number] = [0.9, 1.6];
  const dustEmit = Math.max(0.3, DURATION - 0.2 - dustLife[1]);
  fx.field({
    name: 'dust',
    sprite: 'mote',
    emit: dustEmit,
    count: Math.max(4, Math.round(dust * n)),
    life: dustLife,
    from3d: { shape: 'sphere', at: [0, 0, 0], r: 1.45 * R },
    speed: [0.05 * R, 0.36 * R],
    drag: 0.5,
    orbit: [0.08, 0.3],
    flow: { strength: calm ? 0.05 : 0.15, scale: 0.7, scroll: calm ? 0.2 : 0.45, z: 0.08 },
    size: [0.03 * k * R, 0.066 * k * R],
    sizeOver: keys([0, 0.14], [0.18, 1], [0.74, 0.85], [1, 0]),
    alpha: flat ? 0.95 : 0.92,
    alphaOver: fade(0.14, 0.36),
    color: ['accent', 'accent', 'secondary'],
    glow: soft ? 0.9 : 0.25,
  });

  // ---- 8. halo: the warm light the heated rock throws onto the scene.
  fx.light({
    name: 'halo',
    color: 'gold',
    radius: 3.2 * R * halo,
    intensity: (u) => (0.25 + 0.7 * rise(u)) * shut(u) * (calm ? 0.7 : 1),
  });

  fx.sound('hiss', { at: 0.14, volume: 0.26, pitch: 0.62 });
  fx.sound('rise', { at: DURATION * 0.42, volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'cosmic.asteroid-turns-amber',
  title: 'Asteroid turns amber',
  category: 'cosmic',
  use: 'Place on an asteroid or space rock when it drifts into sunlight and warms from cold stone to a glowing amber body.',
  find: {
    en: [
      'asteroid warms to amber in sunlight',
      'asteroid turns amber near the sun',
      'sun-heated asteroid glows amber',
      'rock warming amber in sun',
      'asteroid heating up near a star',
    ],
    zh: ['小行星在阳光下变琥珀色', '小行星靠近太阳变暖发亮', '小行星被太阳晒热发琥珀光', '岩石受热变琥珀色'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  extentMax: 5.8,
  kind: 'glow',
  objects: ['asteroid'],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.65, max: 1.3, about: 'Half-size of the asteroid and its warm glow in effect units.' },
    warm: { default: 1, min: 0.35, max: 1.5, about: 'How hot the amber glow of the heated rock is.' },
    front: { default: 0.86, min: 0.35, max: 1, about: 'How much of the sunlit face the amber heat front covers by the end; 0.35 is a thin sunward seam.' },
    turns: { default: 0.55, min: 0, max: 1.3, about: 'How many slow turns the asteroid makes while it warms; 0 holds it still.' },
    rough: { default: 0.36, min: 0.12, max: 0.7, about: 'How craggy the asteroid silhouette is.' },
    embers: { default: 90, min: 24, max: 180, about: 'How many warm motes lift off the sunlit face.' },
    halo: { default: 1, min: 0.55, max: 1.7, about: 'Size of the warm bloom around the sunlit side, a multiple of its usual reach.' },
    haze: { default: 0.7, min: 0.15, max: 1.35, about: 'Density of the faint heat vapour rising off the rock.' },
    dust: { default: 120, min: 40, max: 230, about: 'How many cool starlight specks drift around the asteroid.' },
    cool: { default: 0.55, min: 0.15, max: 1, about: 'How much the unheated stone is dimmed before it warms; 1 is darkest.' },
  },
  variants: {
    sunbaked: {
      about: 'A thoroughly baked asteroid glowing deep amber with a wide bloom and a heavy drift of warm motes.',
      colors: ['#e08a2a', '#4d332c', '#79b8e0', '#fff0bf'],
      params: { warm: 1.35, front: 1, halo: 1.2, embers: 140, haze: 1.1, turns: 0.35 },
    },
    coldDrift: {
      about: 'A dim, slow-warming asteroid whose amber edge creeps in late with only a few faint motes.',
      colors: ['#b8742e', '#3a2c33', '#8fd0ff', '#ffe2a8'],
      params: { front: 0.42, warm: 0.85, embers: 36, halo: 0.72, haze: 0.35, turns: 0.28, cool: 0.9 },
    },
    emberDust: {
      about: 'The warm bloom, heat haze and drifting embers without the asteroid body, for a game that draws its own rock.',
      colors: ['#e0902e', '#3d2f36', '#7fb8d8', '#fff0c4'],
      parts: { asteroid: { off: true }, coldRim: { off: true } },
      params: { embers: 130, halo: 1, haze: 0.85, dust: 90 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
