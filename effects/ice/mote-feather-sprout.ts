import { bump, clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { moteFeathers } from '../../shapes/mote-feather.ts';

type Params = 'count' | 'motes' | 'moteSize' | 'featherSize' | 'spread' | 'sprout' | 'flutter' | 'rise' | 'down' | 'glints';

const DURATION = 2.6;
const UP = Math.PI / 2;
const smooth = (t: number): number => ease.smooth(clamp01(t));

function sprout(fx: Fx<Params>, calm: boolean): void {
  const { count, motes, moteSize, featherSize, spread, sprout: sproutTime, flutter, rise, down, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const phase = fx.rand.range(0, TAU);
  const swirl = fx.rand.sign();
  const n = Math.max(2, Math.round(count));
  const innerN = Math.max(2, Math.round(n * 0.55));
  const waveAmp = flutter * (calm ? 0.45 : 1);
  const waveRate = 1.1 + 0.85 * flutter;
  const birthSpan = Math.min(0.62, 0.3 + sproutTime * 0.42) * (calm ? 0.7 : 1);
  const pulse = bump(0.32);
  const driftStart = DURATION * 0.46;

  // Frame the quad around the content: effect origin sits at (0, 0) while the quad is centred on the bloom.
  const CY = 0.32;
  const rootMax = 0.52 * spread * k;
  const halfMax = 0.636 * featherSize * k;
  const radial = rootMax + 1.88 * halfMax * 1.1 + 0.1 * waveAmp * halfMax;
  const top = radial + rise * k;
  const R = Math.max(top - CY, radial + CY + 0.1, radial + 0.05) / 0.96;

  // ---- 1. Ice motes: soft glow motes and crisp crystal shards drifting up around the bloom.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0, count: Math.round(motes * 0.85 * fx.intensity),
    emit: 0.65, life: [0.7, 1.4],
    from: { shape: 'disc', r: spread * 0.75 * k },
    speed: [0.12 * k, 0.55 * k], drag: 1.7, gravity: -0.34 * k,
    wobble: { amp: 0.11 * k, freq: 1.7 },
    size: [0.09 * moteSize * k, 0.16 * moteSize * k],
    sizeOver: keys([0, 0.1], [0.18, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 0.95], [0.64, 0.82], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 1 : 0.22,
  });
  fx.sprites({
    name: 'motes', sprite: 'shard', at: 0.03, count: Math.round(motes * fx.intensity),
    emit: 0.6, life: [0.75, 1.5],
    from: { shape: 'disc', r: spread * 0.9 * k },
    speed: [0.12 * k, 0.55 * k], drag: 1.6, gravity: -0.4 * k,
    size: [0.07 * moteSize * k, 0.12 * moteSize * k], aspect: [1.5, 2.3],
    rot: [0, TAU], spin: calm ? 0 : [-1.2, 1.2],
    sizeOver: keys([0, 0.2], [0.14, 1], [0.72, 0.88], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.88], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.55 : 0.12,
  });
  // Bright ice motes pulsing among the feather roots just before the plumes unfurl.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.06, count: Math.round(count * 2.4 * fx.intensity),
    emit: birthSpan + 0.12, life: [0.45, 0.8],
    from: { shape: 'disc', r: spread * 0.5 * k },
    speed: [0.03 * k, 0.22 * k], drag: 2, gravity: -0.18 * k,
    size: [0.1 * moteSize * k, 0.17 * moteSize * k],
    sizeOver: keys([0, 0.1], [0.2, 1], [0.68, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 0.95], [0.62, 0.8], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: soft ? 1 : 0.2,
  });

  // ---- 2. Frost pulse: a cool halo behind the motes and a ring opening at the root of the bloom.
  if (soft) {
    fx.shape(glow, {
      name: 'frost', at: 0.02, dur: 1.1, size: spread * k * 1.35,
      color: 'primary', color2: 'secondary',
      alpha: keys([0, 0], [0.2, 0.36], [0.55, 0.2], [1, 0]), glow: 0.85,
      p: { radius: 1, power: 2 },
    });
  }
  fx.shape(ring, {
    name: 'frost', at: 0.04, dur: 0.95, size: spread * k * 1.85,
    color: 'primary', color2: 'accent', glow: soft ? 0.85 : 0.14,
    alpha: keys([0, 0.55], [0.12, 0.85], [0.5, 0.55], [0.85, 0.2], [1, 0]),
    p: { radius: ramp(0.12, 0.94, ease.outCubic), width: keys([0, 0.11], [0.4, 0.07], [1, 0.006]), bloom: 1 },
  });

  // ---- 3. Ice glints popping across the bloom while the feathers unfurl.
  if (glints >= 1) {
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.12, count: Math.round(glints * fx.intensity),
      emit: 1.05, life: [0.22, 0.44],
      from: { shape: 'disc', r: spread * 1.15 * k },
      speed: [0, 0.18 * k], drag: 2.5,
      size: [0.09 * k, 0.17 * k], sizeOver: pulse,
      rot: [0, Math.PI], spin: calm ? 0 : [-1.4, 1.4],
      color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0.22,
    });
  }

  // ---- 4. White feathers sprouting from the motes: inner crown and outer rosette in one batched shape.
  fx.shape(moteFeathers, {
    name: 'feathers', at: 0, dur: DURATION, pos: [0, CY], size: R,
    color: 'core', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.16 : 0,
    alpha: solid ? 1 : (u => smooth(((1 - u) * DURATION) / 0.42)),
    p: {
      outer: n,
      inner: innerN,
      root: rootMax / R,
      len: halfMax / R,
      sprout: sproutTime,
      riseUv: (rise * k) / R,
      windA: (0.5 * fx.look.wind) / R,
      liftA: (0.5 * (fx.look.lift - 0.3 * fx.look.gravity)) / R,
      phase,
      swirl,
      waveAmp,
      waveRate,
      birthSpan,
      calm: calm ? 1 : 0,
      shiftY: CY / R,
    },
  });

  // ---- 5. Shed down flakes drifting off the freshly opened plumes.
  if (down >= 1) {
    fx.sprites({
      name: 'down', sprite: 'petal', at: 0.24, count: Math.round(down * fx.intensity),
      emit: 0.95, life: [0.7, 1.15],
      from: { shape: 'disc', r: spread * 0.8 * k },
      dir: UP, spread: 2.7,
      speed: [0.35 * k, 1.15 * k], drag: 1.35, gravity: -0.55 * k,
      size: [0.08 * k, 0.15 * k], aspect: [1.5, 2.2],
      rot: [0, TAU], spin: calm ? 0 : [-1.6, 1.6],
      wobble: { amp: 0.17 * k, freq: 1.6 },
      sizeOver: keys([0, 0.12], [0.15, 1], [0.72, 0.92], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.95], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.7 : 0.14,
    });
  }

  fx.feel({ at: 0.1, shake: calm ? 0.02 : 0.06 });
  fx.sound('sparkle', { at: 0.04, volume: 0.32, pitch: 1.28 });
  fx.sound('rise', { at: 0.24, volume: 0.28, pitch: 1.18 });
  fx.sound('chime', { at: driftStart, volume: 0.2, pitch: 1.42 });
}

