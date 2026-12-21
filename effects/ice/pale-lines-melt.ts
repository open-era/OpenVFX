import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceLineMelt } from '../../shapes/pale-lines-melt.ts';

type Params = 'count' | 'span' | 'length' | 'width' | 'stagger' | 'roughness' | 'drips' | 'dripSize' | 'glints' | 'mist';

// Half-size of the shape quad the ice-line row is drawn in, in effect units.
const HALF_W = 1.8;
const HALF_H = 2.2;
const DURATION = 2;

/** Normal and reduced-motion versions share one builder so both tell the same melting story. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, span, length, width, stagger, roughness, drips, dripSize, glints, mist } = fx.p as Record<Params, number>;
  const k = fx.intensity;
  const calmK = calm ? 0.45 : 1;
  // Flat themes enlarge marks smaller than 0.8 units by the theme's chunk; divide it out so drops stay drop-sized.
  const fix = 1 / fx.look.chunk;

  // 1. Pale ice lines whose tops recede downward, each melt front ending in a bright bead.
  //    Body and melting cap share the part name `lines`; lines are split across four upright depth planes.
  const lineParams = {
    count,
    span,
    length,
    width: width / (2 * HALF_H),
    stagger,
    rough: roughness,
    bead: 1.2,
    band: 0.22,
  };
  const planes: readonly [number, number][] = [[0, -0.5], [2, -0.18], [3, 0.22], [1, 0.5]];
  for (const [group, z] of planes) {
    fx.shape(iceLineMelt, {
      name: 'lines',
      dur: DURATION,
      pos: [0, 0, z],
      facing: 'upright',
      size: [HALF_W, HALF_H],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.5,
      // The lines finish receding before alpha fades out; the fade only marks the empty tail.
      alpha: keys([0, 1], [0.93, 1], [0.96, 0], [1, 0]),
      p: { ...lineParams, pass: 0, group },
    });
    fx.shape(iceLineMelt, {
      name: 'lines',
      dur: DURATION,
      pos: [0, 0, z + 0.015],
      facing: 'upright',
      size: [HALF_W, HALF_H],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.35,
      alpha: keys([0, 1], [0.93, 1], [0.96, 0], [1, 0]),
      p: { ...lineParams, pass: 1, group },
    });
  }

  // 2. Meltwater droplets shed along the melting lines and falling under gravity.
  const drops = Math.round(drips * k * calmK);
  if (drops > 0) {
    fx.sprites({
      name: 'drips',
      sprite: 'drop',
      count: drops,
      emit: 1.0,
      life: [0.42, 0.64],
      from: { shape: 'box', w: 2.2, h: 1.1, at: [0, 0.8] },
      depthOffset: p => (p.r[3] - 0.5) * 1.05,
      dir: -Math.PI / 2,
      spread: 0.32,
      speed: [0.15, 0.55],
      gravity: 4.6,
      drag: 0.25,
      size: [dripSize * 0.8 * fix, dripSize * 1.3 * fix],
      aspect: [1.05, 1.45],
      rot: 'velocity',
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.06, 0.35),
      glow: 0.75,
    });
  }

  // 3. Small frost glints twinkling along the still-frozen parts of the lines.
  const sparks = Math.round(glints * k * calmK);
  if (sparks > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      count: sparks,
      emit: 1.1,
      life: [0.36, 0.6],
      from: { shape: 'box', w: 2.1, h: 2.5, at: [0, 0.15] },
      depthOffset: p => (p.r[3] - 0.5) * 1.05,
      speed: 0,
      size: [0.048 * fix, 0.078 * fix],
      aspect: 1.1,
      rot: [0, Math.PI],
      color: ['core', 'accent'],
      alphaOver: keys([0, 0], [0.35, 1], [0.65, 0.85], [1, 0]),
      glow: 1,
    });
  }

  // 4. Cold vapour wisps rising off the melting ice.
  const wisps = Math.round(mist * k * calmK);
  if (wisps > 0) {
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      count: wisps,
      emit: 0.9,
      life: [0.5, 0.85],
      from: { shape: 'box', w: 2.0, h: 1.6, at: [0, 0.35] },
      depthOffset: p => (p.r[3] - 0.5) * 1.15,
      speed: [0.1, 0.35],
      spread: 2.2,
      gravity: -0.9,
      drag: 0.8,
      size: [0.1 * fix, 0.17 * fix],
      color: ['secondary', 'primary', 'accent'],
      alpha: 0.6,
      alphaOver: fade(0.2, 0.5),
      glow: 0.3,
    });
  }

  fx.sound('hiss', { at: 0.02, volume: 0.35 });
  fx.sound('drip', { at: 0.35, volume: 0.75 });
}

export default defineEffect({
  id: 'ice.pale-lines-melt',
  title: 'Pale ice lines melting downward',
  category: 'ice',
  use: 'Place on a frosted window or cold surface so narrow pale ice lines thaw from the top down and shed droplets.',
  find: {
    en: ['pale ice lines melt downward', 'ice lines melting', 'frost lines thawing down', 'melting frost streaks', 'ice veins receding', 'window frost melting'],
    zh: ['冰线向下融化', '淡色冰纹下滑', '霜线融化', '冰霜线条消退'],
  },
  events: ['debuff.clear', 'achievement'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 1.95,
  extentMax: 2.2,
  kind: 'trace',
  objects: [],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of narrow ice lines in the row.' },
    span: { default: 0.82, min: 0.45, max: 0.95, about: 'How wide the row of lines spreads across the effect.' },
    length: { default: 1.5, min: 0.85, max: 1.75, about: 'How far the ice lines reach down from their tops.' },
    width: { default: 0.1, min: 0.055, max: 0.18, about: 'Thickness of an ice line in effect units.' },
    stagger: { default: 0.28, min: 0, max: 0.5, about: 'Spread of the lines\' melt start times; 0 melts every line at once.' },
    roughness: { default: 0.6, min: 0, max: 1, about: 'How jagged and crooked the lines are; 0 for straight lines.' },
    drips: { default: 16, min: 0, max: 34, about: 'Droplets shed during the melt, 0 for none.' },
    dripSize: { default: 0.055, min: 0.03, max: 0.085, about: 'Half-size of a falling droplet.' },
    glints: { default: 10, min: 0, max: 22, about: 'Frost glints twinkling along the lines, 0 for none.' },
    mist: { default: 5, min: 0, max: 12, about: 'Cold vapour wisps rising as the ice melts, 0 for none.' },
  },
  variants: {
    quickThaw: {
      about: 'A fast, even melt with fat droplets and no glints or haze; pick it for a quick thaw.',
      speed: 1.35,
      params: { count: 5, span: 0.7, stagger: 0.06, roughness: 0.35, drips: 30, dripSize: 0.075, glints: 0, mist: 0 },
      parts: { glints: { off: true }, mist: { off: true } },
      colors: ['#9ff0ff', '#4a8ad8', '#ffffff'],
    },
    heavyFrost: {
      about: 'A dense, thick curtain of tall lines covered in frost glints and cold haze; pick it for deep frost.',
      params: { count: 8, span: 0.93, length: 1.72, width: 0.16, stagger: 0.44, roughness: 1, drips: 6, dripSize: 0.05, glints: 20, mist: 10 },
      density: 1.3,
      colors: ['#cdeeff', '#3a6fc4', '#8fe8ff', '#f4fcff'],
    },
    quietDrift: {
      about: 'A few short thin lines melting slowly with sparse glints and little water; pick it for a quiet ambient thaw.',
      speed: 0.8,
      params: { count: 4, span: 0.68, length: 1.4, width: 0.11, stagger: 0.4, roughness: 0.3, drips: 4, dripSize: 0.036, glints: 10, mist: 2 },
      parts: { mist: { off: true } },
      colors: ['#2f7fc4', '#1c3f70', '#7fe0ff', '#f2fbff'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
