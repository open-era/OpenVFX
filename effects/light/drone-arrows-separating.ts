import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { droneFrame, droneLamp, flyingArrow } from '../../shapes/drone-arrows-separating.ts';

type Params =
  | 'arrowCount'
  | 'reach'
  | 'arrowSize'
  | 'arc'
  | 'hold'
  | 'swirl'
  | 'trailLength'
  | 'trailWidth'
  | 'pulses'
  | 'sparks';

type Lane = {
  angle: number;
  reach: number;
  size: number;
  bend: number;
  roles: readonly [Role, Role, Role];
};

const DURATION = 1.9;
const SPLIT_END = 0.84;
const END_START = 0.87;
const END_ZERO = 0.985;
const HOLD_SCALE = 0.74;
const TRIPLES: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'accent', 'core'],
  ['secondary', 'primary', 'accent'],
  ['accent', 'secondary', 'core'],
  ['core', 'primary', 'secondary'],
  ['primary', 'secondary', 'accent'],
];
const FALLBACK_TRIPLE: readonly [Role, Role, Role] = ['primary', 'accent', 'core'];

function make(fx: Fx<Params>, calm: boolean): void {
  const { arrowCount, reach: reachParam, arrowSize: arrowParam, arc, hold, swirl: swirlParam, trailLength, trailWidth, pulses, sparks } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const count = Math.min(10, Math.max(2, Math.round(arrowCount * fx.intensity)));
  const reachBase = reachParam * k;
  const arrowBase = arrowParam * k;
  const trailW = trailWidth * k;
  const t0 = clamp01(hold / DURATION);
  const splitEnd = calm ? 0.88 : SPLIT_END;
  const endStart = calm ? 0.90 : END_START;
  const endZero = END_ZERO;
  const base = fx.rand.next() * TAU;
  const pulseCount = Math.max(1, Math.round(pulses));
  const swirl = swirlParam * (calm ? 0.6 : 1);
  const r0 = 0.45 * k + arrowBase * 0.92 * HOLD_SCALE;

  const blinkAt = (u: number): number => {
    if (calm) return 0.8;
    if (u >= t0) return 1;
    const phase = clamp01(u / t0);
    return 0.46 + 0.54 * (0.5 + 0.5 * Math.cos(TAU * pulseCount * phase));
  };

  const lanes: Lane[] = Array.from({ length: count }, (_, i) => {
    const full = arc > 0.985;
    const frac = count === 1 ? 0 : full ? i / count : i / (count - 1) - 0.5;
    return {
      angle: base + frac * arc * TAU + (fx.rand.next() - 0.5) * 0.14,
      reach: reachBase * (0.9 + 0.1 * fx.rand.next()),
      size: arrowBase * (0.9 + 0.1 * fx.rand.next()),
      bend: 0.86 + 0.28 * fx.rand.next(),
      roles: TRIPLES[i % TRIPLES.length] ?? FALLBACK_TRIPLE,
    };
  });

  const posAt = (u: number, lane: Lane): readonly [number, number] => {
    const q = clamp01((u - t0) / (splitEnd - t0));
    const travel = calm ? ease.inOut(q) : ease.outCubic(q);
    const theta = lane.angle + swirl * lane.bend * ease.inOut(q);
    const breathe = 1 + (calm ? 0.015 : 0.06) * (blinkAt(u) - 0.5) * (1 - ease.outCubic(q));
    const radius = (r0 + (lane.reach - r0) * travel) * breathe;
    return [Math.cos(theta) * radius, Math.sin(theta) * radius];
  };

  const headingAt = (u: number, lane: Lane): number => {
    if (u <= t0) return lane.angle;
    if (u >= splitEnd) return lane.angle + swirl * lane.bend;
    const e = 0.002;
    const a = posAt(Math.max(t0, u - e), lane);
    const b = posAt(Math.min(splitEnd, u + e), lane);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    return dx * dx + dy * dy > 1e-10 ? Math.atan2(dy, dx) : lane.angle;
  };

  const scaleAt = (u: number): number => {
    const intro = 0.5 + 0.5 * ease.outCubic(clamp01(u / 0.06));
    const q = clamp01((u - t0) / (splitEnd - t0));
    const held = HOLD_SCALE * intro;
    const opened = held + (1 - held) * ease.outCubic(clamp01(q / 0.3));
    const shut = 1 - (calm ? ease.inOut : ease.in)(clamp01((u - endStart) / (endZero - endStart)));
    return opened * shut;
  };

  const droneSize = 0.60 * k;
  const droneFadeStart = Math.min(0.66, t0 + 0.13);
  const droneZero = Math.min(0.84, droneFadeStart + 0.2);
  const droneScale = (u: number): number => {
    const intro = 0.65 + 0.35 * ease.outCubic(clamp01(u / 0.06));
    const shut = 1 - (calm ? ease.inOut : ease.in)(clamp01((u - droneFadeStart) / (droneZero - droneFadeStart)));
    return intro * shut;
  };

  for (const lane of lanes) {
    fx.ribbon({
      name: 'trails',
      dur: DURATION,
      segments: 16,
      path: (s) => posAt(s, lane),
      head: (u) => u,
      tail: (u) => (u <= t0 ? u : Math.max(t0, u - trailLength)),
      width: (u) => {
        if (u <= t0) return 0;
        const grow = 0.25 + 0.75 * ease.outCubic(clamp01((u - t0) / 0.24));
        const shut = 1 - (calm ? ease.inOut : ease.in)(clamp01((u - endStart) / (endZero - endStart)));
        return trailW * grow * shut;
      },
      taper: (s) => 0.12 + 0.88 * Math.pow(s, 0.65),
      color: ['secondary', 'accent', 'primary', 'core'],
      alpha: (u) => 1 - ease.in(clamp01((u - endStart) / (endZero - endStart))),
      glow: soft ? 0.9 : 0.08,
    });

    fx.shape(flyingArrow, {
      name: 'arrows',
      dur: DURATION,
      pos: (u) => posAt(u, lane),
      rot: (u) => headingAt(u, lane),
      size: [(u) => lane.size * scaleAt(u), (u) => lane.size * 0.84 * scaleAt(u)],
      color: lane.roles[0],
      color2: lane.roles[1],
      color3: lane.roles[2],
      alpha: flat ? 1 : (u) => 1 - ease.in(clamp01((u - endStart) / (endZero - endStart))),
      glow: soft ? 0.88 : 0.08,
      p: { width: 0.22, head: 0.56, sweep: 0.42, notch: 0.10, bloom: soft ? 1 : 0 },
    });
  }

  fx.shape(droneFrame, {
    name: 'drone',
    dur: DURATION,
    pos: [0, 0],
    rot: base,
    size: (u) => droneSize * droneScale(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : (u) => keys([0, 1], [droneFadeStart, 1], [droneZero, 0])(u),
    glow: soft ? 0.25 : 0,
    p: { span: 0.56, depth: 0.41, rotor: 0.22, ring: 0.052, blade: 0.026, bloom: soft ? 1 : 0 },
  });

  fx.shape(droneLamp, {
    name: 'drone',
    dur: DURATION,
    pos: [0, 0],
    rot: (u) => base + (calm ? 0.22 * ease.inOut(u) : 0.6 * (blinkAt(u) - 0.5)),
    size: (u) => droneSize * 0.8 * droneScale(u) * (0.72 + 0.28 * blinkAt(u)),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : (u) => keys([0, 1], [droneFadeStart, 1], [droneZero, 0])(u),
    glow: 1,
    p: { level: (u) => 0.42 + 0.58 * blinkAt(u), bloom: soft ? 1 : 0 },
  });

  fx.shape(ring, {
    name: 'signal',
    at: hold,
    dur: calm ? 0.75 : 0.42,
    pos: [0, 0],
    size: (u) => 1.35 * k * (0.72 + 0.28 * ease.outCubic(u)),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0.75], [0.4, 0.45], [1, 0]),
    glow: soft ? 0.75 : 0.08,
    p: {
      radius: ramp(0.14, 0.72, ease.outCubic),
      width: keys([0, 0.14], [0.34, 0.09], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: hold,
    dur: calm ? 0.95 : 0.7,
    count: Math.max(2, Math.round(count * sparks)),
    emit: calm ? 0.25 : 0.12,
    life: calm ? [0.5, 0.95] : [0.38, 0.72],
    from: { shape: 'ring', r: r0 * 0.78 },
    speed: [0.65 * k, 1.85 * k],
    drag: 2.3,
    gravity: 0.55,
    size: [0.045 * k, 0.085 * k],
    aspect: [1.4, 2.6],
    rot: 'velocity',
    sizeOver: flat ? keys([0, 0.92], [0.9, 0.75], [1, 0]) : keys([0, 0.85], [0.55, 0.55], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.1], [0.08, 0.9], [0.6, 0.6], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.9 : 0.08,
  });

  fx.sound('charge', { volume: 0.26, pitch: 1.38 });
  fx.sound('whoosh', { at: hold, volume: 0.34, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.drone-arrows-separating',
  title: 'Drone arrows separating',
  category: 'light',
  kind: 'flock',
  objects: ['drone'],
  elemental: true,
  use: 'Play at a hovering drone when its tight formation of glowing arrow lights breaks apart and flies off as separate arrows.',
  find: {
    en: ['drone light arrows separating', 'drone arrows', 'drone light show', 'separating arrows', 'arrow drone formation', 'flying light arrows', 'drone formation split', 'glowing arrow swarm'],
    zh: ['无人机灯光箭头分离', '无人机箭头', '发光箭头飞散', '箭头编队分离', '无人机灯阵', '分飞的箭头'],
  },
  events: ['dash', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 4.1,
  extentMax: 5.4,
  params: {
    arrowCount: { default: 5, min: 3, max: 6, about: 'Number of light arrows in the formation, rounded to a whole number.' },
    reach: { default: 3.3, min: 2.1, max: 4.4, about: 'How far each arrow travels from the drone before it vanishes, in units.' },
    arrowSize: { default: 0.68, min: 0.48, max: 0.88, about: 'Length of each flying arrow, in units.' },
    arc: { default: 1, min: 0.4, max: 1, about: 'Share of a full circle the arrows fan across: 1 splits all around, 0.4 makes a narrow wedge.' },
    hold: { default: 0.4, min: 0.22, max: 0.68, about: 'Seconds the tight formation holds and blinks around the drone before splitting.' },
    swirl: { default: 0.5, min: 0, max: 1.15, about: 'How far each flight path curves sideways as it separates, in radians; 0 for straight outward rays.' },
    trailLength: { default: 0.46, min: 0.2, max: 0.72, about: 'Length of each arrow light trail as a share of the effect time.' },
    trailWidth: { default: 0.16, min: 0.09, max: 0.26, about: 'Width of each arrow light trail, in units.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Number of beacon blinks while the formation holds, rounded to a whole number.' },
    sparks: { default: 4, min: 1, max: 8, about: 'Sparks shed per arrow at the split, rounded to a whole number.' },
  },
  variants: {
    scout: {
      about: 'A compact blue scout fan of four arrows with amber tips, a short hold and straight swift paths.',
      colors: ['#1388f0', '#0c3d80', '#ffb21e'],
      params: { arrowCount: 4, arrowSize: 0.7, reach: 3.5, arc: 0.62, hold: 0.3, swirl: 0.2, trailLength: 0.5, trailWidth: 0.17, sparks: 3 },
    },
    starfall: {
      about: 'A full ring of six large amber arrows spiralling out with long bright trails.',
      colors: ['#ff8a2a', '#8c1f18', '#ffe36a'],
      params: { arrowCount: 6, arrowSize: 0.82, reach: 4.1, arc: 1, hold: 0.5, swirl: 0.95, trailLength: 0.66, trailWidth: 0.22, pulses: 3, sparks: 7 },
    },
    wedge: {
      about: 'A dense violet wedge of six arrows that blink in place, then fan apart together along a curved spread.',
      colors: ['#a76bff', '#45227d', '#ffd7ff'],
      params: { arrowCount: 6, arrowSize: 0.72, reach: 3.6, arc: 0.68, hold: 0.62, swirl: 0.7, trailLength: 0.54, trailWidth: 0.19, pulses: 3 },
    },
    quiet: {
      about: 'A drone-free indigo fan of four arrows with gold tips that separate gently and fade.',
      colors: ['#3f5cff', '#151d70', '#ffb020'],
      params: { arrowCount: 4, arrowSize: 0.74, reach: 3.4, arc: 0.9, hold: 0.34, swirl: 0.15, trailLength: 0.5, trailWidth: 0.19, sparks: 4 },
      parts: { drone: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
