import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { oilDrop, oilPuddle, ropeOil, twistedRope } from '../../shapes/liquid-oil-rope-creep.ts';

type Controls =
  | 'span'
  | 'thickness'
  | 'twist'
  | 'sag'
  | 'spread'
  | 'creepSpeed'
  | 'dropSize'
  | 'droplets'
  | 'drips'
  | 'puddle';

const DUR = 2.8;
const IMPACT = 0.55;
const ROPE_H = 1.32;

function pour(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const span = p.span;
  const thick = p.thickness * k;
  const sag = p.sag;
  const dropR = p.dropSize * k;

  // The rope quad is centred at ropeY; everything in the rope shaders is measured in half-height units.
  const QH = thick + sag * 0.5 + 0.07;
  const QW = span + thick + 0.12;
  const ext = span / QH;
  const radU = thick / QH;
  const sagU = sag / QH;
  const twist = (Math.PI * p.twist) / ext;
  const ropeY = ROPE_H + sag * 0.5;
  const phase = fx.rand.range(0, TAU);

  // Damped vertical jolt after the drop lands (0 in the calm build).
  const wob = (u: number): number => {
    const t = u * DUR;
    if (calm || t < IMPACT) return 0;
    const tau = t - IMPACT;
    return (0.11 / QH) * Math.exp(-4.8 * tau) * Math.sin(24 * tau);
  };
  // Ends the whole scene cleanly before the last frame by scaling the quads to zero (flat themes shrink too).
  const endK = (u: number): number => {
    const t = u * DUR;
    return 1 - ease.inCubic(clamp01((t - (DUR - 0.54)) / 0.46));
  };

  const spreadU = Math.min(ext * 0.99, p.spread / QH);
  const travel = 1.15 / p.creepSpeed;
  const front = (u: number): number => {
    const t = u * DUR;
    if (t <= IMPACT) return 0;
    return spreadU * ease.outCubic(clamp01((t - IMPACT) / travel));
  };

  // --- Ground puddle beneath the rope, lying on the floor plane through the origin.
  const puddleSize = p.puddle * k;
  const puddleRad = (u: number): number => {
    const t = u * DUR;
    const grow = ease.outCubic(clamp01((t - 1.15) / 1.05));
    return 0.80 * grow;
  };
  fx.shape(oilPuddle, {
    name: 'puddle', space: 'ground', at: 0, dur: DUR,
    pos: [0, 0],
    size: [u => 1.15 * puddleSize * endK(u), u => 0.62 * puddleSize * endK(u)],
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: 1, glow: 0.04,
    p: { radius: puddleRad, lobe: 0.85, gloss: 0.8, phase },
  });

  // --- The twisted rope itself (object part; switches off cleanly for a game drawing its own rope).
  fx.shape(twistedRope, {
    name: 'rope', at: 0, dur: DUR,
    pos: [0, ropeY],
    size: [u => QW * endK(u), u => QH * endK(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, glow: 0,
    p: { ext, rad: radU, sag: sagU, twist, wob, life: 1 },
  });

  // --- Oil film creeping along the strands from the impact point.
  fx.shape(ropeOil, {
    name: 'oil', at: 0, dur: DUR,
    pos: [0, ropeY],
    size: [u => QW * endK(u), u => QH * endK(u)],
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: 1, glow: soft ? 0.1 : 0.04,
    p: { ext, rad: radU, sag: sagU, twist, wob, life: 1, front, ragged: 0.70, gloss: 0.9 },
  });

  // --- Falling oil drop, then a bead that flattens and sinks into the rope.
  const dropX = fx.rand.range(-0.16, 0.16);
  const dropTilt = fx.rand.range(-0.2, 0.2);
  const dropFrom = ROPE_H + thick + 1.35;
  const dropRest = ROPE_H + thick + 0.30 * dropR;
  fx.shape(oilDrop, {
    name: 'drop', at: 0, dur: IMPACT,
    pos: (u) => {
      const q = u * u;
      return [dropX * (1 - q), lerp(dropFrom, dropRest, q)];
    },
    size: [u => 1.2 * dropR * (0.94 + 0.06 * u), u => 1.35 * dropR * (1.04 - 0.08 * u)],
    rot: (u) => dropTilt * (1 - u),
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: 1, glow: soft ? 0.28 : 0.1,
    p: { gloss: 1 },
  });
  const beadDur = 0.62;
  const beadShrink = keys([0, 1], [0.66, 1], [1, 0]);
  fx.shape(oilDrop, {
    name: 'drop', at: IMPACT, dur: beadDur,
    pos: (u) => [0, ROPE_H + thick + 0.30 * dropR - 0.26 * thick * ease.out(u)],
    size: [u => 1.2 * dropR * (1 + 0.85 * ease.outCubic(u)) * beadShrink(u), u => 1.35 * dropR * (1 - 0.55 * ease.outCubic(u)) * beadShrink(u)],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: 1, glow: soft ? 0.28 : 0.1,
    p: { gloss: (u) => 1 - 0.4 * ease.out(u) },
  });

  // --- Splash droplets thrown out from the impact in depth, falling under real gravity.
  const splashCount = Math.round(p.droplets * fx.intensity);
  if (splashCount > 0) {
    const impactY = ROPE_H + thick * 0.9;
    const sz = 0.82 + 0.8 * dropR;
    fx.sprites({
      name: 'splash', sprite: 'mote', at: IMPACT, emit: 0.05,
      count: splashCount,
      life: [0.34, 0.66],
      from: { shape: 'disc', r: 0.10 + 0.20 * dropR, at: [0, impactY] },
      flight: { from3d: { shape: 'sphere', at: [0, impactY, 0], r: 0.10 + 0.24 * dropR }, tilt: 0.32, dragZ: 1.1 },
      speed: [1.3 + 2.0 * dropR, 2.8 + 4.0 * dropR],
      gravity: 6.5, drag: 1.7,
      size: [0.045 * sz, 0.085 * sz],
      aspect: [1.05, 1.75],
      rot: 'velocity',
      sizeOver: (u) => 1 - u * u * u,
      color: ['core', 'primary', 'secondary'],
      glow: 0.22,
    });
  }

  // --- Drips falling from the wet underside of the rope into the puddle.
  const dripCount = Math.round(p.drips * fx.intensity);
  if (dripCount > 0) {
    const underY = ROPE_H - thick * 0.82;
    const dripSpan = Math.max(0.15, Math.min(span * 0.8, p.spread * 0.62 + 0.12));
    const sz = 0.82 + 0.8 * dropR;
    fx.sprites({
      name: 'drips', sprite: 'mote', at: IMPACT + 0.25, emit: 0.72,
      count: dripCount,
      life: [0.48, 0.62],
      from: { shape: 'line', from: [-dripSpan, underY], to: [dripSpan, underY] },
      dir: -Math.PI / 2, spread: 0.1,
      speed: [0.1, 0.55],
      gravity: 8.5, drag: 0.12,
      size: [0.04 * sz, 0.075 * sz],
      aspect: [1.25, 1.85],
      rot: 'velocity',
      depth: 0.12,
      sizeOver: (u) => keys([0, 0.72], [0.14, 1], [0.86, 0.9], [1, 0])(u),
      color: ['core', 'primary', 'secondary'],
      glow: 0.16,
    });
  }

  if (!calm) fx.feel({ at: IMPACT, shake: 0.07 });
  fx.sound('pop', { at: IMPACT, volume: 0.55, pitch: 0.72 });
  fx.sound('sweep', { at: IMPACT + 0.04, volume: 0.32, pitch: 0.62 });
  fx.sound('drip', { at: IMPACT + 0.78, volume: 0.4, pitch: 0.9 });
  fx.sound('drip', { at: IMPACT + 1.12, volume: 0.34, pitch: 1.06 });
}

export default defineEffect({
  id: 'liquid.oil-rope-creep',
  title: 'Oil spreading on rope',
  category: 'liquid',
  use: 'Place where a drop of oil lands on a twisted rope to show it creeping along the strands and dripping into a puddle below.',
  find: {
    en: ['oil drop spreading on rope', 'oil creeping along rope', 'oil soaked rope', 'oil wicking along twisted strands', 'dripping oiled rope'],
    zh: ['油滴在绳子上扩散', '绳子渗油', '油沿绳索蔓延', '滴油的麻绳'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once', duration: DUR, center: [0, 1.1], extent: 2.65, extentMax: 3.45,
  kind: 'creep', objects: ['rope'],
  params: {
    span: { default: 2.3, min: 1.7, max: 3.0, about: 'Half-length of the rope to either side of the impact point, in units.' },
    thickness: { default: 0.26, min: 0.18, max: 0.36, about: 'Radius of the twisted rope.' },
    twist: { default: 7, min: 4, max: 12, about: 'How many times the three strands twist around the rope across its whole length.' },
    sag: { default: 0.24, min: 0.05, max: 0.5, about: 'How much the rope droops in the middle between its raised ends.' },
    spread: { default: 1.3, min: 0.55, max: 2.05, about: 'How far the oil creeps along the rope to each side of the impact.' },
    creepSpeed: { default: 1.0, min: 0.65, max: 1.9, about: 'How briskly the oil wicks outward along the strands.' },
    dropSize: { default: 0.26, min: 0.16, max: 0.36, about: 'Size of the falling oil drop and the bead it leaves on the rope.' },
    droplets: { default: 12, min: 0, max: 26, about: 'How many splash droplets scatter from the impact; 0 for none. Rounded to a whole number.' },
    drips: { default: 5, min: 0, max: 12, about: 'How many drops fall from the underside of the rope into the puddle; 0 for none. Rounded to a whole number.' },
    puddle: { default: 0.82, min: 0.45, max: 1.15, about: 'Half-width of the oil puddle gathering on the ground beneath the rope.' },
  },
  variants: {
    heavy: {
      about: 'Thick dark oil that creeps far along a stout rope and pools heavily beneath it.',
      params: { thickness: 0.34, spread: 1.95, creepSpeed: 0.72, dropSize: 0.34, drips: 10, puddle: 1.08 },
    },
    braided: {
      about: 'A tightly twisted rope wicks golden oil quickly along its strands with almost no drips.',
      colors: ['#d89a1c', '#7a4508', '#ffd478', '#fff5d2'],
      params: { twist: 12, thickness: 0.22, spread: 1.85, creepSpeed: 1.8, drips: 1, droplets: 8, puddle: 0.58 },
    },
    resin: {
      about: 'A fat slow amber resin drop lands and spreads in a glossy film across the rope.',
      colors: ['#e0a02a', '#8a4a0c', '#ffdc8a', '#fff8e6'],
      params: { dropSize: 0.35, spread: 1.2, creepSpeed: 0.78, puddle: 0.72, drips: 3, droplets: 16 },
    },
    runOff: {
      about: 'A small drop runs off a thin rope into a wide puddle with little spread along the strands.',
      params: { thickness: 0.19, spread: 0.6, droplets: 6, drips: 11, puddle: 1.12, dropSize: 0.2 },
    },
    dry: {
      about: 'The oil soaks into the twisted rope only, with no splash, drips or puddle on the ground.',
      params: { spread: 1.75, creepSpeed: 1.45 },
      parts: { puddle: { off: true }, drips: { off: true }, splash: { off: true } },
    },
  },
  build(fx) { pour(fx, false); },
  reduced(fx) { pour(fx, true); },
});
