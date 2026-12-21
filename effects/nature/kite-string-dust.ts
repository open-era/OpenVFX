import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param =
  | 'span' | 'height' | 'slack' | 'shake' | 'tremor' | 'count' | 'scatter' | 'grain' | 'cloud' | 'gauge';

const DURATION = 1.6;
// Seconds for the sagging line to snap taut, and how fast the ringing dies away.
const TIGHT = 0.16;
const DECAY = 1.9;

function kiteString(fx: Fx<Param>, calm: boolean): void {
  const { span, height, slack, shake, tremor, count, scatter, grain, cloud, gauge } = fx.p as Record<Param, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const half = span / 2;
  const ringSpeed = calm ? 0.62 : 1;
  const ringAmp = calm ? 0.34 : 1;
  const width = 1.32 * gauge * k * Math.max(1, Math.sqrt(fx.look.chunk));
  const turns = Math.max(3, Math.round(span / (gauge * 2.4)));
  const phase0 = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.18, 0.18);
  // The cord line, pinned at both ends: a sag that snaps taut, then a ringing wave with nodes at the two posts.
  const wave = (s: number, t: number): number => {
    const bow = 4 * s * (1 - s);
    const taut = ease.outCubic(Math.min(1, t / TIGHT));
    const rest = -slack * bow * (1 - taut);
    const env = Math.exp(-DECAY * t) * (1 - Math.exp(-t * 90));
    const ph = TAU * tremor * (calm ? 0.62 : 1) * t + phase0;
    const m1 = Math.sin(Math.PI * s);
    const m2 = Math.sin(2 * Math.PI * s);
    const ring = m1 * (Math.sin(ph) + 0.42 * Math.sin(1.57 * ph - 2.6 * s + 0.5 + lean))
      + 0.34 * m2 * Math.sin(1.72 * ph + 0.8);
    return rest + shake * ringAmp * env * ring;
  };
  const cordAt = (s: number, t: number): Vec2 => [(s - 0.5) * span, height + wave(s, t)];
  const vanish = keys([0, 1], [0.66, 1], [0.78, 0.35], [0.86, 0]);
  const shut = keys([0, 0], [0.76, 0], [0.86, 1]);
  const ends = { head: (u: number) => 1 - 0.5 * shut(u), tail: (u: number) => 0.5 * shut(u) };

  // ---- the two fixed anchor posts, standing on the ground at each end of the line
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'posts', geometry: 'column', count: 1, dur: DURATION,
      pos: [side * half, 0, 0], size: height,
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'primary',
      rim: 0.32, emissive: 0.02,
      erode: keys([0, 0], [0.7, 0], [0.86, 1]),
      fallback: {
        shape: disc, spec: {
          dur: DURATION, pos: [side * half, height * 0.5],
          size: [Math.max(0.045, height * 0.11), height * 0.5],
          color: 'secondary', color2: 'primary', glow: 0,
          alpha: keys([0, 1], [0.74, 1], [0.93, 0]),
          p: { radius: 0.85, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  // ---- the twisted kite line itself, stretched between the two fixed ends
  fx.ribbon({
    name: 'cord', dur: DURATION, segments: 56, ...ends,
    path: (s, u) => cordAt(s, u * DURATION),
    color: 'secondary', width: u => width * vanish(u), taper: () => 1, glow: 0,
  });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'cord', dur: DURATION, segments: 96, ...ends, color: side > 0 ? 'primary' : 'accent', glow: 0,
      path: (s, u) => {
        const [x, y] = cordAt(s, u * DURATION);
        const sway = side * 0.22 * width * vanish(u) * Math.sin(TAU * turns * s + (side > 0 ? 0 : Math.PI));
        return [x, y + sway];
      },
      width: u => 0.49 * width * vanish(u),
      taper: s => 0.66 + 0.34 * side * Math.cos(TAU * turns * s),
    });
  }

  // ---- dust shaken off the line in the air: a spatial box along the cord, falling under gravity
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.05, emit: 0.6,
    count: Math.max(1, Math.round(count * n)),
    life: [0.42, 0.74],
    from3d: { shape: 'box', w: span * 0.9, h: 0.07, d: 0.2, at: [0, height, 0] },
    dir: -Math.PI / 2, spread: calm ? 1.5 : 2.2,
    speed: [0.22, calm ? 0.66 : 1.25],
    gravity: 4.4, drag: 1.1,
    tilt: 0.18, gravityZ: 0, dragZ: 1.1,
    size: [grain * 0.7, grain * 1.55],
    aspect: [0.78, 1.45], rot: [0, TAU], spin: [-5, 5],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: 0.28,
  });

  // ---- finer motes drifting around the line and catching the light
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.02, emit: 0.35,
    count: Math.max(1, Math.round(46 * n)),
    life: [0.6, 1.1],
    from3d: { shape: 'box', w: span * 0.85, h: 0.5, d: 0.7, at: [0, height * 0.85, 0] },
    dir: Math.PI / 2, spread: 1.5,
    speed: [0.05, 0.28],
    gravity: -0.18, drag: 1.4,
    tilt: 0.32, gravityZ: 0, dragZ: 1.4,
    flow: { strength: 0.16, scale: 0.6, scroll: 1.1, z: 0.12 },
    size: [Math.max(0.034, grain * 0.5), Math.max(0.058, grain * 0.95)],
    sizeOver: keys([0, 0.2], [0.25, 1], [0.7, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 0.9], [0.7, 0.6], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  // ---- the kite launch: a ring of dust scattered outward over the ground
  fx.shape(ring, {
    name: 'groundDust', space: 'ground', at: 0.12, dur: 0.98,
    size: u => scatter * (0.55 + 0.65 * ease.outCubic(u)),
    color: 'primary', color2: 'accent',
    alpha: keys([0, 0], [0.07, 1], [0.58, 0.85], [1, 0]),
    glow: soft ? 0.12 : 0,
    p: {
      radius: keys([0, 0.22], [1, 0.94]),
      width: keys([0, 0], [0.08, 0.05], [0.55, 0.03], [1, 0]),
    },
  });
  // Low puffs rolling outward on the floor, keeping to the ground plane.
  fx.sprites({
    name: 'groundDust', space: 'ground', sprite: 'puff', at: 0.12, emit: 0.2,
    count: Math.max(1, Math.round(cloud * n)),
    life: [0.62, 0.96],
    from: { shape: 'ring', r: scatter * 0.18 },
    speed: [scatter * (calm ? 0.3 : 0.62) * ringSpeed, scatter * (calm ? 0.52 : 1.12) * ringSpeed],
    drag: 1.45,
    size: [grain * 0.9, grain * 2.0],
    sizeOver: keys([0, 0.22], [0.3, 1], [0.72, 1.12], [1, 0]),
    alphaOver: keys([0, 0], [0.13, 0.85], [0.6, 0.55], [1, 0]),
    rot: [0, TAU], spin: [-1.2, 1.2],
    color: ['primary', 'secondary', 'accent'], glow: 0,
  });
  // The launch cloud itself: low billows lifted off the floor with real depth.
  fx.sprites({
    name: 'groundDust', sprite: 'puff', at: 0.12, emit: 0.22,
    count: Math.max(1, Math.round(cloud * 0.6 * n)),
    life: [0.55, 0.88],
    from: { shape: 'disc', r: scatter * 0.3 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.16, 0], r: scatter * 0.3 }, tilt: 0.4, dragZ: 1.6 },
    dir: Math.PI / 2, spread: calm ? 0.75 : 1.7,
    speed: [scatter * 0.14, scatter * (calm ? 0.32 : 0.58)],
    gravity: -0.4, drag: 2.2,
    size: [grain * 1.1, grain * 2.3],
    sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 1.1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.82], [0.55, 0.5], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: 0,
  });

  fx.sound('whoosh', { at: 0.01, volume: 0.44, pitch: 1.45 });
  fx.sound('hiss', { at: 0.12, volume: 0.22, pitch: 1.25 });
  fx.feel({ at: 0.02, shake: 0.06 });
}

