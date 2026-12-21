import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { goArrow, goArrowLine } from '../../shapes/ambient-beat-em-ups.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'size' | 'height' | 'pulses' | 'lunge' | 'swell' | 'shaft' | 'head' | 'bands' | 'echo' | 'sparks' | 'dust' | 'slide';

/** One round of pulses, in seconds: a multiple of a third, so the stepped themes loop exactly. */
const PERIOD = 2;
/** Seconds the arrow takes to rise out of the pavement, before it starts to pulse. */
const RISE = 0.45;
/** Seconds the arrow takes to slide off once the game stops it. */
const EXIT = 0.6;

/** The forward lunge of a beat at phase `f` (0..1): a quick throw ahead, then back to rest. */
function beat(f: number): number {
  const hit = 0.28;
  return f < hit ? ease.outCubic(f / hit) : 1 - ease.smooth((f - hit) / (1 - hit));
}

/**
 * The "go" arrow. A bright arrow rises out of the pavement, then pulses forward `pulses` times a round: it lunges and
 * swells, throws an echo of itself ahead, a puff of sparks off its tail and a ring along the floor. When the game stops
 * it, it slides off to the right. `calm` is the reduced-motion version: it breathes in place and slides off, with no
 * lunge, no thrown echo, no sparks and no running chevrons.
 */
