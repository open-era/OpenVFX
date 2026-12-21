import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloakDrape, paleSteed } from '../../shapes/shimmering-cloak-horse.ts';

type Params = 'folds' | 'drape' | 'sway' | 'sheen' | 'glints' | 'speed' | 'trim' | 'fringe';

/** Half-size of the horse and cloak shapes in effect units at intensity 1. */
const SIZE = 1.55;
/** Whole number of thirds of a second, so stepped themes wrap without stutter. */
const PERIOD = 3;

function make(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { folds, drape, sway, sheen, glints, speed, trim, fringe } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const size = SIZE * k;
    const phase0 = fx.rand.next() * TAU;
    const seed = fx.rand.next() * TAU;
    const whole = Math.max(1, Math.round(speed));
    const quiet = calm || Boolean(fx.reduced);
    // In reduced motion the shimmer and cloth settle into a slow, gentle sway.
    const wave = quiet ? (u: number) => phase0 + 0.55 * Math.sin(TAU * u) : (u: number) => phase0 + TAU * u * whole;
    const swayNow = (quiet ? 0.35 : 1) * sway;
    const pleats = Math.round(folds);
    const tassels = Math.round(fringe);
    const thread = Math.max(trim, 0.008);

    // Standing layers shrink cleanly to nothing over the release, so flat themes never leave a ghost.
    const close = { size: keys([0, 1], [0.16, 0.94], [0.58, 0.22], [0.8, 0], [1, 0]) };
    const cloth = {
      phase: wave, sway: swayNow, folds: pleats, sheen, trim: thread, drape, fringe: tassels, seed,
    };

    // 1. The white horse, standing in profile facing right.
    fx.shape(paleSteed, {
      name: 'horse', size, close, color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
      p: { sway: swayNow, phase: wave },
    });
    // 2. The shimmering cloak draped over the back and flanks.
    fx.shape(cloakDrape, {
      name: 'cloak', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { ...cloth, border: 0 },
    });
    // 3. The embroidered border and fringe, glinting with a travelling shine.
    fx.shape(cloakDrape, {
      name: 'trim', size, close, color: 'accent', color2: 'core', color3: 'primary', glow: 0.28,
      p: { ...cloth, border: 1 },
    });
    // 4. Sparkles twinkling on the cloth and lifting gently off it.
    fx.sprites({
      name: 'glints', sprite: 'flare', rate: glints * fx.intensity, life: [0.5, 1.0],
      from: { shape: 'box', w: 1.45, h: 0.68, at: [-0.12, 0.09] },
      speed: [0.02, 0.1], dir: Math.PI / 2, spread: 0.9,
      gravity: -0.45, drag: 0.4, wobble: { amp: 0.03, freq: 4.5 },
      size: [0.05, 0.105], aspect: [0.85, 1.1],
      sizeOver: (u: number) => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.1)),
      alphaOver: (u: number) => Math.sin(Math.PI * Math.min(1, u)) ** 1.2,
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.sound('shimmer', { loop: true, volume: 0.09, pitch: 1.05 });
  };
}

export default defineEffect({
  id: 'ambient.shimmering-cloak-horse',
  title: 'Shimmering cloak over a white horse',
  category: 'ambient',
  use: 'Place on a white horse to drape a shimmering cloth over its back and flanks while the enchantment lasts, and stop it when the spell ends.',
  find: {
    en: ['shimmering cloak around white horse', 'shimmering cloth draped over a horse', 'magical cloak on a white horse', 'iridescent horse blanket', 'enchanted horse cloak'],
    zh: ['白马身上的闪光披风', '闪烁披风覆盖白马', '披在马背两侧的闪光布', '白马披风'],
  },
  events: ['buff.defense'],
  elemental: true,
  timing: 'loop',
  duration: PERIOD,
  release: 0.8,
  extent: SIZE,
  kind: 'strips',
  objects: ['horse'],
  params: {
    folds: { default: 7, min: 4, max: 11, about: 'Number of pleats across the cloak.' },
    drape: { default: 0.14, min: 0.06, max: 0.26, about: 'How far the hem hangs down the horse\'s flanks.' },
    sway: { default: 0.08, min: 0.015, max: 0.16, about: 'Sideways billow of the cloth, fringe, mane and tail.' },
    sheen: { default: 1, min: 0.35, max: 1.7, about: 'Strength of the travelling shimmer on the folds.' },
    glints: { default: 14, min: 4, max: 26, about: 'Sparkles per second twinkling on the cloth.' },
    speed: { default: 1, min: 1, max: 3, about: 'Whole shimmer ripples travelling along the cloth each cycle.' },
    trim: { default: 0.02, min: 0.009, max: 0.04, about: 'Width of the stitched border around the cloak.' },
    fringe: { default: 14, min: 8, max: 22, about: 'Number of fringe tassels hanging from the hem.' },
  },
  variants: {
    gossamer: {
      about: 'A short, pale icy-blue cloak with few broad folds and a fine silver edge.',
      colors: ['#8fe6ff', '#3b5db8', '#e9f6ff'],
      params: { folds: 4, drape: 0.08, trim: 0.011, sheen: 0.55, glints: 8, fringe: 10 },
    },
    gilded: {
      about: 'A long royal cloak of dense gold pleats with a wide embroidered hem and many sparkles.',
      colors: ['#ffc63a', '#8a2b2f', '#fff0b8'],
      params: { folds: 10, drape: 0.24, sheen: 1.55, glints: 24, trim: 0.036, fringe: 20, sway: 0.13, speed: 2 },
    },
    moonveil: {
      about: 'A slow deep-violet veil with a wide gentle sway and a broad luminous edge.',
      colors: ['#9f8bff', '#2a1f6e', '#d9ccff'],
      speed: 0.6,
      params: { folds: 6, drape: 0.21, sway: 0.15, sheen: 1.3, glints: 12, trim: 0.028, fringe: 12 },
    },
  },
  build: make(false),
  reduced: make(true),
});
