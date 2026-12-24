import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { dashedBird } from '../../shapes/dashed-bird-trail.ts';

type Param =
  | 'dashes'
  | 'duty'
  | 'trailLength'
  | 'width'
  | 'span'
  | 'arc'
  | 'depth'
  | 'birdSize'
  | 'flapRate'
  | 'motes';

/** Total play length in seconds; the last dash has faded out before it ends. */
const DURATION = 2.3;
/** Seconds the bird takes to cross from one end of its flight arc to the other. */
const FLIGHT = 1.15;

function fly(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  // Fade ribbons by alpha only in soft styles; flat themes fade them by width so no ghost remains.
  const fadeByAlpha = soft && !flat;
  const k = Math.sqrt(fx.intensity);

  const span = p.span;
  const arc = p.arc;
  const depth = p.depth;
  const width = p.width * k * (flat ? 1 + 0.12 * (fx.look.chunk - 1) : 1);

  // Seed-chosen flight shape and wingbeat phase, so every play is its own take.
  const arcMul = fx.rand.range(0.9, 1.1);
  const riseTilt = fx.rand.range(-0.1, 0.1);
  const depthLean = fx.rand.range(-0.14, 0.14) * depth;
  const flapPhase = fx.rand.range(0, TAU);
  const calmArc = calm ? 0.86 : 1;
  const calmDepth = calm ? 0.84 : 1;

  // The bird flies a 3D arc: across x, arching up in y and sweeping toward the viewer in z.
  const posAt = (t: number): Vec3 => {
    const c = clamp01(t);
    const x = span * (2 * c - 1);
    const y = arc * arcMul * calmArc * Math.sin(Math.PI * c) + riseTilt * arc * (c - 0.5);
    const z = depth * calmDepth * ((c - 0.5) + 0.35 * Math.sin(Math.PI * c)) + depthLean;
    return [x, y, z];
  };
  const headingAt = (t: number): number => {
    const a = posAt(Math.max(0, t - 0.02));
    const b = posAt(Math.min(1, t + 0.02));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  // ---- 1. Fading dashes (`dashes`): short ribbon segments laid along the flight curve in space.
  // Each dash is written as the bird crosses it, then lingers behind the bird and fades away.
  const nDashes = Math.min(24, Math.max(1, Math.round(p.dashes * fx.intensity)));
  const duty = Math.max(0.2, Math.min(0.85, p.duty));
  const trail = Math.max(0.2, p.trailLength);
  const start = 0.05;
  const end = 0.95;
  const slot = (end - start) / nDashes;
  for (let i = 0; i < nDashes; i += 1) {
    const slotStart = start + i * slot;
    const jitter = fx.rand.range(-0.16, 0.16) * slot * (1 - duty);
    const sA = Math.max(0.01, Math.min(0.97, slotStart + slot * (1 - duty) * 0.5 + jitter));
    const sB = Math.min(0.99, sA + slot * duty);
    const grow = Math.max(0.004, sB - sA);
    const uGrow = grow / (grow + trail);
    const layerDur = (grow + trail) * FLIGHT;
    const sizeMul = fx.rand.range(0.82, 1.15);
    const zPeel = fx.rand.range(-0.08, 0.08) * depth;
    // Nearer parts of the depth sweep read a little larger, as perspective would show them.
    const depthScale = 1 + 0.16 * posAt(sA + grow * 0.5)[2];
    const dashWidth = width * sizeMul * depthScale;

    fx.ribbon({
      name: 'dashes',
      at: sA * FLIGHT,
      dur: layerDur,
      segments: 6,
      path: (s): Vec3 => {
        const pt = posAt(sA + grow * s);
        return [pt[0], pt[1], pt[2] + zPeel];
      },
      head: (u) => clamp01(u / Math.max(1e-4, uGrow)),
      width: (u) => {
        if (u <= uGrow) return dashWidth;
        const f = clamp01((u - uGrow) / (1 - uGrow));
        return dashWidth * (1 - f * f);
      },
      taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.5),
      color: ['secondary', 'primary', 'accent'],
      alpha: fadeByAlpha
        ? (u) => {
            const f = u <= uGrow ? 0 : clamp01((u - uGrow) / (1 - uGrow));
            return 1 - 0.7 * f * f;
          }
        : 1,
      glow: soft ? 0.72 : 0,
    });
  }

  // ---- 2. Bright wake (`glow`): a thin luminous thread connecting the bird to the newest dashes.
  const wakeLen = Math.min(0.34, Math.max(0.12, trail * 0.3));
  const glowDur = Math.min(DURATION - 0.12, FLIGHT + 0.34);
  fx.ribbon({
    name: 'glow',
    dur: glowDur,
    segments: 26,
    path: (s, u): Vec3 => {
      const elapsed = u * glowDur;
      const progress = clamp01(elapsed / FLIGHT);
      const linger = clamp01((elapsed - FLIGHT) / Math.max(0.01, glowDur - FLIGHT));
      const head = Math.max(0.0005, progress);
      const tail = progress < 1
        ? Math.max(0, progress - wakeLen)
        : lerp(1 - wakeLen, 0.999, ease.inOut(linger));
      return posAt(lerp(tail, head, s));
    },
    width: (u) => {
      const elapsed = u * glowDur;
      const enter = ease.out(clamp01(elapsed / 0.09));
      const exit = elapsed > FLIGHT ? 1 - ease.in(clamp01((elapsed - FLIGHT) / Math.max(0.01, glowDur - FLIGHT))) : 1;
      return width * 0.5 * enter * exit;
    },
    taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.55),
    color: ['secondary', 'primary', 'core'],
    alpha: fadeByAlpha
      ? (u) => {
          const f = clamp01((u * glowDur - FLIGHT) / Math.max(0.01, glowDur - FLIGHT));
          return 1 - 0.8 * f * f;
        }
      : 1,
    glow: soft ? 0.8 : 0,
  });

  // ---- 3. Loose motes (`motes`) drifting down from the fading trail, spread through the flight's depth.
  const moteTotal = Math.max(0, Math.round(p.motes * fx.intensity));
  if (moteTotal > 0) {
    const moteScale = (pixel ? 0.82 : 1) * k;
    const laneZ = (x: number): number => {
      const t = clamp01((x + span) / (2 * span));
      return depth * calmDepth * ((t - 0.5) + 0.35 * Math.sin(Math.PI * t)) + depthLean;
    };
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.12,
      count: moteTotal,
      emit: FLIGHT * 0.82,
      life: [0.34, 0.62],
      from: { shape: 'box', w: span * 1.35, h: Math.max(0.16, arc * 0.72), at: [0, arc * 0.55 + 0.03] },
      dir: Math.PI * 0.92,
      spread: 2.1,
      speed: [0.05, 0.24],
      gravity: 0.85,
      drag: 1.5,
      wobble: { amp: 0.06, freq: 2.4 },
      size: [0.06 * moteScale, 0.125 * moteScale],
      sizeOver: keys([0, 0.1], [0.24, 1], [0.7, 0.62], [0.86, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.6], [0.86, 0]),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.9,
      glow: soft ? 0.8 : 0,
      depthOffset: (q) => laneZ(q.x) + (q.r[3] - 0.5) * depth * 0.4,
    });
  }

  // ---- 4. Flapping bird (`bird`, object part) riding the head of the flight path.
  const appear = flat
    ? keys([0, 0], [0.1, 1], [0.84, 1], [0.97, 0], [1, 0])
    : keys([0, 0], [0.08, 1], [0.86, 1], [0.98, 0], [1, 0]);
  fx.shape(dashedBird, {
    name: 'bird',
    dur: FLIGHT,
    pos: (u) => posAt(u),
    rot: (u) => headingAt(u),
    size: (u) => 1.02 * p.birdSize * k * (flat ? 1 + 0.06 * (fx.look.chunk - 1) : 1) * appear(u) * (1 + 0.16 * posAt(u)[2]),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: fadeByAlpha ? keys([0, 0], [0.07, 1], [0.88, 1], [0.99, 0]) : 1,
    glow: soft ? 0.2 : 0,
    p: {
      flap: (u) => (calm ? 0.34 : 0.95) * Math.sin(TAU * p.flapRate * u + flapPhase),
    },
  });

  // ---- Sounds: airy crossing whoosh and a light sparkle as the dashes settle.
  fx.sound('whoosh', { at: 0.05, volume: 0.34, pitch: 1.26 });
  fx.sound('sparkle', { at: 0.46, volume: 0.2, pitch: 1.34 });
}

