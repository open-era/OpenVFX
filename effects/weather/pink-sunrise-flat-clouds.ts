import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flatCloudDeck, sunriseRays, sunriseSky, sunriseSun } from '../../shapes/pink-sunrise-flat-clouds.ts';

type Param =
  | 'sunHeight'
  | 'sunSize'
  | 'glow'
  | 'lowBands'
  | 'highBands'
  | 'thickness'
  | 'length'
  | 'drift'
  | 'shafts'
  | 'climb';

const DURATION = 4.2;
const HORIZON = -0.42;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// Shared builder for the normal and reduced-motion versions so both stay aligned.
function sunrise(fx: Fx<Param>, calm: boolean): void {
  const { sunHeight, sunSize, glow, lowBands, highBands, thickness, length, drift, shafts, climb } = fx.p;
  const power = Math.min(1.15, Math.sqrt(fx.intensity));
  const seed = fx.rand.next();
  const cloudSeed = fx.rand.next();
  const sunX = fx.rand.range(-0.22, 0.22);
  const rayPhase = fx.rand.next() * 6.0;
  const backlit = fx.look.backdrop === 'light' ? 1 : 0;

  const envelope = (u: number) => calm
    ? smooth(u / 0.35)
    : smooth(u / 0.14) * (1 - smooth((u - 0.74) / 0.24));

  // The sun climbs from just under the horizon to sunHeight above it; in reduced motion it rests near its peak.
  const sunStart = HORIZON - sunSize * 0.55;
  const day = calm ? () => 0.8 : (u: number) => smooth(u / climb);
  const sunY = calm
    ? () => HORIZON + sunHeight * 0.8
    : (u: number) => sunStart + (HORIZON + sunHeight - sunStart) * day(u);

  const driftX = calm ? () => 0 : (u: number) => drift * 0.75 * smooth(u);
  const rayTurn = calm ? rayPhase : (u: number) => rayPhase + u * 0.55;
  const light = (u: number) => envelope(u) * Math.min(1, power);

  fx.post(sunriseSky, {
    name: 'sky', dur: DURATION, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: u => light(u) * 0.97,
    p: { horizon: HORIZON, sunX, sunY, glow },
  });
  fx.post(sunriseSun, {
    name: 'sun', dur: DURATION, color: 'core', color2: 'accent', color3: 'primary',
    alpha: light,
    p: { horizon: HORIZON, sunX, sunY, radius: sunSize, glow, backlit },
  });
  fx.post(sunriseRays, {
    name: 'rays', dur: DURATION, color: 'accent', color2: 'core',
    alpha: u => light(u) * (calm ? 0.4 : 0.68),
    p: {
      sunX, sunY, radius: sunSize, count: Math.max(1, Math.round(shafts)),
      reach: 1.05 + sunHeight * 0.8, spread: 1.05, phase: rayTurn,
    },
  });
  fx.post(flatCloudDeck, {
    name: 'highClouds', dur: DURATION, color: 'accent', color2: 'secondary', color3: 'core',
    alpha: u => light(u) * 0.94,
    p: {
      rows: Math.round(highBands), thick: thickness * 0.62, length: length * 1.02, drift: driftX,
      seed, sunX, sunY, lit: 0.55 + 0.4 * glow, bot: 0.42, top: 0.84, shade: 0.12,
    },
  });
  fx.post(flatCloudDeck, {
    name: 'lowClouds', dur: DURATION, color: 'accent', color2: 'secondary', color3: 'core',
    alpha: u => light(u) * 0.97,
    p: {
      rows: Math.round(lowBands), thick: thickness, length: length * 0.94, drift: driftX,
      seed: cloudSeed, sunX, sunY, lit: 0.65 + 0.35 * glow, bot: -0.08, top: 0.36, shade: 0.3,
    },
  });
  fx.sound('rise', { volume: 0.16, pitch: 0.7, at: 0.3 });
}

export default defineEffect({
  id: 'weather.pink-sunrise-flat-clouds',
  title: 'Pink sunrise under flat clouds',
  category: 'weather',
  use: 'Play across the whole view at daybreak to raise a low pink sun beneath a deck of flat horizontal clouds that catches the first warm light.',
  find: {
    en: ['pink sunrise under flat clouds', 'rose dawn sky with flat clouds', 'sunrise under stratus deck', 'flat cloud sunrise', 'low sun under layered flat clouds'],
    zh: ['扁平云层下的粉色日出', '层云下的朝霞', '平层云日出', '低悬粉红朝阳', '晨光平云天空'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1,
  kind: 'sky',
  objects: [],
  elemental: true,
  params: {
    sunHeight: { default: 0.2, min: 0.06, max: 0.42, about: 'How far the sun climbs above the horizon by the end.' },
    sunSize: { default: 0.11, min: 0.055, max: 0.17, about: 'Radius of the sun disc as a share of half the screen height.' },
    glow: { default: 0.62, min: 0.25, max: 1, about: 'Reach and strength of the sun corona and dawn glow.' },
    lowBands: { default: 4, min: 2, max: 7, about: 'Number of flat cloud bars in the lower deck in front of the sun.' },
    highBands: { default: 3, min: 1, max: 5, about: 'Number of thin flat cloud streaks in the upper sky.' },
    thickness: { default: 0.6, min: 0.3, max: 1, about: 'Thickness of the flat cloud bars.' },
    length: { default: 0.9, min: 0.45, max: 1.35, about: 'Horizontal span of each cloud bar.' },
    drift: { default: 0.55, min: 0, max: 1, about: 'How far the clouds slide sideways over the play, 0 for still clouds.' },
    shafts: { default: 8, min: 3, max: 14, about: 'Number of light shafts fanning up from the sun.' },
    climb: { default: 0.62, min: 0.4, max: 0.8, about: 'Share of the play the sun takes to climb to its height.' },
  },
  variants: {
    roseDawn: {
      about: 'A saturated rose-pink sunrise with a broad low sun and coral light lining every flat cloud.',
      colors: ['#ff5f8f', '#5a2478', '#ffb45e', '#fff1d6'],
      params: { sunSize: 0.145, glow: 0.88, lowBands: 5, thickness: 0.68, shafts: 11 },
    },
    stillOvercast: {
      about: 'A heavy muted mauve cloud deck hides most of a small pale sun on a still morning.',
      colors: ['#c97aa6', '#3e3463', '#e8b3c6', '#fbeef5'],
      params: { lowBands: 6, highBands: 4, thickness: 0.95, length: 1.2, glow: 0.34, sunSize: 0.075, drift: 0.15, shafts: 5, climb: 0.48 },
    },
    clearMorning: {
      about: 'Few thin flat clouds streak a wide bright sky as a high sun sends long shafts upward.',
      colors: ['#ff8ec4', '#5348b0', '#ffd07a', '#fff8e8'],
      params: { lowBands: 2, highBands: 2, thickness: 0.3, length: 0.7, sunHeight: 0.38, glow: 0.5, shafts: 13, drift: 0.9, climb: 0.45 },
    },
    peachHorizon: {
      about: 'A low sun casts broad peach light along the horizon beneath thin cloud bars stretching wide across the dawn sky.',
      colors: ['#ff9378', '#5e3d76', '#ffb27c', '#fff2dc'],
      params: { sunHeight: 0.12, sunSize: 0.135, glow: 0.95, lowBands: 6, highBands: 2, thickness: 0.42, length: 1.3, drift: 0.72, shafts: 10, climb: 0.7 },
    },
  },
  build(fx) { sunrise(fx, false); },
  reduced(fx) { sunrise(fx, true); },
});