export default defineEffect({
  id: 'nature.kite-string-dust',
  title: 'Kite string shedding dust',
  category: 'nature',
  use: 'Place under the middle of a kite line stretched between two fixed tie points as the launch snaps it taut, makes it ring and scatters dust across the ground.',
  find: {
    en: ['sliding kite string sheds dust', 'kite string shaking loose dust', 'plucked kite line', 'kite launch dust ring', 'fixed end cord vibration', 'dust off a twanging string'],
    zh: ['风筝线抖落灰尘', '风筝线绷紧震动', '风筝起飞扬尘', '绳子两端固定抖动', '线绳抖落尘土'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  center: [0, 0.55],
  extentMax: 2.65,
  kind: 'cord',
  objects: ['cord', 'posts'],
  params: {
    span: { default: 3.2, min: 2.2, max: 4.2, about: 'Distance between the two fixed anchor posts.' },
    height: { default: 1, min: 0.7, max: 1.35, about: 'Height of the fixed ends above the ground.' },
    slack: { default: 0.2, min: 0.04, max: 0.4, about: 'How far the middle of the line sags before it snaps taut.' },
    shake: { default: 0.42, min: 0.18, max: 0.6, about: 'Height of the first ringing wave.' },
    tremor: { default: 5.2, min: 3.6, max: 7.6, about: 'Shakes per second before the line settles.' },
    count: { default: 88, min: 40, max: 160, about: 'Dust grains shaken off the line.' },
    scatter: { default: 1.45, min: 0.8, max: 2.2, about: 'Reach of the dust ring scattered on the ground.' },
    grain: { default: 0.075, min: 0.05, max: 0.115, about: 'Size of each dust puff and grain.' },
    cloud: { default: 10, min: 3, max: 24, about: 'Puffs of dust in the launch cloud and its floor ring.' },
    gauge: { default: 0.095, min: 0.065, max: 0.13, about: 'Thickness of the twisted kite string.' },
  },
  variants: {
    breezy: {
      about: 'A breezy field launch: a longer line, a wider dust ring and more puffs rolling out.',
      colors: ['#e8c07a', '#8a5a32', '#fff0c4'], params: { span: 3.8, scatter: 1.8, slack: 0.26, shake: 0.46, cloud: 16 },
    },
    mini: {
      about: 'A short low toy kite line for small scenes, with a tight ring of dust.',
      scale: 0.62, params: { span: 2.4, height: 0.75, scatter: 0.95, cloud: 6, count: 55, grain: 0.06 },
    },
    gusty: {
      about: 'A hard gust whips the line fast and throws a thick cloud of dust downwind.',
      params: { shake: 0.58, tremor: 7.4, count: 150, cloud: 22, scatter: 2.05 }, wind: 5,
    },
    staked: {
      about: 'A slack, heavy line settling slowly with a soft low ring of dust.',
      speed: 0.8, colors: ['#9fc3d8', '#40566b', '#e6f4ff'], params: { slack: 0.38, shake: 0.24, cloud: 14, grain: 0.1 },
    },
  },
  build(fx) { kiteString(fx, false); },
  reduced(fx) { kiteString(fx, true); },
});
