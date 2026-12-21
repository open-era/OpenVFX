import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { gateRune } from '../../shapes/gate-rune.ts';

type Params = 'radius' | 'runeSize' | 'spin' | 'pulses' | 'reach' | 'band' | 'motes';

/** One held cycle in seconds: whole drawings in toon (30) and pixel (24), so the loop never stutters. */
const PERIOD = 2;
/** Seconds to power the gate down after stop(). */
const RELEASE = 0.5;
/**
 * Screen height of a floor mesh's centre as a share of its world height: the mean projection between the flat 2D
 * floor view (0.866) and the three.js sheet camera (about 0.904), so the rune meets its ring in both views.
 */
const VIEW_K = 0.885;
/** Share of a pulse beat that is lit: a quick swell, then rest until the next beat. */
const BEAT_SPAN = 0.62;

/** A smooth periodic light pulse: 0 at rest, 1 at the crest of the beat. */
function beat(u: number): number {
  const t = u - Math.floor(u);
  if (t >= BEAT_SPAN) return 0;
  return Math.pow(Math.sin(Math.PI * (t / BEAT_SPAN)), 1.25);
}

/** Shared builder for the playing and the calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, runeSize, spin, pulses, reach, band, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const beats = Math.max(1, Math.round(pulses));
  const turns = calm ? 0 : Math.round(spin);
  const start = fx.rand.angle();
  const runeY = VIEW_K * R;
  const runeHalf = 0.735 * R * runeSize;
  const beatPeriod = PERIOD / beats;
  const pulseAt = (u: number): number => beat(u * beats);
  const gateClose = { size: keys([0, 1], [0.42, 1], [0.9, 0], [1, 0]) };
  const ringClose = { size: keys([0, 1], [0.42, 1], [0.92, 0], [1, 0]) };

  // ---- 1. Pulses of light (`pulse`): rings spreading across the floor and a soft pool at the gate base. Drawn first
  //        so the standing gate sits on its floor light in the 2D projection.
  const bandW = (flat ? 0.112 : 0.086) * band;
  fx.shape(ring, {
    name: 'pulse', space: 'ground', dur: beatPeriod, size: reach,
    color: 'accent', color2: 'core', glow: soft ? 0.9 : 0.3,
    alpha: keys([0, 0], [0.1, 1], [0.42, 0.68], [0.78, 0.18], [1, 0]),
    p: {
      radius: (u: number) => 0.15 + 0.71 * ease.outCubic(u),
      width: (u: number) => bandW * (1.12 - 0.5 * u),
      bloom: soft ? 1 : 0,
    },
    close: ringClose,
  });
  fx.shape(ring, {
    name: 'pulse', space: 'ground', dur: beatPeriod, size: reach,
    color: 'primary', color2: 'accent', glow: soft ? 0.7 : 0.24,
    alpha: keys([0, 0], [0.16, 0.9], [0.52, 0.58], [0.84, 0], [1, 0]),
    p: {
      radius: (u: number) => 0.1 + 0.47 * ease.outCubic(clamp01((u - 0.06) / 0.86)),
      width: (u: number) => bandW * 0.76 * (1.05 - 0.42 * u),
      bloom: soft ? 0.8 : 0,
    },
    close: ringClose,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pulse', space: 'ground', pos: [0, 0],
      size: (u: number) => R * (1.15 + 0.25 * pulseAt(u)),
      color: 'primary', color2: 'accent',
      alpha: (u: number) => 0.1 + 0.34 * pulseAt(u),
      glow: 1,
      p: { radius: 1, power: 2.1 },
      close: { size: keys([0, 1], [0.42, 1], [0.92, 0], [1, 0]), alpha: keys([0, 1], [0.42, 1], [0.9, 0], [1, 0]) },
    });
  }

  // ---- 2. The gate (`gate`): a standing stone ring gate on a low stone threshold ring, built in space on the floor.
  fx.mesh({
    name: 'gate', geometry: 'ring3', pos: [0, 0, R], rot: -Math.PI / 2, tilt: Math.PI / 2, size: R,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.05,
    close: gateClose,
    fallback: {
      shape: ring,
      spec: {
        pos: [0, VIEW_K * R], size: [R, VIEW_K * R], color: 'secondary', color2: 'accent', color3: 'primary', alpha: 1,
        p: { radius: 0.88, width: 0.16, bloom: 0 },
      },
    },
  });
  fx.mesh({
    name: 'gate', geometry: 'ring3', pos: [0, 0, 0], size: R * 0.88,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.04,
    close: gateClose,
    fallback: {
      shape: ring,
      spec: {
        space: 'ground', size: R * 0.88, color: 'secondary', color2: 'accent', color3: 'primary', alpha: 1,
        p: { radius: 0.86, width: 0.16, bloom: 0 },
      },
    },
  });

  // ---- 3. The turning rune seal (`rune`): a soft halo behind one glowing rune upright in the gate opening.
  if (soft) {
    fx.shape(glow, {
      name: 'rune', pos: [0, runeY],
      size: (u: number) => runeHalf * (1.02 + 0.3 * pulseAt(u)),
      color: 'primary', color2: 'core',
      alpha: (u: number) => 0.08 + 0.5 * pulseAt(u),
      glow: 1,
      p: { radius: 1, power: 2 },
      close: { size: keys([0, 1], [0.4, 1], [0.92, 0], [1, 0]), alpha: keys([0, 1], [0.4, 1], [0.9, 0], [1, 0]) },
    });
  }
  fx.shape(gateRune, {
    name: 'rune', pos: [0, runeY], size: runeHalf,
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.82 : 0.22,
    p: {
      turn: (u: number) => start + TAU * turns * u,
      pulse: pulseAt,
    },
    close: { size: keys([0, 1], [0.4, 1], [0.88, 0], [1, 0]), p: { turn: (e: number) => 1 + 1.6 * e } },
  });
  fx.light({
    name: 'pulse', pos: [0, runeY], color: 'primary',
    intensity: (u: number) => (0.45 + 1.55 * pulseAt(u)) * (calm ? 0.8 : 1),
    radius: R * 3.6,
    close: { alpha: keys([0, 1], [0.4, 1], [0.9, 0], [1, 0]) },
  });

  // ---- 4. Drifting motes (`motes`): glowing motes lift off the face of the rune into space.
  const moteScale = 0.75 + 0.25 * (R / 1.35);
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.55, 1],
    from3d: { shape: 'box', w: R * 1.05, h: R * 1.05, d: R * 0.2, at: [0, runeY, 0] },
    tilt: 0.42, speed: [0.1, 0.42], gravity: -0.5, drag: 0.55,
    size: [0.046 * moteScale, 0.092 * moteScale],
    sizeOver: keys([0, 0.2], [0.16, 1], [1, 0.32]),
    alphaOver: soft ? fade(0.12, 0.5) : undefined,
    color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0.5,
    close: { size: keys([0, 1], [0.12, 0.9], [0.36, 0], [1, 0]) },
  });

  // ---- 5. Sound & feel.
  fx.sound('hum', { loop: true, volume: 0.3, pitch: 1.05 });
  for (let i = 0; i < beats; i += 1) fx.sound('chime', { at: 0.06 + i * beatPeriod, volume: 0.34, pitch: 1.02 + 0.08 * i });
  fx.sound('pop', { when: 'stop', at: 0.16, volume: 0.5, pitch: 0.86 });
}

export default defineEffect({
  id: 'arcane.gate-rune-pulse',
  title: 'Rotating gate rune',
  category: 'arcane',
  use: 'A standing stone ring gate with one glowing rune seal that turns and sends out pulses of light across the floor; place it upright on the floor as a sealed door or portal and stop() it to power it down.',
  find: {
    en: ['rotating gate rune', 'pulsing gate rune', 'turning rune seal', 'gate rune pulse', 'spinning rune on gate', 'rune gate', 'pulsing sigil gate'],
    zh: ['旋转门符文', '大门符文脉冲', '旋转符文封印', '发光的门符文', '符文石门', '脉冲符文'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.4,
  extentMax: 3.4,
  center: [0, 0.45],
  elemental: true,
  kind: 'glyph',
  objects: ['gate'],
  params: {
    radius: { default: 1.35, min: 0.85, max: 1.85, about: 'Outer radius of the standing stone gate ring in units; 1.35 lets a character walk through.' },
    runeSize: { default: 1, min: 0.62, max: 1.1, about: 'Size of the turning rune seal relative to the gate opening.' },
    spin: {
      default: 1, min: -2, max: 2,
      about: 'Whole turns the rune makes each pulse cycle, rounded to a whole number so the loop never jumps; negative turns the other way, 0 holds it still.',
    },
    pulses: { default: 2, min: 1, max: 3, about: 'Light pulses each 2 s cycle, rounded to a whole number; 1 is a slow swell, 3 a quick heartbeat.' },
    reach: { default: 1.9, min: 1.1, max: 2.75, about: 'How far the floor light rings spread from the gate base, in units.' },
    band: { default: 1, min: 0.55, max: 1.7, about: 'Thickness of the floor pulse rings as a multiple of the usual band.' },
    motes: { default: 14, min: 0, max: 36, about: 'Glowing motes rising off the rune per second; 0 for none.' },
  },
  variants: {
    crimsonSeal: {
      about: 'A blood-red warning seal: wider rune, reverse turn and slow heavy pulses in crimson and gold.',
      colors: ['#ff3b3b', '#7a1020', '#ffd24a'], speed: 0.85,
      params: { radius: 1.5, runeSize: 1.08, spin: -1, pulses: 1, band: 1.25, reach: 2.15 },
    },
    storm: {
      about: 'A brisk cyan-violet storm gate: small fast-spinning rune with rapid triple pulses and dense rising motes.',
      colors: ['#48e6ff', '#2244ff', '#e6fbff'],
      params: { radius: 1.15, runeSize: 0.9, spin: 2, pulses: 3, motes: 30, reach: 1.7 },
    },
    holy: {
      about: 'A serene golden gate: a still quarter-turned rune, one wide gentle pulse and a thick glow band.',
      colors: ['#ffe27a', '#b8761a', '#fff8d6'],
      params: { spin: 0, pulses: 1, band: 1.45, runeSize: 1.05, reach: 2.1, motes: 8 },
    },
    mini: {
      about: 'A compact door seal: small ring, tight floor pulse, fast reverse turn and no drifting motes.',
      params: { radius: 0.9, reach: 1.25, spin: -2, motes: 0, band: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