export default defineEffect({
  id: 'ice.mote-feather-sprout',
  title: 'Ice motes sprouting feathers',
  category: 'ice',
  kind: 'growth',
  objects: [],
  use: 'Play at a point where drifting ice motes bloom into a rosette of white feathers that unfurl and lift away.',
  find: {
    en: ['ice motes sprouting white feathers', 'frost motes bloom into feathers', 'white feathers unfurl from ice', 'icy plume bloom', 'cold motes turning to down'],
    zh: ['冰尘长出白羽毛', '冰晶粒子绽出白羽', '冰雾中生出白羽', '白羽毛从冰尘萌发'],
  },
  events: ['spell.cast', 'pickup.item', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.5,
  center: [0, 0.32],
  elemental: true,
  params: {
    count: { default: 7, min: 4, max: 11, about: 'Number of large white feathers in the outer rosette.' },
    motes: { default: 26, min: 10, max: 44, about: 'Number of ice motes drifting around the bloom.' },
    moteSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of each ice mote relative to its resting size.' },
    featherSize: { default: 1, min: 0.72, max: 1.32, about: 'Length of each feather relative to its resting length.' },
    spread: { default: 1, min: 0.65, max: 1.35, about: 'Radius of the bloom the feather roots and motes spread over.' },
    sprout: { default: 0.55, min: 0.35, max: 0.85, about: 'Seconds each feather takes to extend and unfurl.' },
    flutter: { default: 1, min: 0.2, max: 1.8, about: 'How far and how quickly the feathers wave as they drift.' },
    rise: { default: 0.85, min: 0.2, max: 1.1, about: 'Height in units the feathers lift as they fade.' },
    down: { default: 20, min: 0, max: 32, about: 'Shed down flakes floating off the plumes, 0 for none.' },
    glints: { default: 14, min: 0, max: 26, about: 'Ice glints twinkling over the bloom, 0 for none.' },
  },
  variants: {
    swanDown: {
      about: 'Fewer, broader pearl feathers drift up slowly on soft down without a frost ring.',
      colors: ['#d6ecff', '#7fa9e6', '#f6fcff', '#ffffff'], speed: 0.82,
      parts: { frost: { off: true } },
      params: { count: 5, featherSize: 1.28, spread: 1.12, flutter: 0.7, sprout: 0.72, rise: 1, down: 24, motes: 18 },
    },
    frostburst: {
      about: 'A quick burst of many sharp ice feathers with dense frost sparkles and glints.',
      colors: ['#9fe9ff', '#3f7fd8', '#e6f7ff', '#ffffff'], speed: 1.3,
      params: { count: 11, featherSize: 0.88, spread: 1.28, flutter: 1.5, sprout: 0.38, rise: 0.55, glints: 26, motes: 40, moteSize: 1.25 },
    },
    emberPlume: {
      about: 'Warm ember-coloured feathers with large glowing motes and no drifting down.',
      colors: ['#ff8a3a', '#a8322d', '#ffd27a', '#fff4d8'],
      params: { count: 6, featherSize: 1.15, spread: 0.9, flutter: 1.15, rise: 1.05, down: 0, motes: 34, moteSize: 1.35, glints: 20 },
    },
  },
  build: fx => sprout(fx, false),
  reduced: fx => sprout(fx, true),
});
