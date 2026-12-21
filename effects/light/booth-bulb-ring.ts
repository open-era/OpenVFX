import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bulbHousing, bulbRing, floorLight } from '../../shapes/booth-bulb-ring.ts';

type Controls =
  | 'count'
  | 'radius'
  | 'bulbSize'
  | 'rimWidth'
  | 'pulseRate'
  | 'chase'
  | 'flare'
  | 'sparks'
  | 'spill';

// Two seconds: exact whole drawings in toon (15 fps) and pixel (12 fps), and whole cheer beats per loop.
const PERIOD = 2;
const RELEASE = 0.65;
// The shape quad reaches this many bulb radii past the ring radius so a flaring bulb halo never clips.
const FRAME_PAD = 3.12;
const SPARK_CLUSTERS = 6;

/** Shared builder so the full and reduced-motion versions keep the same parts, colours and sound. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, radius, bulbSize, rimWidth, pulseRate, chase, flare, sparks, spill } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(6, Math.round(count));
  const R = radius * (0.9 + 0.1 * k);
  const beats = calm ? 1 : Math.max(1, Math.min(4, Math.round(pulseRate)));
  const crests = calm ? 0 : Math.max(0, Math.min(3, Math.round(chase)));
  const depth = clamp01(flare * (calm ? 0.72 : 1));
  // Keep neighbouring bulbs apart on a small or crowded ring.
  const chord = 2 * R * Math.sin(Math.PI / n);
  const bulbR = Math.min(bulbSize * (0.85 + 0.15 * k), chord * 0.36);
  const frame = R + FRAME_PAD * bulbR;
  const ringR = R / frame;
  const bulbFrac = bulbR / frame;
  const bandFrac = rimWidth / frame;
  const turn = fx.rand.next() * TAU;
  const shift = fx.rand.next() * TAU;
  const phase = (u: number): number => u * beats;
  const beat = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * beats * u);
  const shrink = keys([0, 1], [0.14, 1.035], [0.68, 0], [1, 0]);
  const closeFast = keys([0, 1], [0.32, 0], [1, 0]);

  // 1. Warm light pool the ring throws onto the floor (and a host light over it), behind the hoop.
  const pool = R * spill * 1.15;
  fx.shape(floorLight, {
    name: 'floorGlow',
    space: 'ground',
    pos: [0, 0],
    size: pool,
    color: 'secondary',
    color2: 'primary',
    alpha: (u) => 0.52 + 0.44 * beat(u),
    glow: soft ? 0.7 : 0.25,
    p: { beat, level: soft ? 0.82 : 1 },
    close: { size: shrink, alpha: keys([0, 1], [0.58, 1], [0.74, 0], [1, 0]) },
  });
  fx.light({
    name: 'floorGlow',
    color: 'primary',
    radius: R * 2.6,
    intensity: (u) => (0.35 + 0.7 * beat(u)) * (0.75 + 0.25 * k),
    close: { alpha: keys([0, 1], [0.58, 1], [0.78, 0], [1, 0]) },
  });

  // 2. Marquee housing hoop standing on the floor behind the bulbs, with a travelling trim glint.
  fx.shape(bulbHousing, {
    name: 'housing',
    pos: [0, R],
    size: frame,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.45 : 0.2,
    p: { count: n, ringR, bulb: bulbFrac, band: bandFrac, turn, phase, chase: crests, shift, glow: 0.75 },
    close: { size: shrink },
  });

  // 3. The fixed ring of booth bulbs: each one swells and whitens as a cheer crest sweeps past it.
  fx.shape(bulbRing, {
    name: 'bulbs',
    pos: [0, R],
    size: frame,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.9 : 0.45,
    p: { count: n, ringR, bulb: bulbFrac, turn, phase, chase: crests, flare: depth, shift, glow: 0.85 },
    close: { size: shrink },
  });

  // 4. Cheer sparkles popping off clusters of bulbs into the air, rising in 3D depth.
  const rate = sparks * fx.intensity * (calm ? 0.55 : 1);
  if (rate > 0) {
    const step = Math.max(1, Math.round(n / SPARK_CLUSTERS));
    const clusters = Math.min(SPARK_CLUSTERS, Math.ceil(n / step));
    const pitch = TAU / n;
    for (let c = 0; c < clusters; c += 1) {
      const a = turn + c * step * pitch;
      fx.field({
        name: 'sparks',
        sprite: 'spark',
        rate: rate / clusters,
        life: [0.25, 0.5],
        from3d: { shape: 'sphere', at: [Math.cos(a) * R, R + Math.sin(a) * R, 0.04], r: bulbR * 1.05 },
        speed: [0.5 * k, 1.5 * k],
        gravity: -1.3 * k,
        drag: 1.4,
        flow: { strength: 0.2 * k, scale: 0.8, scroll: 2, z: 0.24 },
        size: [0.06, 0.13],
        aspect: [1.4, 2.6],
        sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.72], [1, 0]),
        alphaOver: keys([0, 0], [0.14, 1], [0.66, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: 0.85,
        close: { size: closeFast },
      });
    }
  }

  fx.sound('sparkle', { loop: true, volume: 0.2, pitch: 1.05 });
  fx.sound('chime', { at: 0, volume: 0.3, pitch: 0.92 });
}

export default defineEffect({
  id: 'light.booth-bulb-ring',
  title: 'Cheering booth bulb ring',
  category: 'light',
  use: 'Place on a booth or stall opening to light a fixed ring of marquee bulbs that pulses in waves while a crowd cheers.',
  find: {
    en: ['cheers pulse booth ring lights', 'cheering booth bulb ring', 'pulsing marquee bulb ring', 'carnival booth ring lights', 'crowd cheer light ring'],
    zh: ['欢呼脉冲灯环', '摊位灯泡光环', '欢呼灯牌圆环', '固定灯泡环'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  extentMax: 4.7,
  center: [0, 1.35],
  kind: 'lamprow',
  objects: [],
  elemental: true,
  params: {
    count: { default: 14, min: 8, max: 22, about: 'Number of fixed bulbs around the booth ring, rounded to a whole number.' },
    radius: { default: 1.55, min: 1.05, max: 2.2, about: 'Radius of the bulb ring from its centre, in units.' },
    bulbSize: { default: 0.17, min: 0.1, max: 0.24, about: 'Radius of each bulb before its cheer flare, in units.' },
    rimWidth: { default: 0.11, min: 0.06, max: 0.18, about: 'Half-width of the marquee housing band behind the bulbs, in units.' },
    pulseRate: { default: 2, min: 1, max: 4, about: 'Cheer beats per loop cycle, rounded to a whole number.' },
    chase: { default: 1, min: 0, max: 3, about: 'Bright crests travelling around the ring each cycle; 0 pulses every bulb together.' },
    flare: { default: 0.78, min: 0.25, max: 1, about: 'How strongly each bulb swells and whitens on its cheer beat.' },
    sparks: { default: 42, min: 0, max: 90, about: 'Cheer sparkles popping off the bulbs per second; 0 for none.' },
    spill: { default: 0.65, min: 0.4, max: 1.3, about: 'Size of the warm light pool the ring throws on the floor.' },
  },
  variants: {
    marquee: {
      about: 'One bright crest races around the ring on a faster beat with a busier spray of sparkles.',
      params: { pulseRate: 3, chase: 1, flare: 0.95, sparks: 60 },
      speed: 1.15,
    },
    unison: {
      about: 'Every bulb swells together on one broad warm beat with only a few stray sparkles.',
      colors: ['#ffb347', '#b84a1f', '#ffe28a', '#fff7e2'],
      params: { chase: 0, pulseRate: 2, flare: 1, bulbSize: 0.21, sparks: 10, rimWidth: 0.14 },
    },
    crowd: {
      about: 'A dense ring of small pink bulbs carries two crests with a heavy shower of cheer sparkles.',
      colors: ['#ff4fb0', '#8d2bd8', '#ffb4ec', '#fff3fb'],
      params: { count: 22, bulbSize: 0.11, rimWidth: 0.075, chase: 2, pulseRate: 2, flare: 0.7, sparks: 82 },
      speed: 1.05,
    },
    mini: {
      about: 'A small cozy booth ring breathes slowly with a compact floor pool and a light sprinkle of sparks.',
      params: { radius: 1.1, count: 10, bulbSize: 0.145, pulseRate: 1, chase: 1, sparks: 12, spill: 0.55 },
      speed: 0.85,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
