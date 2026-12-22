import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { buildSignalPostExtrude, railGlow, railLamps, railPosts, railPulse, railTrack } from '../../shapes/rail-signal-sequence.ts';

type Param = 'signals' | 'spacing' | 'height' | 'head' | 'step' | 'caution' | 'glow' | 'pulse';

/** One full cycle of the three aspects, in seconds. A multiple of 1/3 s, so a whole number of drawings in every stepped theme. */
const DURATION = 4;

/** The row swells a hair on release, then shrinks cleanly to nothing, so no flat theme leaves a ghost. */
const CLOSE = { size: keys([0, 1], [0.16, 1], [0.62, 0.42], [0.86, 0], [1, 0]) };

/**
 * The whole effect: a row of colour-light signal posts on a track. Each signal steps through clear (bottom lens),
 * caution (middle) and stop (top), and the step reaches neighbouring signals one after another down the row.
 * `calm` is the reduced-motion version: the same aspects change in the same order, without the expanding flash rings.
 */
function drive(fx: Fx<Param>, calm: boolean): void {
  const { signals, spacing, height, head, step, caution, glow } = fx.p;
  const n = Math.round(signals);
  const pulse = calm ? 0 : fx.p.pulse;
  // A random point in the cycle per play, so no two plays show the same pattern at the same moment.
  const offset = fx.rand.next();
  const phaseStep = step / DURATION;
  const row = 0.5 * (n - 1) * spacing;
  // The same reach formulas the shaders use, so the quad holds the halo, flash rings and glint at any parameter mix.
  const gap = 0.44 * head;
  const haloReach = 0.15 * head + 0.34 * head * (0.55 + 0.45 * glow);
  const pulseReach = pulse > 0 ? 0.4 * head * (0.5 + 0.6 * pulse) * 1.16 + 0.05 * head : 0;
  const glowStar = 0.24 * head * (0.45 + 0.55 * glow);
  const pulseStar = pulse > 0 ? 0.3 * head * (0.35 + 0.65 * pulse) : 0;
  const reach = Math.max(haloReach, pulseReach, glowStar, pulseStar);
  // Content stays inside 90% of the quad, so nothing touches the quad border even as the release shrinks it.
  const contentHalfW = row + Math.max(0.55, 0.575 * head, reach + 0.04);
  const contentTop = height + Math.max(0.925 * head, gap + reach + 0.03);
  const contentBottom = -0.3;
  const halfW = contentHalfW / 0.9;
  const halfH = 0.5 * (contentTop - contentBottom) / 0.9;
  const cy = 0.5 * (contentTop + contentBottom);
  const floorLift = 0.295;
  const postMidZ = 0.5 * (0.13 + height + 0.925 * head) + floorLift;
  const faceZ = 0.23 * head;

  // Rear track rail depth line behind the signal bases (hidden behind railTrack in 2D).
  fx.ribbon({
    name: 'railwayTrack', segments: 2,
    path: s => [(-row - 0.52) + 2 * (row + 0.52) * s, -0.14 + floorLift, -0.22 * head],
    width: 0.14, taper: () => 1,
    color: 'secondary', alpha: 0.85, glow: 0,
    close: { alpha: keys([0, 1], [0.16, 0.85], [0.28, 0], [1, 0]) },
  });

  // The track the signals stand on: the object's ground, lifted so the ballast base sits flush on y = 0.
  fx.shape(railTrack, {
    name: 'railwayTrack', facing: 'upright', size: [halfW, halfH], pos: [0, cy + floorLift, faceZ - 0.02 * head], close: CLOSE,
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: 1, glow: 0,
    p: { n, spacing, cy, hw: halfW, hh: halfH },
  });

  // Solid 3D extruded mast and housing for each signal post, sharing the row origin so close shrinks them together.
  for (let i = 0; i < n; i += 1) {
    const px = -row + i * spacing;
    const postMesh = buildSignalPostExtrude(height, head, px);
    fx.mesh({
      name: 'signalPosts', geometry: postMesh, pos: [0, 0, postMidZ], size: 1, close: CLOSE,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.1,
      fallback: 'none',
    });
  }

  // The signal posts and heads, with empty sockets when the lamps are switched off.
  fx.shape(railPosts, {
    name: 'signalPosts', facing: 'upright', size: [halfW, halfH], pos: [0, cy + floorLift, faceZ], close: CLOSE,
    color: 'accent', color2: 'primary', color3: 'secondary', alpha: 1, glow: 0,
    p: { n, spacing, cy, height, head, hw: halfW, hh: halfH },
  });

  // The three lenses of every signal: red top, amber middle, green bottom; the lit aspect bright, the others dim.
  fx.shape(railLamps, {
    name: 'signalLamps', facing: 'upright', size: [halfW, halfH], pos: [0, cy + floorLift, faceZ + 0.03 * head], close: CLOSE,
    color: 'bad', color2: 'gold', color3: 'good', alpha: 1, glow: 0.85,
    p: { n, spacing, cy, height, head, step: phaseStep, caution, offset, glow, hw: halfW, hh: halfH },
  });

  // The hot centre and soft star glint of the lit lens.
  fx.shape(railGlow, {
    name: 'lampGlow', facing: 'upright', size: [halfW, halfH], pos: [0, cy + floorLift, faceZ + 0.06 * head], close: CLOSE,
    color: 'core', color2: 'accent', color3: 'primary', alpha: 1, glow: 0.9,
    p: { n, spacing, cy, height, head, step: phaseStep, caution, offset, glow, hw: halfW, hh: halfH },
  });

  // A quick expanding ring and glint at each signal as its aspect changes.
  fx.shape(railPulse, {
    name: 'switchPulse', facing: 'upright', size: [halfW, halfH], pos: [0, cy + floorLift, faceZ + 0.10 * head], close: CLOSE,
    color: 'primary', color2: 'core', color3: 'accent', alpha: 1, glow: 0.9,
    p: { n, spacing, cy, height, head, step: phaseStep, caution, offset, pulse, hw: halfW, hh: halfH },
  });

  // A relay click for each signal as the change reaches it, rising gently along the row.
  for (let i = 0; i < n; i += 1) {
    const t = (((i * step - offset * DURATION) % DURATION) + DURATION) % DURATION;
    fx.sound('click', { at: t, pitch: 0.88 + 0.05 * i, volume: 0.28 });
  }
}

