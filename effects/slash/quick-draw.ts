import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'length' | 'delay' | 'cutWidth' | 'split' | 'sparks' | 'fling' | 'ring' | 'motes';

/** Seconds the cut line is on screen: drawn across in the first quarter, gone by the end. */
const CUT = 0.12;
/** The split comes this long after the start plus the `delay` parameter: the cut has just gone, then the pause. */
const LEAD = 0.1;
/** Seconds the opening split takes, and the last spark or mote after it. */
const SPLIT = 0.32;
const AFTER = 0.45;
/** The longest pause the `delay` parameter allows. The play lasts long enough for it. */
const DELAY_MAX = 0.5;

/** A lens along the line: pointed at both ends, widest in the middle. */
const lens = (power: number) => (s: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** power;

/** Both versions share one builder; `calm` is the reduced-motion one: the line is simply there, the burst gentler. */
function make(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.length;
  const half = L / 2;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const W = fx.p.split * k;
  const cw = fx.p.cutWidth * k;
  const fling = fx.p.fling * (calm ? 0.6 : 1);
  const T = LEAD + fx.p.delay;
  // Soft-light themes get blooms; flat ones keep to solid bands that thin away (a fading glow is a grey patch there).
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const zBow = (calm ? 0.16 : 0.52) * Math.min(1.5, L / 6) * k;
  const bowAt = (s: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, s))) * zBow;
  const path = (s: number): Vec3 => [-half + L * s, 0, bowAt(s)];
  const pathAt = (zOff: number) => (s: number): Vec3 => [-half + L * s, 0, bowAt(s) + zOff];
  const depthAlong = (spreadZ: number) => (p: Readonly<{ x: number; r: readonly number[] }>): number =>
    bowAt((p.x + half) / L) + (p.r[1]! * 2 - 1) * spreadZ;
  // Longer lines shed more sparks, gently.
  const along = Math.sqrt(L / 6);

  // ---- The cut: one perfectly straight line, across in a single drawing, then erased from its tail toward its tip.
  fx.ribbon({
    name: 'cut', dur: CUT, path, head: calm ? 1 : keys([0, 0], [0.22, 1]), tail: keys([0, 0], [0.45, 0], [1, 1]),
    width: keys([0, cw], [0.45, cw], [1, cw * 0.4]), taper: (s) => Math.min(1, 8 * s, 8 * (1 - s)),
    color: ['primary', 'core', 'primary'], glow: 1, segments: 24,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'cut', dur: CUT, facing: 'upright', pos: [0, 0, zBow * 0.7], size: [half * 1.05, 0.25 + cw * 2], color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.55 * fall(0, ease.out)(u), p: { power: 1.6 },
    });
  }
  fx.light({ name: 'light', dur: CUT, color: 'primary', intensity: fall(0, ease.out), radius: half + 1 });
  // The seam: a breath before it splits, the same line shows again as a hairline, so the split reads as the cut opening.
  fx.ribbon({
    name: 'cut', at: T - 0.05, dur: 0.07, path: pathAt(0.06 * k), head: 1, tail: 0, width: keys([0, cw * 0.2], [0.6, cw * 0.5], [1, cw * 0.5]),
    taper: (s) => Math.min(1, 8 * s, 8 * (1 - s)), color: ['primary', 'core', 'primary'], glow: 1, segments: 24,
  });

  // ---- The pause: a few motes hang where the line was, drifting up almost imperceptibly, as if time had stopped.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.02, count: fx.p.motes * n, emit: 0.08, life: [fx.p.delay + 0.12, fx.p.delay + 0.3],
    from: { shape: 'line', from: [-half * 0.9, 0], to: [half * 0.9, 0] },
    depthOffset: depthAlong(0.32 * k),
    spread: 6.28, speed: [0.05, 0.3], drag: 1.5, gravity: -0.35,
    size: [0.08, 0.13], sizeOver: pix ? keys([0, 0.4], [0.1, 1], [0.8, 0.85], [1, 0]) : keys([0, 0.3], [0.1, 1], [1, 0.4]),
    alphaOver: pix ? undefined : fade(0.1, 0.3), wobble: { amp: calm ? 0 : 0.04, freq: 0.8 }, color: ['primary', 'accent'], glow: 1,
  });

  // ---- The split: the line opens along its whole length into a bright lens, then closes up to nothing.
  fx.ribbon({
    name: 'split', at: T, dur: SPLIT, path: pathAt(-0.14 * W), head: 1, tail: 0,
    width: keys([0, W * 0.15], [0.1, W * 1.6], [0.4, W * 1.15], [1, 0]), taper: lens(0.7),
    color: 'secondary', glow: 0.6, segments: 32,
  });
  fx.ribbon({
    name: 'split', at: T, dur: SPLIT * 0.85, path: pathAt(0.16 * W), head: 1, tail: 0,
    width: keys([0, W * 0.08], [0.12, W], [0.4, W * 0.6], [1, 0]), taper: lens(0.9),
    color: ['accent', 'accent', 'core', 'accent', 'accent'], glow: 1, segments: 32,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'split', at: T, dur: 0.24, facing: 'upright', pos: [0, 0, zBow * 0.72], size: [half * 1.1, W * 1.3 + 0.3], color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => 0.7 * fall(0, ease.out)(u), p: { power: 1.4 },
    });
  }

  // ---- The burst: sparks thrown off both lips of the split, along the whole line.
  for (const side of [1, -1]) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: T, count: fx.p.sparks * 0.5 * n * along, emit: 0.03, life: [0.2, 0.4],
      from: { shape: 'line', from: [-half * 0.92, 0], to: [half * 0.92, 0] },
      depthOffset: depthAlong((0.42 + 0.55 * fling) * k),
      dir: side * Math.PI / 2, spread: 1.1,
      speed: [3 * fling, 9 * fling], drag: 4.5, gravity: 7, size: [0.05, 0.09], aspect: [3, 6], sizeOver: fall(0.35),
      color: ['core', 'primary', 'secondary', 'accent'], glow: 1,
    });
  }
  // A few slower motes shaken loose by the burst, the last thing to go.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: T + 0.02, count: fx.p.motes * 0.6 * n, emit: 0.04, life: [0.26, AFTER - 0.07],
    from: { shape: 'line', from: [-half * 0.8, 0], to: [half * 0.8, 0] },
    depthOffset: depthAlong(0.55 * k),
    spread: 6.28, speed: [0.5, 1.6 * fling], drag: 2.5, gravity: -0.5,
    size: [0.06, 0.1], sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0, 0.35),
    color: ['primary', 'accent'], glow: 1,
  });

  // ---- The ring at its middle, racing out: a soft shock on glowing themes, a solid line thinning away on flat ones.
  const R = fx.p.ring * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: T, dur: 0.3, facing: [1, 0, 0], pos: [0, 0, zBow], size: R, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.18, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: T, dur: 0.24, facing: [1, 0, 0], pos: [0, 0, zBow], size: R, color: 'accent', color2: 'core', glow: 1, alpha: keys([0, 1], [0.6, 0.85], [1, 0]),
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.32, 0.0, ease.out), bloom: 0.85 },
    });
  }

  fx.light({ name: 'light', at: T, dur: 0.35, color: 'primary', intensity: keys([0, 2.2], [1, 0]), radius: half + 2 });
  fx.feel({ at: T, shake: 0.32, hitstop: 60, zoom: 0.04 });
  fx.sound('slash', { pitch: 1.3, volume: 0.7 });
  fx.sound('hit', { at: T });
  // The crisp metallic ring as the line splits.
  fx.sound('sparkle', { at: T + 0.02, pitch: 1.4, volume: 0.55 });
}