export default defineEffect({
  id: 'trail.dashed-bird-trail',
  title: 'Fading dashed bird trail',
  category: 'trail',
  kind: 'trail',
  objects: ['bird'],
  use: 'Play behind a lone bird gliding across the scene to leave a fading dashed wake in the air.',
  find: {
    en: [
      'fading dashed bird trail',
      'bird leaving dashed trail',
      'flying bird dashed wake',
      'dashed flight trail',
      'fading bird trail',
      'bird with broken ribbon trail',
      'dashed sky trail',
      'bird wake dashes',
    ],
    zh: ['飞鸟渐隐虚线拖尾', '飞鸟虚线尾迹', '飞鸟渐隐拖尾', '鸟飞过留下虚线', '渐隐虚线鸟踪'],
  },
  events: ['dash', 'spawn'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  center: [0, 0.45],
  extent: 2.8,
  extentMax: 3.6,
  params: {
    dashes: { default: 7, min: 4, max: 10, about: 'Number of dashes left behind the bird along its flight trail.' },
    duty: { default: 0.66, min: 0.34, max: 0.88, about: 'Share of each dash interval filled with trail, from short ticks to long strokes.' },
    trailLength: { default: 0.68, min: 0.3, max: 0.86, about: 'Share of the flight path the trail lingers behind the bird before it fades.' },
    width: { default: 0.32, min: 0.18, max: 0.44, about: 'Thickness of the fading dashes and the bright wake, in units.' },
    span: { default: 2.0, min: 1.3, max: 2.5, about: 'Horizontal half-span of the bird flight arc, in units.' },
    arc: { default: 1.05, min: 0.15, max: 1.6, about: 'Height of the flight arch above the ends of the path, in units.' },
    depth: { default: 1.0, min: 0.2, max: 1.4, about: 'Depth the bird and its trail sweep through, in units.' },
    birdSize: { default: 1.0, min: 0.65, max: 1.35, about: 'Size of the flying bird relative to the default.' },
    flapRate: { default: 3.4, min: 1.5, max: 6, about: 'Wingbeats the bird makes while crossing the scene.' },
    motes: { default: 14, min: 0, max: 24, about: 'Loose motes drifting off the fading trail; 0 for none.' },
  },
  variants: {
    silverGlide: {
      about: 'A slow pale-blue glider leaving long, thin silver dashes with no drifting motes.',
      colors: ['#cfe6ff', '#4f74ad', '#eaf6ff', '#ffffff'],
      speed: 0.82,
      params: { trailLength: 0.82, duty: 0.5, dashes: 8, width: 0.26, arc: 0.8, motes: 0, birdSize: 1.05 },
      parts: { motes: { off: true } },
    },
    emberDart: {
      about: 'A swift fiery bird carving a steep high arc with bright additive embers trailing off its dashes.',
      colors: ['#ff8a2a', '#a81f1c', '#ffe36b', '#fff3c9'],
      speed: 1.22,
      glow: 1.2,
      params: { dashes: 9, duty: 0.72, width: 0.34, arc: 1.45, trailLength: 0.7, motes: 20, birdSize: 1.18, flapRate: 4.6 },
      parts: { dashes: { blend: 'add' }, motes: { blend: 'add' } },
    },
    shortHop: {
      about: 'A compact quick hop leaving a few broad green dashes close to the ground.',
      colors: ['#41e08a', '#1c6e4c', '#d9ff9c', '#f4fff0'],
      speed: 1.3,
      params: { span: 1.5, arc: 0.35, depth: 0.45, trailLength: 0.42, dashes: 4, duty: 0.82, width: 0.36, motes: 8, birdSize: 1.05, flapRate: 5.4 },
    },
    ghostWake: {
      about: 'Only the long violet dashed wake lingers where a bird has already passed, with violet motes.',
      colors: ['#b49cff', '#5a34c0', '#86f4ff', '#f6eeff'],
      speed: 0.92,
      glow: 1.1,
      params: { trailLength: 0.86, dashes: 7, duty: 0.86, width: 0.44, arc: 1.05, span: 2.2, motes: 24 },
      parts: { bird: { off: true }, dashes: { size: 1.2 }, glow: { size: 1.6 }, motes: { size: 1.4 } },
    },
  },
  build(fx) {
    fly(fx, false);
  },
  reduced(fx) {
    fly(fx, true);
  },
});
