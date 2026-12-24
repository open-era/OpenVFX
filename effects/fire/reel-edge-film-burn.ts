import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { emulsionBlisters, nitrateBurn } from '../../shapes/fire-reel-edge-film-burn.ts';

type Params =
  | 'charSpeed'
  | 'cornerStart'
  | 'charBorder'
  | 'frameSize'
  | 'burnDepth'
  | 'blisters'
  | 'embers'
  | 'ash';

// Two seconds: exact whole frames at 15 fps (toon) and 12 fps (pixel), so the sustained burn loops seamlessly.
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.6;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Clean solid shrink-out over the release (0 at stop, 1 at end), gone cleanly by 0.78 with no tiny dot residue. */
function snuffOut(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e >= 0.78) return 0;
  const s = 1.04 * (1 - ease.in((e - 0.12) / 0.66));
  return s < 0.14 ? 0 : s;
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.frameSize;
  const corner = fx.p.cornerStart;
  const speed = fx.p.charSpeed;
  // Whole loop cycles per 2 s period so the sustained burn wraps seamlessly with no jump.
  const cycles = calm ? 1 : Math.max(1, Math.round(speed * 1.6));
  const depth = Math.min(0.84, fx.p.burnDepth * (0.78 + 0.18 * speed));
  const border = 0.1 * fx.p.charBorder;
  const blisterCount = Math.min(8, Math.max(2, Math.round(fx.p.blisters)));

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Active corner world coordinates for spawning embers, ash and light.
  const ang = corner * (Math.PI / 2) + Math.PI / 4;
  const cx = Math.sign(Math.cos(ang) || 1) * S * 0.62;
  const cy = Math.sign(Math.sin(ang) || 1) * S * 0.58;
  const shrinkClose = { size: keys([0, 1], [0.35, 0]) };

  const scorchColor3: Role = own('scorch') ? 'primary' : 'core';
  const blisterColor3: Role = own('blisters') ? 'primary' : 'core';

  // ---- 1. Opening ignition (0..OPEN): the burning film gate and corner char grow open cleanly.
  fx.shape(nitrateBurn, {
    name: 'scorch', loop: false, dur: OPEN, size: (u) => S * k * (0.25 + 0.75 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: scorchColor3, glow: soft ? 0.74 : 0,
    p: { open: 1, corner, depth: ramp(depth * 0.45, depth, ease.outCubic), border, pulse: ramp(1, 0), cycles },
  });
  fx.shape(emulsionBlisters, {
    name: 'blisters', loop: false, dur: OPEN, size: (u) => S * k * (0.28 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', color3: blisterColor3, glow: soft ? 0.88 : 0,
    p: { open: 1, corner, depth: ramp(depth * 0.45, depth, ease.outCubic), count: blisterCount, cycles },
  });

  // ---- 2. Standing sustained burn (at: OPEN, seamless 2 s loop, clean solid shrink-out on stop).
  fx.shape(nitrateBurn, {
    name: 'scorch', at: OPEN, size: S * k,
    color: 'primary', color2: 'secondary', color3: scorchColor3, glow: soft ? 0.74 : 0,
    p: { open: 1, corner, depth, border, pulse: 0, cycles },
    close: { size: snuffOut },
  });
  fx.shape(emulsionBlisters, {
    name: 'blisters', at: OPEN, size: S * k,
    color: 'accent', color2: 'primary', color3: blisterColor3, glow: soft ? 0.88 : 0,
    p: { open: 1, corner, depth, count: blisterCount, cycles },
    close: { size: snuffOut },
  });

  // ---- 3. Buoyant rising embers streaming off the advancing char border (longest life 1 s divides PERIOD = 2 s).
  const emberRate = fx.p.embers * fx.intensity;
  if (fx.p.embers >= 0.5) {
    const emberColor: Role[] = own('embers')
      ? ['primary', 'accent']
      : soft ? ['core', 'primary', 'accent'] : ['accent', 'primary'];
    const emberSizeOver = pixel
      ? keys([0, 0.45], [0.18, 1], [0.72, 0.65], [0.76, 0])
      : flat
        ? keys([0, 0.4], [0.16, 1], [0.76, 0.55], [0.8, 0])
        : keys([0, 0.35], [0.16, 1], [0.72, 0.72], [1, 0]);
    const emberAlpha = flat ? fade(0, 0) : fade(0.08, 0.32);

    fx.sprites({
      name: 'embers', sprite: 'spark', rate: emberRate, life: [0.45, 1.0],
      from: { shape: 'box', w: S * 0.9, h: S * 0.75, at: [cx * 0.55, cy * 0.55] },
      dir: UP, spread: 1.15, speed: calm ? [0.45, 0.95] : [0.75, 1.55],
      gravity: -2.2, drag: 1.4, wobble: { amp: calm ? 0.05 : 0.16, freq: 1.6 },
      size: pixel ? [0.07, 0.115] : [0.065, 0.11], aspect: pixel ? 1 : [1.8, 3.0],
      sizeOver: emberSizeOver, alphaOver: emberAlpha,
      color: emberColor, glow: 0.95, close: shrinkClose,
    });

    // Snuff-out ember puff when the sustained burn stops.
    fx.sprites({
      name: 'embers', when: 'stop', sprite: 'mote', count: Math.max(4, Math.round(emberRate * 0.45)), emit: 0.08,
      life: [0.22, 0.38], from: { shape: 'box', w: S * 0.85, h: S * 0.7, at: [cx * 0.5, cy * 0.5] },
      dir: UP, spread: 1.6, speed: calm ? [0.7, 1.3] : [1.2, 2.4], gravity: -2.0, drag: 2.2,
      size: [0.07, 0.11], sizeOver: emberSizeOver, alphaOver: emberAlpha,
      color: emberColor, glow: 0.95,
    });
  }

  // ---- 4. Falling charred ash flakes drifting down from the burning corner under real gravity.
  const ashRate = fx.p.ash * fx.intensity;
  if (fx.p.ash >= 0.5) {
    const ashColor: Role[] = own('ash') ? ['primary', 'secondary'] : ['secondary', 'accent'];
    const ashSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.6], [0.78, 0])
      : keys([0, 0.4], [0.18, 1], [0.76, 0.75], [1, 0]);
    const ashAlpha = flat ? fade(0, 0) : fade(0.1, 0.32);

    fx.sprites({
      name: 'ash', sprite: 'shard', rate: ashRate, life: [0.5, 1.0],
      from: { shape: 'box', w: S * 0.95, h: S * 0.7, at: [cx * 0.45, cy * 0.55] },
      dir: DOWN, spread: 1.3, speed: calm ? [0.3, 0.7] : [0.5, 1.1],
      gravity: 2.4, drag: 1.8, wobble: { amp: calm ? 0.06 : 0.22, freq: 1.8 },
      size: pixel ? [0.08, 0.125] : [0.075, 0.125], aspect: pixel ? 1 : [1.4, 2.2],
      rot: pixel ? 0 : [0, 3.14], spin: calm || pixel ? 0 : [-3, 3],
      sizeOver: ashSizeOver, alphaOver: ashAlpha,
      color: ashColor, glow: soft ? 0.62 : 0, close: shrinkClose,
    });
  }

  // ---- 5. Flickering amber projector light and looping crackle audio.
  fx.light({
    name: 'light', at: 0, dur: OPEN, pos: [cx * 0.5, cy * 0.5], color: 'primary',
    intensity: ramp(0, 1.15, ease.out), radius: S * 2.8 * k,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [cx * 0.5, cy * 0.5], color: 'primary',
    intensity: (u) => 1.05 + (calm ? 0.08 : 0.28) * Math.sin(u * Math.PI * 2 * cycles),
    radius: S * 2.8 * k,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  fx.feel({ at: 0.02, shake: 0.08 });
  fx.sound('charge', { loop: true, pitch: 0.72, volume: 0.55 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.85, volume: 0.5 });
}

export default defineEffect({
  id: 'fire.reel-edge-film-burn',
  title: 'Reel Edge Film Burn',
  category: 'fire',
  kind: 'creep',
  objects: [],
  source: 'reel-edge-film-burn/nitrate-corner-creep',
  use: 'A burning celluloid film frame whose nitrate corner scorch creeps unevenly inward with bubbling emulsion blisters, rising embers and falling ash until stopped.',
  find: {
    en: [
      'film burn', 'reel burn', 'nitrate burn', 'celluloid melt', 'corner scorch',
      'projector burn', 'burning frame', 'emulsion blisters', 'vintage fire', 'char border',
    ],
    zh: ['胶片燃烧', '焦边灼烧', '硝酸片烧毁', '放映机烧片', '胶卷边缘起泡', '角落焦痕'],
  },
  events: ['fire.burn', 'debuff.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  // At max frameSize (2.3), embers (36), ash (28), burnDepth (0.78), charBorder (2.0).
  extentMax: 4.1,
  elemental: true,
  params: {
    charSpeed: {
      default: 1, min: 0.4, max: 2.0,
      about: 'How rapidly and deeply the nitrate scorch creeps inward and flickers along the frame edges.',
    },
    cornerStart: {
      default: 0, min: 0, max: 3,
      about: 'Which corner of the film frame the scorch eats in from (0 top-right, 1 top-left, 2 bottom-left, 3 bottom-right).',
    },
    charBorder: {
      default: 1, min: 0.4, max: 2.0,
      about: 'Width of the glowing incandescent char border along the advancing burn front.',
    },
    frameSize: {
      default: 1.5, min: 0.85, max: 2.3,
      about: 'Half-size of the burning celluloid film frame in units.',
    },
    burnDepth: {
      default: 0.48, min: 0.22, max: 0.78,
      about: 'How far inward from the corner and edges the dark nitrate scorch eats into the frame.',
    },
    blisters: {
      default: 6, min: 2, max: 8,
      about: 'Number of bubbling emulsion blisters swelling along the advancing char front; rounded to a whole number.',
    },
    embers: {
      default: 14, min: 0, max: 36,
      about: 'Glowing embers rising off the burning film edge per second; 0 for none.',
    },
    ash: {
      default: 10, min: 0, max: 28,
      about: 'Charred ash flakes drifting down from the scorched corner per second; 0 for none.',
    },
  },
  variants: {
    nitrateFire: {
      about: 'A blazing nitrate projector melt in scorched amber, deep crimson char and bright orange blisters.',
      colors: ['#ff8a1f', '#7a2514', '#ffd84a'],
      params: { charSpeed: 1.5, charBorder: 1.5, burnDepth: 0.65, blisters: 8, embers: 28 },
    },
    sepiaDecay: {
      about: 'A slow vintage sepia edge rot creeping from the top-left corner with drifting ash and no rising embers.',
      colors: ['#d99b4a', '#5e3c22', '#ffcf70'],
      speed: 0.75,
      params: { cornerStart: 1, charSpeed: 0.55, burnDepth: 0.58, ash: 20 },
      parts: { embers: { off: true } },
    },
    projectorJam: {
      about: 'An intense film-gate stall: deep jagged scorch from the bottom-right with a thick incandescent border and fierce sparks.',
      colors: ['#ff5522', '#521a2d', '#fff066'],
      params: { cornerStart: 3, charSpeed: 1.9, charBorder: 1.9, burnDepth: 0.75, blisters: 8, embers: 32, ash: 22 },
      shake: 1.5,
    },
    coolReel: {
      about: 'A ghostly cyan-violet phosphor film melt creeping from the bottom-left with crisp glowing blisters and sparse ash.',
      colors: ['#4ce6ff', '#3a247a', '#c4ff70'],
      params: { cornerStart: 2, charBorder: 1.2, blisters: 7, ash: 6 },
    },
    cleanFrame: {
      about: 'A clean scorched film frame with no floating particles: just the creeping corner char and bubbling emulsion rim.',
      params: { burnDepth: 0.45, charBorder: 1.35, blisters: 6 },
      parts: { embers: { off: true }, ash: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
