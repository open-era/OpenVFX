import { bump, clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ghostHand } from '../../shapes/ghost-hand-overhead.ts';

type Params =
  | 'size'
  | 'height'
  | 'flicker'
  | 'flickerRate'
  | 'thickness'
  | 'spread'
  | 'wave'
  | 'wisps'
  | 'rise'
  | 'mist';

// 2 s period: 30 drawings in toon (15 fps) and 24 in pixel (12 fps), so the loop closes on a whole frame in both.
const PERIOD = 2;
const RELEASE = 0.5;

/**
 * Shared builder for normal and reduced-motion plays. `calm` softens the flicker, slows its rate and stills the
 * fingers while leaving the hand, mist, wisps, glints and sound in place.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, height, flicker, flickerRate, thickness, spread, wave, wisps, rise, mist } = fx.p;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const sr = Math.sqrt(size);
  const S = size;
  const Q = S * 1.513;
  const mark = flat ? 0.62 : 1;
  const fl = clamp01(flicker) * (calm ? 0.3 : 1);
  const rate = Math.max(2, flickerRate * (calm ? 0.4 : 1));
  const cells = Math.max(3, Math.round(rate * PERIOD));

  // Deterministic flicker cells that wrap with the loop: the last cell repeats the first, so u = 0 and u = 1 match.
  const rnd = (i: number, salt: number): number => {
    const x = Math.sin((i + 1) * (12.9898 + salt * 5.123) + phase * 71.37 + salt * 9.17) * 43758.5453;
    return x - Math.floor(x);
  };
  const blink = (salt: number) => (u: number): number => {
    const ci = Math.min(cells - 1, Math.max(0, Math.floor(clamp01(u) * cells)));
    const idx = ci % (cells - 1);
    return 1 - fl * (0.14 + 0.46 * rnd(idx, salt));
  };
  const flickAlpha = blink(1);

  // The hand hovers, breathes and leans a little; every motion makes a whole cycle per loop so the seam is clean.
  const bob = calm ? 0.012 * S : 0.045 * S;
  const sway = calm ? 0.015 : 0.055;
  const hx = (u: number): number => 0.03 * S * Math.sin(u * TAU + phase * TAU);
  const hy = (u: number): number => height + bob * Math.sin(u * TAU + phase * TAU + 0.9);
  const rot = (u: number): number => sway * Math.sin(u * TAU + phase * TAU + 2.1);

  const handClose = {
    size: keys([0, 1], [0.35, 1], [0.85, 0]),
    p: { width: keys([0, 1], [0.8, 1], [1, 0]) },
  };
  const closeParticles = { size: keys([0, 1], [0.35, 0]) };

  // ---- Slow spectral vapour trailing off the hand, behind it.
  const mistSize = (0.5 + 0.5 * mist) * sr;
  fx.sprites({
    name: 'mist',
    sprite: flat ? 'mote' : 'puff',
    rate: mist * 9 * k,
    life: [0.5, 1],
    from: { shape: 'ring', r: 0.42 * S, at: [0, height] },
    speed: [0.1 * S, 0.32 * S],
    gravity: -rise * 0.6,
    drag: 1.15,
    size: [0.14 * mistSize * mark, 0.26 * mistSize * mark],
    sizeOver: keys([0, 1], [0.3, 1], [1, 0.55]),
    alphaOver: fade(0.18, 0.45),
    wobble: { amp: 0.06 * S, freq: 1.5 },
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.22 : 0.08,
    close: closeParticles,
  });

  // ---- The spectral hand outline, hovering overhead and flickering in broken bands.
  fx.shape(ghostHand, {
    name: 'hand',
    size: Q,
    pos: (u) => [hx(u), hy(u)],
    rot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.6 : 0.2,
    alpha: flickAlpha,
    p: {
      width: 0.1 * thickness,
      glow: 0.55,
      flicker: fl,
      steps: cells,
      phase,
      spread,
      wave: calm ? wave * 0.25 : wave,
      solid: flat ? 1 : 0,
    },
    close: handClose,
  });

  // A faint light overhead, breathing with the same flicker.
  fx.light({
    name: 'hand',
    color: 'primary',
    pos: [0, height],
    radius: 2.4 * S,
    intensity: (u) => (0.25 + 0.45 * flickAlpha(u)) * (calm ? 0.7 : 1),
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- Bright motes drifting upward off the contour.
  fx.sprites({
    name: 'wisps',
    sprite: 'mote',
    rate: wisps * k,
    life: [0.5, 1],
    from: { shape: 'ring', r: 0.38 * S, at: [0, height] },
    speed: [0.08 * S, 0.3 * S],
    gravity: -rise,
    drag: 0.9,
    size: [0.05 * sr * mark, 0.095 * sr * mark],
    sizeOver: keys([0, 0.6], [0.25, 1], [1, 0.3]),
    alphaOver: fade(0.14, 0.45),
    wobble: { amp: 0.05 * S, freq: 2.2 },
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.9 : 0.35,
    close: closeParticles,
  });

  // ---- Small flickering glints around the hand.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: (3 + 4 * flicker) * k,
    life: [0.5, 1],
    from: { shape: 'ring', r: 0.42 * S, at: [0, height] },
    speed: [0.01, 0.1 * S],
    drag: 1.5,
    size: [0.05 * sr * mark, 0.1 * sr * mark],
    sizeOver: bump(0.35),
    alphaOver: bump(0.35),
    rot: [0, TAU],
    spin: calm ? 0 : [-1.4, 1.4],
    wobble: { amp: 0.03 * S, freq: 2 },
    color: ['accent', 'core'],
    glow: 0.95,
    close: closeParticles,
  });

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.82 });
}

export default defineEffect({
  id: 'arcane.ghost-hand-overhead',
  title: 'Ghost hand overhead',
  category: 'arcane',
  use: 'Hover a single spectral hand outline above a marked character or tile to haunt it with an unsteady flickering omen.',
  find: {
    en: ['ghostly hand contour flickers overhead', 'spectral hand outline', 'haunting hand above', 'phantom hand flicker', 'ghost hand omen'],
    zh: ['头顶幽灵手掌', '幽灵手轮廓闪烁', '鬼手悬顶', '灵体手掌虚影', '头顶鬼手'],
  },
  events: ['debuff.curse', 'debuff.charm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.36,
  extentMax: 2.4,
  center: [0, 1.05],
  kind: 'rim',
  objects: [],
  elemental: true,
  params: {
    size: { default: 0.95, min: 0.7, max: 1.25, about: 'Half-size of the hovering hand in units.' },
    height: { default: 1.05, min: 0.65, max: 1.6, about: 'Height of the hand centre above the origin.' },
    flicker: { default: 0.7, min: 0, max: 1, about: 'How strongly the contour breaks and dims as it flickers; 0 for a steady glow.' },
    flickerRate: { default: 8, min: 4, max: 14, about: 'Flicker steps per second.' },
    thickness: { default: 1, min: 0.55, max: 1.6, about: 'Thickness of the contour line.' },
    spread: { default: 0.055, min: 0, max: 0.16, about: 'How far the fingers fan apart; 0 for a closed hand.' },
    wave: { default: 0.02, min: 0, max: 0.06, about: 'Sideways waggle of the fingertips; 0 holds them still.' },
    wisps: { default: 12, min: 4, max: 24, about: 'Rising motes emitted each second.' },
    rise: { default: 0.75, min: 0.3, max: 1.4, about: 'Buoyancy of the drifting motes and mist, in units per second squared.' },
    mist: { default: 0.55, min: 0.15, max: 1, about: 'Amount and size of the trailing vapour puffs.' },
  },
  variants: {
    splay: {
      about: 'A wide-fingered claw that flickers hard and fast overhead.',
      params: { size: 1.18, spread: 0.155, flicker: 0.95, flickerRate: 12, thickness: 1.25, wisps: 22, mist: 0.35, rise: 1.15 },
    },
    mourn: {
      about: 'A small quiet hand wrapped in thick slow mist.',
      speed: 0.85,
      params: { size: 0.75, spread: 0.02, flicker: 0.25, flickerRate: 4.5, thickness: 0.75, wave: 0.008, wisps: 5, mist: 0.95, rise: 0.45 },
    },
    crimson: {
      about: 'A blood-red warning hand for a cursed target, with no rising wisps.',
      colors: ['#ff2f4f', '#8c0f2a', '#ffd0d8'],
      parts: { wisps: { off: true } },
      params: { flicker: 0.85, flickerRate: 10.5, thickness: 1.1, spread: 0.1, mist: 0.4, height: 1.15 },
    },
    gilded: {
      about: 'A gold spectral hand with stiff, steady lines and no trailing mist.',
      colors: ['#ffd34d', '#c47a12', '#fff5c2'],
      parts: { mist: { off: true } },
      params: { spread: 0.09, wave: 0, flicker: 0.35, flickerRate: 6, thickness: 1.35, wisps: 8, height: 1.25 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
