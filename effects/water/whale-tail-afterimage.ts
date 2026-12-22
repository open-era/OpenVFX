import { clamp01, defineEffect, ease, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Params = 'tailSize' | 'sweep' | 'descent' | 'arc' | 'ghosts' | 'lag' | 'depth' | 'spray' | 'motes' | 'ripple';

const DURATION = 1.7;
const SWEEP_TIME = 0.95;

/** Whale fluke cut from a flat outline: notched twin lobes rising off a short peduncle, with real thickness. */
function flukeSolid(): { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number } {
  const half: [number, number][] = [
    [-0.085, -0.72], [-0.13, -0.48], [-0.20, -0.20],
    [-0.40, -0.13], [-0.62, -0.01], [-0.82, 0.15], [-0.96, 0.34], [-0.985, 0.47],
    [-0.90, 0.53], [-0.72, 0.44], [-0.52, 0.33], [-0.32, 0.23], [-0.14, 0.15],
  ];
  const right = half.slice().reverse().map(([x, y]): [number, number] => [-x, y]);
  return { kind: 'extrude', outline: [...half, [0, 0.06], ...right], depth: 0.17, bevel: 0.028 };
}
const FLUKE = flukeSolid();

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { tailSize, sweep, descent, arc, ghosts, lag, depth, spray, motes, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.round(ghosts));
  const travel = calm ? 0.25 : 1;
  const turn = calm ? 0.35 : 1;

  // Seeded choices made once for the play: a slight drift and a little lean keep every play its own frame.
  const phase = fx.rand.range(-1, 1);
  const bob = fx.rand.range(-1, 1);
  const lean = fx.rand.range(-1, 1);
  const shiftX = fx.rand.range(-0.09, 0.09) * sweep;
  const ringShift = fx.rand.range(-0.12, 0.12) * sweep;

  // One curved sweep through space: right, height and depth toward the viewer.
  const H0 = 1.4 + 0.04 * bob;
  const H1 = H0 - descent * travel;
  const X0 = -sweep * 0.5 * travel + shiftX;
  const X1 = sweep * 0.5 * travel + shiftX;
  const Z0 = depth * 0.5 * travel;
  const Z1 = -depth * 0.5 * travel;

  const posAt = (p: number): Vec3 => {
    const q = clamp01(p);
    const e = ease.inOut(q);
    const x = lerp(X0, X1, e) + 0.045 * sweep * Math.sin(q * Math.PI * 2 + phase) * Math.sin(Math.PI * q);
    const y = lerp(H0, H1, e) + arc * travel * Math.sin(Math.PI * q) + 0.04 * bob * Math.sin(Math.PI * q);
    const z = lerp(Z0, Z1, e) + 0.16 * depth * travel * Math.sin(Math.PI * q);
    return [x, y, z];
  };
  const tiltAt = (p: number): number => {
    const q = clamp01(p);
    const e = ease.inOut(q);
    return (lerp(-0.6, 0.56, e) + 0.09 * lean * Math.sin(Math.PI * q)) * turn;
  };
  const rotAt = (p: number): number => {
    const q = clamp01(p);
    const e = ease.inOut(q);
    return lerp(-0.46, 0.58, e) * turn;
  };
  // Mesh coordinates are [right, away, height]; away is the reverse of depth toward the viewer.
  const meshPos = (p: number): Vec3 => {
    const [x, y, z] = posAt(p);
    return [x, -z, y];
  };

  // Soft themes fade the fluke by alpha; flat themes shrink it away so nothing turns into a ghost or dither.
  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.12));
  const tailSizeAt = (u: number): number =>
    tailSize * k * grow(u) * keys([0, 1], [0.74, 1], [0.9, 0.62], [1, 0])(u);
  const ghostSizeAt = (g: number): ((u: number) => number) => {
    const big = soft ? 1 + 0.05 * g : Math.pow(0.91, g - 1);
    return (u: number) => tailSize * k * big * grow(u) * keys([0, 1], [0.66, 1], [0.84, 0.72], [1, 0])(u);
  };

  // Ripples on the water under the sweep, laid on the floor.
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: 0.04, dur: 1.05,
    pos: [X0 * 0.55 + ringShift, 0], size: ripple * 1.12,
    color: 'secondary', color2: 'core', glow: 0.16,
    alpha: keys([0, 0], [0.12, 0.95], [0.6, 0.74], [1, 0]),
    p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.14, 0.025, ease.out), bloom: 1 },
  });
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: 0.4, dur: 1.22,
    pos: [X1 * 0.55 + ringShift * 0.5, 0], size: ripple * 0.98,
    color: 'accent', color2: 'core', glow: 0.16,
    alpha: keys([0, 0], [0.12, 0.95], [0.58, 0.75], [1, 0]),
    p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.17, 0.028, ease.out), bloom: 1 },
  });

  // A golden glint where the fluke starts its flick, and a soft halo travelling with the fluke.
  const [gx, gy, gz] = posAt(0.03);
  fx.shape(burst, {
    name: 'aura', at: 0.03, dur: 0.4, pos: [gx, gy, gz],
    size: (u: number) => tailSize * k * 1.05 * keys([0, 0.1], [0.16, 0.9], [0.45, 1], [1, 0])(u),
    color: 'gold', color2: 'core', glow: 0.6,
    p: { radius: 0.86, spikes: 6, sharp: 1.8, inner: 0.16, jitter: 0.5 },
  });
  if (soft) fx.shape(glow, {
    name: 'aura', pos: (u: number) => posAt(u), dur: SWEEP_TIME,
    size: (u: number) => tailSize * k * 2.15 * grow(u) * keys([0, 1], [0.7, 1], [1, 0.55])(u),
    color: 'gold', color2: 'accent', glow: 0.85,
    alpha: keys([0, 0], [0.1, 0.9], [0.66, 0.6], [1, 0]),
    p: { radius: 0.95, power: 2.2 },
  });

  // The golden arc the fluke sweeps through space, trailing behind its leading edge.
  fx.ribbon({
    name: 'sweep', at: 0, dur: SWEEP_TIME, segments: 22,
    path: (s: number) => {
      const [x, y, z] = posAt(s);
      return [x, y - 0.42 * tailSize * Math.sin(Math.PI * s), z - 0.08 * tailSize];
    },
    head: (u: number) => clamp01(u / 0.86),
    tail: (u: number) => clamp01(u / 0.86 - 0.6 * smooth(u / 0.86)),
    width: (u: number) => tailSize * k * 0.54 * keys([0, 0], [0.14, 1], [0.66, 0.82], [0.9, 0.34], [1, 0])(u),
    taper: (s: number) => 0.14 + 0.86 * Math.pow(s, 0.75),
    color: ['accent', 'accent', 'secondary', 'gold', 'core'],
    glow: 0.6,
  });

  // Fading copies of the fluke trailing along the same sweep, each one a beat later than the last.
  for (let g = n; g >= 1; g -= 1) {
    const fade = Math.pow(0.78, g - 1);
    const deep = g === n;
    fx.mesh({
      name: 'afterimage', at: g * lag, dur: SWEEP_TIME, geometry: FLUKE,
      size: ghostSizeAt(g),
      pos: meshPos, rot: rotAt,
      tilt: (u: number) => tiltAt(u) * 0.92,
      spin: 0, variation: 0,
      color: deep ? 'secondary' : 'gold', color2: deep ? 'gold' : 'secondary', color3: 'accent',
      alpha: soft ? (u: number) => fade * keys([0, 0.3], [0.1, 1], [0.5, 0.8], [0.82, 0.36], [1, 0])(u) : 1,
      rim: 0.55, emissive: soft ? 0.18 + 0.46 * fade : 0.2,
      fallback: 'none',
    });
  }

  // The golden fluke itself, a real solid with thickness and a bright rim.
  fx.mesh({
    name: 'tail', at: 0, dur: SWEEP_TIME, geometry: FLUKE,
    size: tailSizeAt,
    pos: meshPos, rot: rotAt, tilt: tiltAt,
    spin: 0, variation: 0,
    color: 'gold', color2: 'secondary', color3: 'accent',
    alpha: soft ? keys([0, 0.15], [0.06, 1], [0.78, 1], [1, 0]) : 1,
    rim: 0.6, emissive: soft ? 0.38 : 0.2,
    fallback: 'none',
  });

  // Golden drops thrown off the flukes in the air as they pass.
  for (let i = 0; i < 2; i += 1) {
    const p = i === 0 ? 0.3 : 0.68;
    const [bx, by, bz] = posAt(p);
    fx.field({
      name: 'spray', sprite: 'mote', at: p * SWEEP_TIME, count: (spray * fx.intensity) / 2,
      life: [0.4, 0.85],
      from3d: { shape: 'sphere', at: [bx, by, bz], r: 0.14 * tailSize * k },
      speed: [0.45 * k, 1.6 * k], gravity: 2.5, gravityZ: -0.4, drag: 1.6, dragZ: 1.2,
      size: [0.055 * k, 0.11 * k],
      color: ['core', 'gold', 'accent', 'secondary'], glow: 0.85,
      sizeOver: keys([0, 0.3], [0.12, 1], [0.65, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
      flow: { strength: 0.34, scale: 0.6, scroll: 1.1, z: 0.4 },
    });
  }

  // Sparkling motes drifting up through the volume the fluke swept.
  const [mx, my, mz] = posAt(0.48);
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.06, emit: 0.56, count: motes * fx.intensity,
    life: [0.5, 1.0],
    from3d: {
      shape: 'box', at: [mx, my + 0.1, mz],
      w: sweep * 0.85 * travel + 0.5 * tailSize * k, h: (0.65 + arc) * k, d: 0.7 * depth * travel + 0.35,
    },
    speed: [0.12 * k, 0.55 * k], gravity: -0.22, drag: 1.4,
    size: [0.038 * k, 0.078 * k], spin: [-2, 2],
    color: ['gold', 'core', 'accent'], glow: 1,
    sizeOver: keys([0, 0.25], [0.12, 1], [0.6, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
    flow: { strength: 0.22, scale: 0.55, scroll: 0.9, z: 0.25 },
  });

  fx.feel({ at: 0.5 * SWEEP_TIME, shake: 0.07 });
  fx.sound('sweep', { pitch: 0.9, volume: 0.28 });
  fx.sound('splash', { at: 0.55 * SWEEP_TIME, pitch: 1.05, volume: 0.2 });
  fx.sound('shimmer', { at: 0.15, pitch: 1.2, volume: 0.14 });
}

export default defineEffect({
  id: 'water.whale-tail-afterimage',
  title: 'Golden whale tail afterimage',
  category: 'water',
  use: 'Place over the water where a golden whale tail flicks through and leaves fading copies of the flukes behind it.',
  find: {
    en: ['golden whale tail afterimage', 'golden whale fluke sweep', 'ghost whale tail afterimage', 'luminous whale tail flick', 'golden fluke trail'],
    zh: ['金色鲸鱼尾巴残影', '鲸尾残影', '金色鲸尾扫过', '鲸鱼尾鳍残像', '金光鲸尾'],
  },
  events: ['water.splash', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.95],
  extent: 2.15,
  extentMax: 3.1,
  kind: 'echo',
  objects: [],
  elemental: true,
  params: {
    tailSize: { default: 0.85, min: 0.66, max: 1.1, about: 'Half-width of the golden fluke in world units.' },
    sweep: { default: 1.5, min: 0.9, max: 2.1, about: 'Distance the fluke sweeps across in world units.' },
    descent: { default: 0.68, min: 0.35, max: 1.05, about: 'How far the fluke drops along the sweep.' },
    arc: { default: 0.35, min: 0.05, max: 0.72, about: 'Extra height of the fluke arc at mid-sweep; low values glide flatter.' },
    ghosts: { default: 4, min: 2, max: 6, about: 'Number of afterimage copies trailing the fluke.' },
    lag: { default: 0.08, min: 0.04, max: 0.11, about: 'Seconds between successive afterimage copies.' },
    depth: { default: 0.6, min: 0.2, max: 0.95, about: 'How far the sweep travels toward and away from the viewer.' },
    spray: { default: 26, min: 10, max: 40, about: 'Golden drops thrown off the flukes.' },
    motes: { default: 22, min: 8, max: 36, about: 'Sparkling motes drifting in the swept wake.' },
    ripple: { default: 1.05, min: 0.6, max: 1.5, about: 'Reach of the ripples on the water below.' },
  },
  variants: {
    cascade: {
      about: 'A wide, deep arc leaves a long ladder of golden afterimages over the water.',
      params: { ghosts: 6, lag: 0.105, sweep: 1.95, depth: 0.85, arc: 0.52, tailSize: 0.95 },
    },
    solo: {
      about: 'One bold golden fluke sweeps alone on a wide ripple, without trailing copies.',
      params: { tailSize: 1.02, sweep: 1.35, descent: 0.6, ripple: 1.35, spray: 34, motes: 28 },
      parts: { afterimage: { off: true } },
    },
    mini: {
      about: 'A small quick flick for tight spots leaves a few close-flung echoes.',
      params: { tailSize: 0.66, sweep: 0.95, descent: 0.42, arc: 0.18, ghosts: 3, lag: 0.06, depth: 0.35, ripple: 0.65, spray: 14, motes: 12 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
