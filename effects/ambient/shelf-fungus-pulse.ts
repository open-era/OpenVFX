import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shelfBark, shelfFan, shelfPulse } from '../../shapes/shelf-fungus-pulse.ts';

type Params = 'count' | 'radius' | 'depth' | 'height' | 'open' | 'pulseRate' | 'sweep' | 'glow' | 'spores';

const PERIOD = 3;
const RELEASE = 0.6;
/** World half-width of the trunk, matching the bark shader's widest point at the layer's default width. */
const TRUNK_HALF = 0.38;
/** Root of the fan in its quad, in quad half-widths from the layer centre. */
const ROOT_UV = 0.80;
/** Seconds the closing size curve takes to reach zero, as a share of the release. */
const closeCurve = keys([0, 1], [0.35, 0], [1, 0]);

/**
 * Shared builder for the full and reduced-motion plays: a bark trunk carrying alternating tiers of fan-shaped bracket
 * fungi, each lit by a pulse of light that swells from its root to its scalloped rim. In the calm build the pulse
 * breathes in place instead of sweeping across the colony, and the spores drift slower.
 */
function colony(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, depth, height, open, pulseRate, sweep, glow, spores } = fx.p;
  const n = Math.max(3, Math.round(count));
  const cycles = calm ? 1 : Math.max(1, Math.round(pulseRate));
  const k = Math.sqrt(fx.intensity);
  const phaseSeed = fx.rand.next() * TAU;
  const close = { size: closeCurve };

  /** Radial position of the pulse band over the loop clock u (cycle shares), wrapping seamlessly. */
  const pulseAt = (delay: number) => (u: number): number => {
    const t = ((u * cycles + delay) % 1 + 1) % 1;
    if (calm) return 0.5 - 0.28 * Math.cos(t * TAU);
    const travel = 0.66;
    if (t >= travel) return 1.5;
    return -0.04 + 1.54 * (t / travel);
  };

  fx.shape(shelfBark, {
    name: 'bark', size: [0.58 * k, 0.5 * height * k],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { phase: phaseSeed }, glow: 0, close,
  });

  const first = fx.rand.next() < 0.5 ? -1 : 1;
  for (let i = 0; i < n; i += 1) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const side = i % 2 === 0 ? first : -first;
    const R = radius * k * (1.02 - 0.20 * t) * (0.90 + 0.14 * fx.rand.next());
    const H = R * depth;
    const x = side * (TRUNK_HALF * 0.86 * k + ROOT_UV * R);
    const y = height * k * (-0.38 + 0.76 * t) + height * k * 0.018 * Math.sin(t * 7.4 + phaseSeed);
    const tilt = side * (0.03 + 0.10 * fx.rand.next());
    const rot = side > 0 ? tilt : Math.PI + tilt;
    const fanPhase = fx.rand.next() * TAU;
    const delay = calm ? 0.10 * t : sweep * t + fx.rand.range(-0.06, 0.06);
    const pulse = pulseAt(delay);

    fx.shape(shelfFan, {
      name: 'shelves', close, pos: [x, y], size: [R, H], rot,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.15,
      p: { open, phase: fanPhase, glow, pulse },
    });
    fx.shape(shelfPulse, {
      name: 'pulse', close, pos: [x, y], size: [R, H], rot,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
      p: { open, phase: fanPhase, glow, pos: pulse },
    });
  }

  const drift = calm ? 0.55 : 1;
  fx.sprites({
    name: 'spores', sprite: 'mote',
    rate: spores * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'box', at: [0, 0], w: (TRUNK_HALF * 2 + 2.4 * radius) * k, h: height * 0.82 * k },
    dir: Math.PI / 2, spread: 0.75,
    speed: [0.05 * drift, 0.22 * drift],
    gravity: -0.14 * drift,
    drag: 0.75,
    wobble: { amp: 0.07 * k, freq: 1.3 },
    size: [0.045 * k, 0.09 * k],
    sizeOver: (u: number) => 0.7 + 0.4 * u,
    alphaOver: (u: number) => {
      const a = u < 0.18 ? u / 0.18 : 1;
      const b = u > 0.6 ? (1 - u) / 0.4 : 1;
      return Math.max(0, Math.min(a, b));
    },
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close,
  });

  fx.sound('hum', { loop: true, volume: 0.18, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.shelf-fungus-pulse',
  title: 'Shelf fungus pulsing with light',
  category: 'ambient',
  use: 'Place on a tree trunk in a night forest or cave for tiers of fan-shaped bracket fungi whose glow pulses outward with light.',
  find: {
    en: [
      'shelf fungus pulsing with light',
      'glowing bracket fungi on a trunk',
      'bioluminescent shelf mushrooms',
      'fan-shaped fungi pulse of light',
      'luminous bracket fungus colony',
    ],
    zh: ['树上的扇形菌盖随光脉动', '发光的层孔菌', '夜光蘑菇脉动', '树干上的发光扇菌', '荧光菌盖光脉冲'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.48,
  extentMax: 2.06,
  kind: 'sweep',
  objects: ['bark', 'shelves'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of bracket fungi tiers growing up the trunk, rounded to whole tiers.' },
    radius: { default: 0.56, min: 0.4, max: 0.76, about: 'Half-length of the broadest fan in units.' },
    depth: { default: 0.66, min: 0.45, max: 0.85, about: 'Height of each fan relative to its radius.' },
    height: { default: 2.35, min: 1.7, max: 2.9, about: 'Height of the trunk covered by the colony in units.' },
    open: { default: 0.56, min: 0.4, max: 0.6, about: 'Angular opening of each fan in radians.' },
    pulseRate: { default: 2, min: 1, max: 4, about: 'Whole light pulses each fungus gives in one loop, rounded to whole pulses.' },
    sweep: { default: 0.55, min: 0, max: 1, about: 'How far the pulse lags from the lowest tier to the highest, as a share of one pulse cycle; 0 pulses all together.' },
    glow: { default: 1, min: 0.4, max: 1.6, about: 'Width of the luminous band and reach of its halo.' },
    spores: { default: 10, min: 4, max: 20, about: 'Luminous spores drifting up from the colony each second.' },
  },
  variants: {
    amber: {
      about: 'Warm honey-amber fans glow slowly in wide, thick shelves.',
      colors: ['#ffb347', '#8a3d1c', '#ffe9a8'],
      params: { count: 6, radius: 0.58, depth: 0.72, open: 0.58, pulseRate: 1, sweep: 0.35, glow: 1.25, spores: 12 },
      speed: 0.85,
    },
    teal: {
      about: 'Many small teal fans race with quick pulses up a tall trunk.',
      colors: ['#38f2d0', '#1c5f8f', '#c8fff2'],
      params: { count: 6, radius: 0.44, depth: 0.56, height: 2.55, open: 0.52, pulseRate: 4, sweep: 0.85, glow: 1.35, spores: 18 },
      speed: 1.15,
    },
    crimson: {
      about: 'A few deep crimson fans pulse heavily in a dense red glow.',
      colors: ['#ff4f6d', '#5a1638', '#ffc0d0'],
      params: { count: 4, radius: 0.64, depth: 0.74, height: 2.0, open: 0.6, pulseRate: 2, sweep: 0.25, glow: 1.5, spores: 16 },
      speed: 0.75,
    },
    moonlit: {
      about: 'Pale blue fans breathe one slow pulse at a time in the dark.',
      colors: ['#5aa8ff', '#223b7a', '#d0ecff'],
      params: { count: 4, radius: 0.5, depth: 0.62, height: 2.7, open: 0.46, pulseRate: 1, sweep: 0.15, glow: 0.7, spores: 6 },
      speed: 1.1,
    },
    stumpSwirl: {
      about: 'A short, thick stump in warm bark tones wrapped in big lime-green fans whose glow spirals up around it.',
      colors: { primary: '#9dff3a', secondary: '#1d6e33', accent: '#d6ff7a', core: '#eaffb5' },
      params: { count: 4, radius: 0.76, depth: 0.85, height: 1.7, open: 0.6, pulseRate: 1, sweep: 1, glow: 1.3, spores: 20 },
      stretch: [1.05, 0.95],
      parts: {
        bark: {
          colors: { primary: '#8a6a45', secondary: '#4a3320', accent: '#c8b48c' },
          stretch: [1.35, 0.85],
        },
      },
      speed: 0.9,
    },
  },
  build(fx) { colony(fx, false); },
  reduced(fx) { colony(fx, true); },
});