export default defineEffect({
  id: 'slash.quick-draw',
  title: 'Quick-draw cut',
  category: 'slash',
  kind: 'trace',
  objects: [],
  use: 'A lightning-fast draw cut whose hit lands late: a long straight line flashes across, time seems to pause, then the line splits open in a burst. Play it on the target, pointing along the cut.',
  find: {
    en: ['quick draw', 'iai cut', 'draw cut', 'delayed slash', 'instant cut', 'sword draw', 'flash cut', 'delayed hit'],
    zh: ['拔刀斩', '居合斩', '一闪', '延迟斩击', '瞬斩', '拔刀术'],
  },
  events: ['attack.slash', 'hit.crit'],
  timing: 'once',
  duration: LEAD + DELAY_MAX + AFTER,
  // The line runs 3 units each way from the origin; the sparks fly off it up and down.
  extent: 3.4,
  // At length 10 the line runs 5 units each way, and at fling 1.8 the end sparks reach past it.
  extentMax: 6.3,
  elemental: true,
  params: {
    length: { default: 6, min: 3, max: 10, about: 'Length of the cut line in units, centred on the origin: far longer than the attacker.' },
    delay: { default: 0.3, min: 0.15, max: 0.5, about: 'Seconds of stillness between the cut vanishing and the line splitting open.' },
    cutWidth: { default: 0.14, min: 0.07, max: 0.3, about: 'Thickness of the flashing cut line in units: 0.07 a hairline, 0.3 a broad stroke.' },
    split: { default: 0.75, min: 0.3, max: 1.3, about: 'How wide the line splits open at its middle, in units.' },
    sparks: { default: 36, min: 0, max: 64, about: 'Sparks thrown off the split along a 6-unit line; longer lines throw a few more. 0 for none.' },
    fling: { default: 1, min: 0.5, max: 1.8, about: 'How fast, and so how far, the sparks and loosened motes fly from the line.' },
    ring: { default: 1.2, min: 0.5, max: 2.4, about: 'Radius in units of the ring that races out from the middle of the line as it splits.' },
    motes: { default: 10, min: 0, max: 24, about: 'Motes left hanging in the pause, and a few more shaken loose by the burst; 0 for none.' },
  },
  variants: {
    master: {
      about: 'A master swordsman\'s draw: a very long line, a long breathless pause, then a wide split, a big ring and a heavier shake.',
      params: { length: 9.5, delay: 0.48, split: 1, ring: 2 }, shake: 1.6,
    },
    crimson: {
      about: 'A blood-red cut that bursts into a dense, far-flung spray of red sparks.',
      colors: ['#ff2a3d', '#6e0014', '#ffb3a8'], params: { sparks: 56, fling: 1.4 },
    },
    snap: {
      about: 'A snap cut: a short crisp line, a brief pause and a fast, tight split with no motes.',
      speed: 1.25, params: { length: 4.2, delay: 0.15, split: 0.52, cutWidth: 0.12, ring: 0.95, sparks: 40 }, parts: { motes: { off: true } },
    },
    blueGapFlash: {
      about: 'A blue line flashes across, opens into a bright narrow gap and quickly pinches shut.',
      colors: ['#145cff', '#1037db', '#239cff'], speed: 2.4, shake: 0,
      params: { length: 5.2, delay: 0.15, cutWidth: 0.22, split: 0.88 },
      parts: { light: { off: true }, ring: { off: true }, sparks: { off: true }, motes: { off: true } },
    },
    moonlit: {
      about: 'A pale moonlit draw, played a little slower, with many motes hanging in the pause and fewer sparks.',
      colors: ['#bcd7ff', '#3b4c9a', '#f3eaff'], speed: 0.8, params: { motes: 22, sparks: 16 },
    },
    greyMiss: {
      about: 'A brief dull grey flash of the judgment line with no split, burst or hit stop: a quick miss cue.',
      colors: ['#70747a', '#43464a', '#989ca1'], speed: 1.5, glow: 0.4, shake: 0, hitstop: 0, zoom: 0,
      params: { length: 8, delay: 0.15, cutWidth: 0.26, split: 0.3, sparks: 0, fling: 0.5, ring: 0.5, motes: 0 },
      parts: {
        cut: { speed: 0.3 }, split: { off: true }, ring: { off: true }, sparks: { off: true }, motes: { off: true },
        light: { off: true },
      },
      sounds: { hit: false, sparkle: false },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
