import { defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { filamentBeads } from '../../shapes/filament-beads.ts';

type Params = 'radius' | 'beads' | 'beadSize' | 'thickness' | 'bend' | 'growTime' | 'branches' | 'spores';

const DURATION = 2.0;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, beads, beadSize, thickness, bend, growTime, branches, spores } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Emerge cleanly in place, hold at full span, and recede beads then filament smoothly before u = 1.
  const openScale = keys([0, 0.4], [0.08, 1], [0.955, 1], [0.96, 0]);
  const recedeCurve = keys([0, 0.38], [0.08, 1], [0.78, 1], [0.87, 0.45], [0.945, 0]);
  const size = (u: number): number => radius * openScale(u) * k;
  const rot = (fx.rand.next() - 0.5) * 0.24;
  const patch = { size, rot, dur: DURATION, glow: 0 };

  // Wave of bead growth sweeps from one end of the dark filament to the other.
  const startSec = 0.14;
  const progressCurve = (u: number): number => {
    const t = (u * DURATION - startSec) / growTime;
    if (t <= 0) return 0.02;
    if (t >= 1) return 1.18;
    const smooth = calm ? t : lerp(t, ease.inOut(t), 0.35);
    return 0.02 + 1.16 * smooth;
  };

  // Glossy sheen brightens as the beads mature along the filament.
  const sheenCurve = (u: number): number => {
    const p = progressCurve(u);
    const mature = Math.min(1, Math.max(0, p / 1.1));
    const shimmer = calm ? 0 : 0.08 * Math.sin(u * TAU * 3);
    return 0.62 + 0.42 * mature + shimmer;
  };

  const shared = {
    beads,
    beadSize,
    thickness,
    bend,
    branches,
    progress: progressCurve,
    recede: recedeCurve,
  };

  // 1. Dark curving filament and optional side shoots (object layer; switches off cleanly when game draws its own stem).
  fx.shape(filamentBeads, {
    ...patch,
    name: 'filament',
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    p: { ...shared, coat: 0 },
  });

  // 2. Plump glossy beads budding and swelling sequentially along the dark filament.
  fx.shape(filamentBeads, {
    ...patch,
    name: 'beads',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0.04,
    p: { ...shared, coat: 1 },
  });

  // 3. Crisp specular highlights and luminous subsurface caustic crescents on each growing bead.
  const glintMain: Role = fx.recoloured('glints', true) ? 'primary' : 'accent';
  fx.shape(filamentBeads, {
    ...patch,
    name: 'glints',
    color: glintMain,
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.48 : 0.06,
    p: { ...shared, sheen: sheenCurve, coat: 2 },
  });

  // 4. Tiny luminous droplets/spores gently shed from the swelling beads under real gravity and wind.
  const sporeCount = spores > 0 ? Math.max(1, Math.round(spores * k)) : 0;
  if (sporeCount > 0) {
    fx.sprites({
      name: 'spores',
      at: startSec + 0.16,
      emit: Math.min(growTime * 0.85, 1.12),
      sprite: 'mote',
      count: sporeCount,
      life: [0.26, 0.48],
      from: { shape: 'box', w: radius * 1.12, h: radius * 0.42 },
      dir: Math.PI * 0.5,
      spread: 1.9,
      speed: calm ? [0.14, 0.34] : [0.28, 0.72],
      drag: 2.4,
      gravity: 1.75,
      wobble: calm ? { amp: 0.04, freq: 1.4 } : { amp: 0.14, freq: 2.6 },
      size: soft ? [0.054, 0.088] : [0.044, 0.066],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.76, 0.72], [1, 0]),
      alphaOver: fade(0.08, 0.34),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.42 : 0.06,
    });
  }

  // 5. Soft ambient light that brightens as the necklace of beads matures along the dark filament.
  fx.light({
    name: 'beads',
    dur: DURATION * 0.92,
    color: 'primary',
    radius: radius * 2.0,
    intensity: (u) => {
      const p = Math.min(1, Math.max(0, progressCurve(u * 0.92) / 1.12));
      return (0.14 + 0.44 * p) * recedeCurve(u * 0.92);
    },
  });

  // Delicate organic audio timed to the filament emergence and sequential bead growth.
  fx.sound('rise', { at: 0.04, pitch: 0.74, volume: 0.28 });
  fx.sound('pop', { at: startSec + growTime * 0.28, pitch: 1.12, volume: 0.32 });
  fx.sound('pop', { at: startSec + growTime * 0.62, pitch: 1.28, volume: 0.28 });
  fx.sound('sparkle', { at: startSec + growTime * 0.92, pitch: 1.16, volume: 0.26 });
}