export default defineEffect({
  id: 'ambient.rail-signal-sequence',
  title: 'Rail signals changing in sequence',
  category: 'ambient',
  use: 'Place along a railway line, platform or yard to show a row of colour-light signals switching aspects one after another in a repeating sequence.',
  find: {
    en: [
      'rail signals changing in sequence', 'railway signals', 'signal post row', 'train signals switching',
      'block signals', 'colour light signals', 'track signals', 'signals in sequence', 'railway crossing lights',
    ],
    zh: ['铁路信号灯依次变色', '铁路信号灯', '信号灯列', '火车信号灯', '轨道信号', '信号机依次切换'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  attack: 0,
  extent: 4.9,
  extentMax: 9.4,
  center: [0, 1.85],
  kind: 'lamprow',
  objects: ['railwayTrack', 'signalPosts'],
  params: {
    signals: { default: 5, min: 3, max: 7, about: 'How many signal posts stand in the row, rounded to a whole number.' },
    spacing: { default: 1.9, min: 1.3, max: 2.5, about: 'Distance between neighbouring posts in units: tight packs the row, wide leaves gaps.' },
    height: { default: 2.4, min: 1.8, max: 3.4, about: 'Height of each signal head above the ground, in units.' },
    head: { default: 1, min: 0.75, max: 1.3, about: 'Size of each signal head and its three lamps, as a share of the usual size.' },
    step: { default: 0.3, min: 0.05, max: 0.4, about: 'Seconds between neighbouring signals switching aspect: small flips them nearly together, large spreads the wave far down the row.' },
    caution: { default: 0.2, min: 0.08, max: 0.34, about: 'Share of each cycle a signal shows the middle amber light; the rest is split between clear green and stop red.' },
    glow: { default: 1, min: 0.4, max: 1.7, about: 'Size and strength of the light bloom and hot glint around a lit lamp.' },
    pulse: { default: 1, min: 0, max: 1.6, about: 'Size of the quick flash ring when a signal changes aspect; 0 for none.' },
  },
  variants: {
    express: {
      about: 'A long, tightly packed row that flips almost together as a fast train passes.',
      params: { signals: 7, spacing: 1.55, step: 0.09, pulse: 0.6, glow: 1.15 },
    },
    shunt: {
      about: 'A short, widely spaced line that holds each aspect and changes one signal at a time.',
      params: { signals: 4, spacing: 2.35, step: 0.36, caution: 0.3, pulse: 1.3, glow: 0.85 },
    },
    sodium: {
      about: 'Warm sodium-lit signals in an old yard, with deeper amber caution and a strong halo.',
      colors: { bad: '#ff4b3a', gold: '#ffc23a', good: '#62e07a', primary: '#b07a4a', secondary: '#3a2a22', accent: '#d8a25a', core: '#fff2d0' },
      params: { signals: 6, spacing: 2, height: 2.8, head: 1.1, step: 0.22, glow: 1.35, pulse: 1.25 },
    },
    rightToLeft: {
      about: 'The same row read from the other end: the aspects change from right to left.',
      mirror: 'x', params: { signals: 6, step: 0.24 },
    },
  },
  build(fx) { drive(fx, false); },
  reduced(fx) { drive(fx, true); },
});
