import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flameAura, warmFlame, warmMoundLight, warmPool, whiteMound } from '../../shapes/light-flame-white-mound.ts';

type Param =
  | 'moundSize'
  | 'flameSize'
  | 'flameWidth'
  | 'flicker'
  | 'wash'
  | 'glowReach'
  | 'embers'
  | 'drift';

/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
const RELEASE = 0.72;

/** Shrink to nothing by 62% of the release and stay gone: flat themes have no fades to hide behind. */
const shut = (e: number): number => (e >= 0.62 ? 0 : 1 - ease.in(e / 0.62));
/** The flame snuffs out first, before the mound and its pool of light contract away. */
const snuff = (e: number): number => (e >= 0.44 ? 0 : 1 - ease.in(e / 0.44));

/** Shared builder for the full and the reduced-motion play, so the two cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.moundSize * Math.sqrt(fx.intensity);
  const FS = fx.p.flameSize;
  const FW = fx.p.flameWidth;
  const reach = fx.p.glowReach;
  const F = fx.p.flicker * (calm ? 0.22 : 1);
  const drift = fx.p.drift * (calm ? 0.45 : 1);
  const soft = fx.look.edge > 0.2;

  // Per-play phase from the seed: two plays flicker and sway differently while the loop still closes.
  const ph = fx.rand.angle();
  // Periodic flame and firelight pulse over the 2 s period; whole cycles per period keep the loop seamless.
  const pulse = (u: number): number =>
    1 + F * 0.34 * (0.5 * Math.sin(TAU * 2 * u + ph) + 0.3 * Math.sin(TAU * 3 * u + ph * 1.7) + 0.2 * Math.sin(TAU * 5 * u + ph * 2.3));
  const sway = (u: number): number => F * (0.5 * Math.sin(TAU * 2 * u + ph) + 0.22 * Math.sin(TAU * 3 * u + ph * 1.3));

  // Scene geometry in effect units. The dome sits on the ground at the origin: crest at y = R, near base rim at -R/2.
  const fw = 0.78 * FS * FW * R;
  const fh = 0.6 * FS * R;
  const baseY = R - 0.06 * R;
  const flameY = baseY + 0.86 * fh;
  const auraK = 0.7 + 0.3 * FS;
  const ax = 0.78 * R * reach * auraK;
  const ay = 0.95 * R * reach * auraK;
  const pw = 1.95 * R * reach;
  const ph2 = 0.78 * R * reach;

  // 1. Warm pool of firelight spilled across the ground around the mound foot (the floor plane in 3D hosts).
  fx.shape(warmPool, {
    name: 'pool', space: 'ground', pos: [0, 0],
    size: [pw, ph2],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.85 : 0.14,
    p: { glow: (u) => (0.45 + 0.55 * fx.p.wash) * (0.78 + 0.22 * pulse(u)) },
    close: { size: shut },
  });

  // 2. The rounded white mound: a ground hemisphere in 3D hosts lit by the flame's light, with its matched 2D fallback.
  fx.mesh({
    name: 'mound', geometry: 'dome', size: R, pos: [0, 0, 0],
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.55, emissive: soft ? 0.34 : 0.12,
    close: { size: shut },
    fallback: {
      shape: whiteMound,
      spec: {
        name: 'mound', pos: [0, 0.25 * R], size: [1.087 * R, 0.872 * R],
        color: 'core', color2: 'accent', color3: 'primary',
        glow: soft ? 0.35 : 0.1,
        p: { lit: pulse, wash: fx.p.wash, sway },
        close: { size: shut },
      },
    },
  });

  // 3. Warm firelight thrown across the lit face of the mound, aligned with its dome silhouette.
  fx.shape(warmMoundLight, {
    name: 'glow', pos: [0, 0.25 * R], size: [1.087 * R, 0.872 * R],
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.9 : 0.12,
    p: { lit: pulse, wash: fx.p.wash, sway },
    close: { size: shut },
  });

  // 4. The warm halo of the flame in the air around it.
  fx.shape(flameAura, {
    name: 'glow', pos: [0, flameY + 0.04 * fh], size: [ax, ay],
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.9 : 0.12,
    p: { glow: (u) => (0.55 + 0.45 * fx.p.wash) * (0.74 + 0.26 * pulse(u)) },
    close: { size: shut },
  });

  // 5. The warm flame: a fire volume with its looping flame shape as the ordinary fallback, plus the point light it
  //    casts over the mound (drawn by hosts that light the scene).
  fx.volume({
    name: 'flame', material: 'fire', fallback: warmFlame,
    pos: [0, flameY], size: [fw, fh],
    thickness: 0.72, density: 1, turbulence: 0.3 + 0.35 * F, flow: 0.5,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.85 : 0.18,
    p: { width: 0.5, sway: 0.95 * F, flicker: F, phase: ph, lean: 0 },
    close: { size: snuff },
  });
  fx.light({
    name: 'flame', color: 'primary', pos: [0, flameY],
    radius: 2.7 * R * reach,
    intensity: (u) => (0.55 + 0.55 * fx.p.wash) * pulse(u),
  });

  // 6. Buoyant cinders lifting off the flame and drifting upward on the warm air.
  const esp = 0.62 + 0.38 * FS * fx.p.moundSize;
  fx.field({
    name: 'embers', sprite: 'spark', rate: fx.p.embers * fx.intensity,
    life: [0.5, 1.0],
    from3d: { shape: 'sphere', r: 0.11 * FS * R, at: [0, baseY + 0.22 * fh, 0] },
    dir: Math.PI / 2, spread: 0.5 * drift, tilt: 0.12,
    speed: [0.72 * esp, 1.55 * esp], gravity: -1.2, drag: 0.7,
    flow: { strength: 0.26 * drift, z: 0.22 * drift, scale: 0.6 * R, scroll: 1.0 },
    size: [0.05, 0.095], aspect: [1.5, 3.0],
    sizeOver: (u) => (u < 0.3 ? 0.35 + 2.17 * u : Math.max(0, 1 - (u - 0.3) / 0.7)),
    alphaOver: (u) => (u < 0.12 ? 0.08 + 7.7 * u : u < 0.75 ? 0.85 - ((u - 0.12) * 0.15) / 0.63 : Math.max(0, 0.85 - (u - 0.75) * 3.4)),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.95 : 0.22,
    close: { size: shut },
  });

  fx.sound('fire', { loop: true, volume: 0.34, pitch: 0.92 });
}

export default defineEffect({
  id: 'light.flame-white-mound',
  title: 'Warm flame on white mound',
  category: 'light',
  use: 'Place on a rounded pale mound when a small warm flame should burn on its crest and cast firelight down across its white surface and the ground around it.',
  find: {
    en: ['warm flame lighting a white mound', 'fire on a pale round mound', 'flame glow across white hill', 'small fire on snowy mound', 'warm firelight on a stone mound', 'flickering flame on a snow heap'],
    zh: ['暖色火焰照亮白色土丘', '白色圆丘上的火焰', '火光照亮雪堆', '土丘顶端的暖色火光', '雪丘上的小火苗'],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.85],
  extent: 2,
  extentMax: 4,
  kind: 'flame',
  objects: ['mound'],
  params: {
    moundSize: { default: 1, min: 0.7, max: 1.4, about: 'Width and height of the rounded white mound.' },
    flameSize: { default: 1, min: 0.55, max: 1.5, about: 'Height of the warm flame on the crest.' },
    flameWidth: { default: 1, min: 0.6, max: 1.5, about: 'Breadth of the flame relative to its height.' },
    flicker: { default: 0.7, min: 0, max: 1, about: 'How strongly the flame, its sway and the firelight pulse; 0 for a steady flame.' },
    wash: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the warm light the flame casts over the mound and ground.' },
    glowReach: { default: 1, min: 0.65, max: 1.35, about: 'Reach of the warm light on the mound and the pool of light on the ground.' },
    embers: { default: 16, min: 4, max: 36, about: 'Cinders lifting off the flame per second.' },
    drift: { default: 1, min: 0.2, max: 1.8, about: 'Sideways spread and swirl of the rising cinders.' },
  },
  variants: {
    smoulder: {
      about: 'A low, steady flame barely flickering on the mound with a dim warm wash and only a few cinders.',
      params: { flameSize: 0.62, flicker: 0.22, wash: 0.68, glowReach: 0.85, embers: 5, drift: 0.5 },
      colors: ['#ff8f2e', '#a83a1a', '#ffcf80'],
    },
    blaze: {
      about: 'A tall roaring flame with strong flicker that floods the whole mound and ground with bright firelight and many cinders.',
      params: { flameSize: 1.35, flameWidth: 1.2, flicker: 1, wash: 1.5, glowReach: 1.25, embers: 30, drift: 1.4 },
    },
    blueWisp: {
      about: 'A cold blue flame of a ghost light or frost shrine burning pale over the white mound.',
      colors: ['#5fc4ff', '#2a55c8', '#16307a'],
      params: { flameSize: 0.95, flicker: 0.55, wash: 1.05, embers: 10, drift: 1.2 },
    },
    candle: {
      about: 'A tiny candle flame on a small mound with a gentle glow and a few slow cinders.',
      params: { moundSize: 0.72, flameSize: 0.62, flameWidth: 0.75, flicker: 0.4, wash: 0.8, glowReach: 0.75, embers: 4, drift: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
