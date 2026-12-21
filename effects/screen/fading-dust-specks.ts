import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'count' | 'size' | 'drift' | 'linger' | 'turbulence' | 'glint' | 'haze' | 'glow';

// Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), and twice the longest speck life.
const PERIOD = 3;
const RELEASE = 0.85;
const ATTACK = 0.22;

/** Shared builder for the full play and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = fx.p.count;
  const size = fx.p.size;
  const drift = fx.p.drift;
  const linger = fx.p.linger;
  const turbulence = fx.p.turbulence;
  const glint = fx.p.glint;
  const haze = fx.p.haze;
  const g = clamp01(fx.p.glow);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // A soft theme draws 'glow' as a diffuse halo whose bright core is only half its quad, so compensate the size.
  const softGrow = fx.look.sprites.mote === 'glow' ? 1.85 : 1.12;
  const flareGrow = fx.look.sprites.flare === 'glow' ? 1.7 : 1;
  const sizeMul = size * (calm ? 1.12 : 1) * (0.82 + 0.18 * k);
  const driftMul = drift * (calm ? 0.2 : 1);
  const turb = turbulence * (calm ? 0.25 : 1);

  const fadeIn = 0.24;
  const holdUntil = Math.min(0.88, 0.38 + linger * 0.55);
  const fadeOver = keys([0, 0], [fadeIn, 1], [holdUntil, 1], [1, 0]);
  const sizeOver = keys([0, 0.7], [0.34, 1], [0.8, 1.04], [1, 0.86]);
  // On stop() the stream stops and every speck still in the air fades and shrinks away inside the release.
  const ending = { size: keys([0, 1], [0.9, 0.55], [1, 0]), alpha: keys([0, 1], [1, 0]) };

  // Slow air currents curl the drifting specks, while the flow's z term floats them toward and away from the
  // glass: the planar `from` box is the screen projection and the same stream sits in a 3D slab in front of it.
  const curl = { scale: 0.85, scroll: calm ? 0.28 : 0.52 };

  // ---- 1. The main drifting dust specks: they emerge deep, catch the screen light pale at mid-life and fade out.
  fx.field({
    name: 'specks',
    sprite: 'mote',
    rate: count * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'box', at: [0, 0.05], w: 6.4, h: 6.3 },
    dir: 0,
    spread: TAU,
    speed: [0.03 * driftMul, 0.32 * driftMul],
    gravity: 0.3 * driftMul,
    drag: 0.85,
    flow: { ...curl, strength: driftMul * (0.04 + 0.14 * turb), z: driftMul * (0.25 + 0.55 * turb) },
    size: [0.055 * sizeMul * softGrow, 0.128 * sizeMul * softGrow],
    sizeOver,
    alpha: flat ? 0.78 + 0.22 * g : 0.46 + 0.54 * g,
    alphaOver: fadeOver,
    color: ['secondary', 'primary', 'core', 'accent'],
    glow: g,
    close: ending,
  });

  // ---- 2. Tiny bright glints catching the screen light, flaring briefly and fading quickly.
  if (glint > 0) {
    fx.field({
      name: 'glints',
      sprite: 'flare',
      rate: glint * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'box', at: [0, 0.05], w: 6.4, h: 6.3 },
      dir: 0,
      spread: TAU,
      speed: [0.02 * driftMul, 0.18 * driftMul],
      drag: 1.0,
      flow: { ...curl, strength: driftMul * (0.03 + 0.1 * turb), z: driftMul * (0.2 + 0.4 * turb) },
      rot: [0, TAU],
      size: [0.05 * sizeMul * flareGrow, 0.095 * sizeMul * flareGrow],
      sizeOver: keys([0, 1], [0.28, 1.15], [1, 0.2]),
      alpha: flat ? 0.9 : 0.55 + 0.45 * g,
      alphaOver: keys([0, 0], [0.16, 1], [0.5, 1], [1, 0]),
      color: ['core', 'accent'],
      glow: Math.min(1, g * 1.05 + 0.1),
      close: ending,
    });
  }

  // ---- 3. Big out-of-focus specks close to the glass: soft smudges that swell, wander and fade slower.
  if (haze > 0) {
    const hazeMul = size * (calm ? 1.08 : 1) * (flat ? 0.62 : 1) * (0.85 + 0.15 * k);
    fx.field({
      name: 'haze',
      sprite: 'mote',
      rate: haze * fx.intensity,
      life: [0.9, 1.5],
      from: { shape: 'box', at: [0, 0.05], w: 5.6, h: 5.4 },
      dir: 0,
      spread: TAU,
      speed: [0.02 * driftMul, 0.13 * driftMul],
      gravity: 0.12 * driftMul,
      drag: 0.7,
      flow: { ...curl, strength: driftMul * (0.02 + 0.08 * turb), z: driftMul * (0.2 + 0.45 * turb) },
      size: [0.16 * hazeMul * softGrow, 0.36 * hazeMul * softGrow],
      sizeOver: keys([0, 0.82], [0.35, 1], [0.78, 0.96], [1, 0.8]),
      alpha: flat ? 0.74 + 0.2 * g : 0.32 + 0.34 * g,
      alphaOver: fadeOver,
      color: ['secondary', 'accent'],
      glow: g * 0.55,
      close: ending,
    });
  }

  fx.sound('wind', { loop: true, volume: Math.min(1, 0.1 + 0.14 * g), pitch: 1.45 });
}

export default defineEffect({
  id: 'screen.fading-dust-specks',
  title: 'Fading screen dust specks',
  category: 'screen',
  use: 'Overlay dust specks drifting across the whole screen that fade in one by one and vanish, so a screen feels dusty and old.',
  find: {
    en: ['fading screen dust specks', 'dust specks fading in', 'dusty screen overlay', 'fading dust motes', 'monitor dust specks', 'screen grit fade'],
    zh: ['屏幕灰尘渐隐', '屏幕上飘散的灰尘', '渐隐的尘粒', '屏幕灰尘粒子', '老旧屏幕浮尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 4,
  extentMax: 5.6,
  elemental: true,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 84, min: 16, max: 120, about: 'Dust specks that emerge across the screen each second.' },
    size: { default: 1, min: 0.55, max: 1.75, about: 'Size of the drifting dust specks.' },
    drift: { default: 1, min: 0, max: 2.2, about: 'How far the specks drift across the screen; 0 holds each one where it appears.' },
    linger: { default: 0.55, min: 0.1, max: 0.8, about: 'Share of a speck life it stays bright before it fades away.' },
    turbulence: { default: 0.55, min: 0, max: 1.6, about: 'How much slow air currents curl the drifting specks; 0 drifts straight.' },
    glint: { default: 16, min: 0, max: 34, about: 'Tiny bright glints among the dust that catch the light and fade quickly; 0 for none.' },
    haze: { default: 3.2, min: 0, max: 7, about: 'Large soft out-of-focus specks close to the viewer; 0 for none.' },
    glow: { default: 0.75, min: 0.15, max: 1, about: 'How brightly the specks and glints glow.' },
  },
  variants: {
    projectorDust: {
      about: 'Warm amber projector dust: thick large out-of-focus specks drifting slowly through the beam.',
      colors: ['#ffd9a0', '#c98b4a', '#fff1cc'],
      params: { count: 44, size: 1.45, drift: 0.7, haze: 5.2, glint: 8, glow: 0.85 },
      speed: 0.8,
    },
    staticFlicker: {
      about: 'Cold monitor static: many tiny specks flickering fast and fading almost at once, with no big smudges.',
      colors: ['#bfe9ff', '#3f6f9e', '#7ae0ff'],
      params: { count: 112, size: 0.72, linger: 0.12, glint: 30, haze: 0, glow: 0.85 },
      speed: 1.3,
    },
    dustStorm: {
      about: 'A thick sandy swarm swept sideways across the screen by strong curling air.',
      colors: ['#ffe0a0', '#a8733a', '#ffd070'],
      params: { count: 104, size: 1.2, drift: 2.1, turbulence: 1.5, glint: 10, haze: 3.4 },
    },
    noir: {
      about: 'Old black-and-white film dust: few large pale specks and sharp white glints lingering over the picture.',
      colors: ['#e8e8e8', '#8a8a8a', '#ffffff'],
      params: { count: 30, size: 1.3, drift: 0.6, linger: 0.75, glint: 24, haze: 3.8, glow: 0.9 },
      speed: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