export default defineEffect({
  id: 'nature.filament-beads',
  title: 'Beads growing along dark filament',
  category: 'nature',
  use: 'Play on a surface, vine or dark tendril when luminous organic or dew-like beads bud and swell sequentially along a dark filament.',
  find: {
    en: [
      'beads growing along dark filament',
      'dew beads on dark thread',
      'pearls budding along filament',
      'globules swelling on dark strand',
      'spores beading along hypha',
    ],
    zh: ['暗丝上生长的珠粒', '黑丝上长出露珠', '暗色细丝结珠', '细丝上逐渐膨大的珠子'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.45,
  kind: 'growth',
  objects: ['filament'],
  params: {
    radius: { default: 1.6, min: 1.05, max: 2.05, about: 'Half-size of the dark filament and growing beads, in units.' },
    beads: { default: 7, min: 3, max: 8, about: 'Number of beads growing along the main dark filament; rounded to a whole number.' },
    beadSize: { default: 0.102, min: 0.058, max: 0.135, about: 'Full-grown radius of the beads relative to the filament span.' },
    thickness: { default: 0.042, min: 0.024, max: 0.072, about: 'Half-width of the dark filament strand.' },
    bend: { default: 0.24, min: 0.03, max: 0.42, about: 'How strongly the dark filament arches and curves across the frame.' },
    growTime: { default: 1.15, min: 0.45, max: 1.5, about: 'Seconds for the wave of growing beads to travel the length of the filament.' },
    branches: { default: 0.55, min: 0, max: 1, about: 'Reach of fine dark side filaments and their companion buds; 0 leaves a single clean strand.' },
    spores: { default: 14, min: 0, max: 30, about: 'Tiny luminous droplets shed from the swelling beads; 0 for none.' },
  },
  variants: {
    dew: {
      about: 'Cool translucent cyan dew pearls swelling slowly along a taut gossamer filament.',
      colors: ['#5ce6ff', '#162d42', '#d4fbff'],
      params: { beads: 8, beadSize: 0.11, thickness: 0.026, bend: 0.1, growTime: 1.4, branches: 0.15, spores: 10 },
    },
    amber: {
      about: 'Plump golden resin drops beading rapidly along a thick, gnarled dark root filament.',
      colors: ['#ffb82e', '#3a1a0d', '#ffe885'],
      speed: 1.2,
      params: { beads: 5, beadSize: 0.128, thickness: 0.065, bend: 0.38, growTime: 0.65, branches: 0.95, spores: 24 },
    },
    venom: {
      about: 'Toxic chartreuse-lime nodules swelling rapidly with bright spore droplets along a twisted tendril.',
      colors: ['#9dff2e', '#1a3818', '#f0ff7a'],
      glow: 1.5,
      params: { beads: 7, beadSize: 0.105, thickness: 0.052, bend: 0.34, growTime: 0.55, branches: 0.8, spores: 28 },
    },
    bare: {
      about: 'Luminous beads growing without the dark filament, ready to overlay onto a game stem or wire.',
      colors: ['#ff7ae0', '#4a1b5c', '#ffd6f7'],
      parts: { filament: { off: true } },
      params: { beads: 6, beadSize: 0.12, bend: 0.28, spores: 18 },
    },
    chutney: {
      about: 'Thick glossy chutney dots appearing in sequence along a leaf, with small warm sauce droplets dripping below.',
      colors: ['#b8361a', '#3a1206', '#f28a2c'],
      glow: 0.55,
      speed: 0.9,
      parts: { filament: { off: true }, glints: { glow: 0.35, opacity: 0.9 }, spores: { glow: 0 } },
      params: { beads: 5, beadSize: 0.135, bend: 0.1, growTime: 1.45, branches: 0, spores: 7 },
    },
    bubbleBurst: {
      about: 'Pearlescent soap bubbles popping in quick succession with bright spray along a thick branching root.',
      colors: ['#cbb8ff', '#231a3f', '#fff3a8'],
      glow: 1.5,
      speed: 1.3,
      parts: { spores: { speed: 1.25, size: 1.3 }, glints: { glow: 1.25 } },
      params: { beads: 8, beadSize: 0.09, thickness: 0.072, bend: 0.38, growTime: 0.45, branches: 0.95, spores: 30 },
    },
    morningGlints: {
      about: 'Warm sunrise glints running and fading along a thin dew-strung wire, with small golden pearls catching the dawn light.',
      colors: ['#ffd27a', '#6e4d2e', '#fff6d8'],
      glow: 1.5,
      speed: 0.9,
      parts: { glints: { glow: 1.9, size: 1.28, brightness: 1.1 }, spores: { glow: 0.8, size: 0.9 } },
      params: { beads: 8, beadSize: 0.076, thickness: 0.024, bend: 0.07, growTime: 1.32, branches: 0.08, spores: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