function goArrowEffect(fx: Fx<Param>, calm: boolean): void {
  const n = Math.max(1, Math.round(fx.p.pulses));
  const gap = PERIOD / n;
  const L = fx.p.size;
  const y = fx.p.height;
  const k = Math.sqrt(fx.intensity);
  const lunge = calm ? 0 : fx.p.lunge;
  const swell = calm ? fx.p.swell * 0.6 : fx.p.swell;
  const wing = 0.7;
  const shape = { shaft: fx.p.shaft, head: fx.p.head, wing };
  // Where the arrow is, and how big, at phase f of a beat.
  const at = (f: number): [number, number] => [lunge * beat(f), y];
  const grown = (f: number): number => L * k * (1 + swell * beat(f));
  const scrolling = calm ? 0 : n;

  const sparkLife: readonly [number, number] = [Math.min(0.2, gap * 0.26), Math.min(0.38, gap * 0.55)];
  const sparkEmit = Math.min(0.08, gap * 0.14);

  // ---- Ground pad ring: runs out along the pavement under the arrow on every beat.
  fx.shape(ring, {
    name: 'pad', space: 'ground', at: RISE, dur: gap, pos: [lunge * 0.25, 0], size: L * 1.1 * k, color: 'secondary', color2: 'primary',
    alpha: keys([0, 1], [0.56, 0.95], [0.75, 0], [1, 0]),
    close: { size: keys([0, 1], [0.16, 0]), alpha: keys([0, 1], [0.16, 0]) },
    glow: 0.55,
    p: { radius: ramp(0.14, 0.68, ease.outCubic), width: ramp(0.19, 0.1, ease.out) },
  });

  // ---- Dust puffs where the arrow rises out of the pavement, once.
  if (!calm && fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', loop: false, at: 0.04, sprite: 'puff', count: Math.max(1, Math.round(fx.p.dust * k)), emit: 0.08, life: [0.38, 0.65], from: { shape: 'line', from: [-L * 0.65, 0.08], to: [L * 0.65, 0.08] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.6, 1.7], drag: 2.8, size: [0.2, 0.34], sizeOver: ramp(0.7, 1.6, ease.outCubic), rot: [0, 6.28],
      color: ['secondary', 'primary'], alpha: 0.85, alphaOver: keys([0, 0.9], [0.6, 0.65], [1, 0]), glow: 0.15,
    });
  }

  // ---- An echo of the arrow emerges from behind the hero arrow on every beat and flies ahead.
  if (!calm && fx.p.echo > 0) {
    fx.shape(goArrowLine, {
      name: 'echo', at: RISE, dur: gap, pos: (u) => [lunge * 0.55 + 0.35 * L + fx.p.echo * ease.outCubic(u), y],
      size: (u) => L * k * (1.02 + 0.24 * ease.out(u)), color: 'accent', color2: 'core',
      alpha: keys([0, 1], [0.52, 0.9], [0.75, 0], [1, 0]),
      close: { size: keys([0, 1], [0.16, 0]), alpha: keys([0, 1], [0.16, 0]) },
      p: { ...shape, width: ramp(0.19, 0.1, ease.out) }, glow: 0.85,
    });
  }

  // ---- Sparks thrown back off the tail on every beat, and as a jet when it slides away.
  if (!calm && fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: RISE, dur: gap, count: Math.max(1, Math.round(fx.p.sparks * k)), emit: sparkEmit, life: sparkLife,
      from: { shape: 'line', from: [-L * 0.78, y - 0.26 * L], to: [-L * 0.78, y + 0.26 * L] }, dir: Math.PI, spread: 0.85, speed: [1.8, 4.2], drag: 3.5,
      size: [0.09, 0.14], aspect: [2.2, 3.8], sizeOver: fall(0.35), alphaOver: fall(0.4), color: ['core', 'accent', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.22, 0]) },
    });
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark', dur: EXIT, count: Math.max(1, Math.round(fx.p.sparks * 1.4 * k)), emit: EXIT * 0.22, life: [0.14, 0.26],
      from: { shape: 'line', from: [-L * 0.75, y - 0.22 * L], to: [L * 0.15, y + 0.22 * L] }, dir: Math.PI, spread: 0.55, speed: [1.8, 4.2], drag: 3.5,
      size: [0.09, 0.14], aspect: [2.2, 3.8], sizeOver: fall(0.3), alphaOver: fall(0.35), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  // ---- The hero arrow (drawn on top): rises once, pulses forward until stopped, then zips off to the right.
  fx.shape(goArrow, {
    name: 'arrow', loop: false, dur: RISE, pos: (u) => [0, y - (1 - ease.outBack(u)) * (y + L * 0.65)], size: (u) => L * k * (0.45 + 0.55 * ease.outCubic(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: keys([0, 0], [0.18, 1], [1, 1]),
    p: { ...shape, bands: fx.p.bands, scroll: 0 }, glow: 0.55,
  });
  fx.shape(goArrow, {
    name: 'arrow', at: RISE, dur: PERIOD, pos: (u) => at((u * n) % 1),
    size: (u) => grown((u * n) % 1), color: 'primary', color2: 'secondary', color3: 'accent',
    close: { size: keys([0, 1], [0.06, 0]) },
    p: { ...shape, bands: fx.p.bands, scroll: scrolling }, glow: 0.55,
  });
  fx.light({
    name: 'arrow', at: RISE, dur: PERIOD, pos: [lunge * 0.4, y], color: 'primary', radius: L * 2.2 * k,
    intensity: (u) => 0.75 + 0.55 * beat((u * n) % 1),
    close: { alpha: keys([0, 1], [0.3, 0]) },
  });
  fx.shape(goArrow, {
    name: 'arrow', when: 'stop', dur: EXIT, pos: (u) => [lunge * 0.2 + fx.p.slide * ease.in(u), y],
    size: (u) => L * k * keys([0, 1], [0.42, 1.06], [0.84, 0], [1, 0])(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.55, 1], [0.85, 0], [1, 0]), p: { ...shape, bands: fx.p.bands, scroll: 0 }, glow: 0.55,
  });

  fx.sound('sweep');
  fx.sound('whoosh', { when: 'stop', volume: 0.85 });
}

export default defineEffect({
  id: 'ambient.beat-em-ups',
  title: 'Go arrow',
  category: 'ambient',
  kind: 'hud',
  objects: [],
  use: 'The street is clear and the player may move on: play it beside the character when the last foe falls, and stop it when they advance.',
  source: 'beat-em-ups/go-arrow-swell',
  find: {
    en: ['go arrow', 'go right', 'advance', 'proceed', 'this way', 'stage clear', 'beat em up', 'scroll arrow', 'direction arrow'],
    zh: ['前进箭头', '向右走', '通关箭头', '横版过关', '指示箭头'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: EXIT,
  attack: 0.05,
  extent: 3.6,
  center: [1.1, 1.25],
  // At the largest arrow, the longest slide and the farthest echo.
  extentMax: 6.8,
  params: {
    size: { default: 1.5, min: 0.7, max: 2.6, about: 'Half the arrow\'s length in units: 0.7 a small marker, 2.6 a banner.' },
    height: { default: 1.4, min: 0.6, max: 3, about: 'How high above the pavement the arrow floats, in units.' },
    pulses: { default: 3, min: 1, max: 5, about: 'How many times it pulses forward every two seconds; rounded to a whole number.' },
    lunge: { default: 0.6, min: 0, max: 1.4, about: 'How far it jumps forward on each pulse, in units; 0 holds it in place.' },
    swell: { default: 0.2, min: 0, max: 0.5, about: 'How much it swells on each pulse, as a share of its size; 0 keeps it one size.' },
    shaft: { default: 0.26, min: 0.14, max: 0.4, about: 'Thickness of the shaft as a share of the arrow\'s length.' },
    head: { default: 0.62, min: 0.35, max: 0.9, about: 'Length of the arrowhead as a share of the arrow.' },
    bands: { default: 3, min: 0, max: 6, about: 'Chevrons running along the arrow toward its tip; 0 for none.' },
    echo: { default: 1.6, min: 0, max: 3.8, about: 'How far an echo of the arrow flies ahead on each pulse, in units; 0 for none.' },
    sparks: { default: 6, min: 0, max: 16, about: 'Sparks thrown off the tail on each pulse and as it slides away; 0 for none.' },
    dust: { default: 7, min: 0, max: 16, about: 'Puffs of dust where the arrow rises out of the pavement; 0 for none.' },
    slide: { default: 2.6, min: 1.4, max: 7.5, about: 'How far it slides off to the right when stopped, in units.' },
  },
  variants: {
    banner: {
      about: 'A huge arrow for the end of a stage: big, slow and heavy, with long echoes.',
      params: { size: 2.2, height: 2.1, pulses: 2, lunge: 1.1, swell: 0.3, echo: 3.2 },
    },
    quick: {
      about: 'A small, snappy marker that pulses five times a round with little travel.',
      params: { size: 0.8, pulses: 5, lunge: 0.25, echo: 1.0, sparks: 3, bands: 2 },
    },
    neon: {
      about: 'A hot pink and violet arrow with plenty of sparks, for a night street.',
      colors: ['#ff2d95', '#7a00ff', '#7dfcff', '#fff4fb'], params: { sparks: 14, bands: 4 },
    },
    gold: {
      about: 'A royal gold arrow for a reward or a boss door, with no dust.',
      colors: { primary: '#ffcb3a', secondary: '#a8651a', accent: '#fff2a8', core: '#fffbe6' }, params: { shaft: 0.34, head: 0.5, dust: 0 },
    },
    wheelPointer: {
      about: 'A steady bright pointer that pulses its glow in place, with no echoes, sparks, dust or floor rings, for hovering beside a wheel.',
      colors: { primary: '#dff8ff', secondary: '#3fb7ff', accent: '#ffffff', core: '#ffffff' },
      glow: 2.2,
      parts: { pad: { off: true }, echo: { off: true }, sparks: { off: true }, dust: { off: true } },
      params: { lunge: 0, echo: 0, sparks: 0, dust: 0, swell: 0.5, pulses: 3, bands: 2, slide: 1.4 },
    },
  },
  build(fx) {
    goArrowEffect(fx, false);
  },
  reduced(fx) {
    goArrowEffect(fx, true);
  },
});
