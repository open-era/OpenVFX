import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { mudSnout } from '../../shapes/mud-chute.ts';

type Param =
  | 'length'
  | 'slope'
  | 'flow'
  | 'channel'
  | 'blades'
  | 'grassHeight'
  | 'bend'
  | 'splash'
  | 'foam';

/** Total play length in seconds. */
const DURATION = 2.1;
/** The scenery layers finish a moment early, so the last frame before the end is empty. */
const SCENE = DURATION - 0.12;
const TAU = Math.PI * 2;

/** A blade of grass as a circular arc of constant length whose tangent turns most toward the tip. */
function arcPoint(base: Vec2, angle: number, turn: number, length: number, q: number): Vec2 {
  if (Math.abs(turn) < 0.0005) {
    return [base[0] + q * length * Math.cos(angle), base[1] + q * length * Math.sin(angle)];
  }
  return [
    base[0] + length * (Math.sin(angle) - Math.sin(angle - turn * q)) / turn,
    base[1] + length * (Math.cos(angle - turn * q) - Math.cos(angle)) / turn,
  ];
}

function buildScene(fx: Fx<Param>, calm: boolean): void {
  const { length: half, slope, flow, channel, blades, grassHeight, bend, splash, foam } = fx.p;
  const sizeK = Math.sqrt(fx.intensity);
  const rng = fx.rand;

  // The chute slopes downhill to the right: from A (upper left) to B (lower right).
  const L = half;
  const rise = L * Math.tan(slope);
  const A: Vec2 = [-L, rise];
  const B: Vec2 = [L, -rise];
  const spanDx = B[0] - A[0];
  const spanDy = B[1] - A[1];
  const span = Math.hypot(spanDx, spanDy);
  const dir: Vec2 = [spanDx / span, spanDy / span];
  const nrm: Vec2 = [-dir[1], dir[0]];
  const center = (s: number): Vec2 => [A[0] + spanDx * s, A[1] + spanDy * s];
  const off = (s: number, d: number): Vec2 => {
    const c = center(s);
    return [c[0] + nrm[0] * d, c[1] + nrm[1] * d];
  };

  // Timing of the mud front, shared by the flow ribbons, the pressing grass and the clump spray.
  const T0 = 0.05;
  const T = calm ? 1.5 : 1.35 / flow;
  const rawFront = (t: number): number => {
    if (calm) return 0.32 + 0.6 * ease.inOut(clamp01(t / DURATION));
    if (t <= T0) return 0.02;
    return 0.02 + 1.06 * ease.out(clamp01((t - T0) / T));
  };
  const crossTime = (s: number): number => {
    if (calm) return T0 + DURATION * 0.45 * clamp01((s - 0.3) / 0.65);
    if (s <= 0.02) return T0;
    let lo = T0;
    let hi = T0 + T;
    for (let i = 0; i < 26; i += 1) {
      const mid = (lo + hi) / 2;
      if (rawFront(mid) < s) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };

  // Envelope shared by the standing scenery: quick rise, held, then closed by width so flat themes stay clean.
  const sceneEnv = (u: number): number => {
    const t = u * SCENE;
    return ease.out(clamp01(t / 0.12)) * ease.in(clamp01((SCENE - t) / 0.16));
  };

  // ---- Chute: floor, cross ties and raised rails (all one part, one ribbon run).
  const floorW = 2 * channel * 0.86;
  fx.ribbon({
    name: 'chute', at: 0, dur: SCENE, segments: 12,
    path: (s) => center(s),
    width: (u) => floorW * sceneEnv(u),
    taper: (q) => Math.pow(Math.min(1, Math.min(q, 1 - q) * 16), 0.45),
    color: ['secondary', 'secondary', 'secondary'],
    alpha: 1, glow: 0.12,
  });
  const ties = 5;
  for (let i = 0; i < ties; i += 1) {
    const ts = 0.11 + 0.78 * (i / (ties - 1));
    fx.ribbon({
      name: 'chute', at: 0, dur: SCENE, segments: 2,
      path: (q) => off(ts, (q * 2 - 1) * channel * 0.86),
      width: (u) => 0.14 * sizeK * sceneEnv(u),
      taper: (q) => 0.5 + 0.5 * Math.sin(Math.PI * q),
      color: ['accent', 'accent'],
      alpha: 1, glow: 0.34,
    });
  }
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'chute', at: 0, dur: SCENE, segments: 12,
      path: (s) => off(s, side * channel * 0.99),
      width: (u) => 0.17 * sizeK * sceneEnv(u),
      taper: (q) => Math.pow(Math.min(1, Math.min(q, 1 - q) * 18), 0.4),
      color: side > 0
        ? ['secondary', 'accent', 'primary', 'accent', 'secondary']
        : ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      alpha: 1, glow: 0.28,
    });
  }

  // ---- Mud flow: a thick ribbon sliding down the chute, with a lumpy snout at its head.
  const mudW = channel * 1.72 * sizeK;
  const mudAt = T0;
  const mudDur = Math.min(DURATION - 0.24, T + 0.42);
  const rawHead = (u: number): number => (calm ? 0.9 : 0.02 + 1.06 * ease.out(clamp01((u * mudDur) / T)));
  const headCurve = (u: number): number => (calm ? 0.9 : clamp01(rawHead(u)));
  const tailCurve = (u: number): number => (calm ? 0.1 : ease.inOut(clamp01((u - 0.56) / 0.44)));
  const mudEnv = (u: number): number => ease.out(clamp01(u / 0.07)) * ease.inOut(clamp01((1 - u) / 0.2));
  fx.ribbon({
    name: 'mud', at: mudAt, dur: mudDur, segments: 16,
    head: headCurve, tail: tailCurve,
    path: (s, u) => off(s, 0.045 * (calm ? 0.4 : 1) * Math.sin(s * 9 + u * 7) * Math.sin(Math.PI * clamp01(s))),
    width: (u) => mudW * mudEnv(u),
    taper: (q) => Math.pow(Math.sin(Math.PI * (0.07 + 0.86 * q)), 0.38) * (0.92 + 0.08 * Math.sin(q * 22 + 0.7)),
    color: ['secondary', 'primary', 'primary', 'primary', 'accent'],
    alpha: 1, glow: 0.3,
  });

  // ---- Foam crest: a pale froth line riding each edge of the advancing surge.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'foam', at: mudAt, dur: mudDur, segments: 8,
      head: (u) => clamp01(rawHead(u) + 0.005),
      tail: (u) => Math.max(0, rawHead(u) - 0.45),
      path: (s, u) => off(s, side * mudW * 0.34 * (0.94 + 0.1 * Math.sin(s * 13 + u * 10 + side)) + 0.02 * Math.sin(s * 17 + side * 2)),
      width: (u) => (0.06 + 0.14 * foam) * sizeK * ease.out(clamp01(u / 0.07)) * ease.inOut(clamp01((1 - u) / 0.2))
        * ease.in(clamp01((1.085 - rawHead(u)) / 0.14)),
      taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.55),
      color: side > 0 ? ['accent', 'core', 'core'] : ['primary', 'accent', 'core'],
      alpha: 1, glow: 0.62,
    });
  }

  // ---- Grass: two tufts of two blades along each bank, pressed flat by the passing mud and springing back.
  const tuftsEach = Math.max(2, Math.round(blades * (0.72 + 0.28 * fx.intensity)));
  const turnCap = Math.PI / 2 + slope * 0.55;
  for (const side of [-1, 1]) {
    for (let i = 0; i < tuftsEach; i += 1) {
      const row = (i + 0.5 + side * 0.22) / tuftsEach;
      const sPos = clamp01(0.09 + 0.82 * row + (rng.next() - 0.5) * 0.03);
      const bank = channel + 0.11 + rng.next() * 0.05;
      const tp = crossTime(sPos);
      const phase = rng.next() * TAU;
      const lean = (rng.next() - 0.5) * 0.5;
      const mainLen = grassHeight * sizeK * (0.84 + 0.2 * rng.next());
      const bendAmt = bend * (0.86 + 0.22 * rng.next());
      const bare = Math.PI / 2 - slope + lean;
      const list: readonly { len: number; leanOff: number; shift: number; width: number; turnK: number; paint: readonly Role[] }[] = [
        {
          len: mainLen, leanOff: 0, shift: 0, width: 0.2, turnK: 1,
          paint: side > 0 ? ['secondary', 'primary', 'accent', 'core'] : ['secondary', 'primary', 'primary', 'accent'],
        },
        {
          len: mainLen * 0.74, leanOff: -0.26, shift: -0.012, width: 0.165, turnK: 0.88,
          paint: side > 0 ? ['secondary', 'primary', 'accent', 'core'] : ['primary', 'accent', 'primary', 'accent'],
        },
        {
          len: mainLen * 0.56, leanOff: 0.28, shift: 0.013, width: 0.14, turnK: 0.78,
          paint: side > 0 ? ['primary', 'accent', 'core'] : ['secondary', 'accent', 'primary'],
        },
      ];
      for (const blade of list) {
        const base = off(sPos + blade.shift, side * bank);
        const a0 = bare + blade.leanOff;
        const len = blade.len;
        const turnK = blade.turnK;
        const turnAt = (u: number): number => {
          const t = u * SCENE;
          if (calm) {
            const settled = ease.inOut(clamp01((t - 0.15) / 0.7));
            return bendAmt * turnK * (0.55 * settled + 0.06 * Math.sin(t * 2.2 + phase) * (1 - 0.4 * settled))
              + 0.05 * Math.sin(t * 1.8 + phase);
          }
          const since = t - tp;
          const press = ease.outCubic(clamp01((since + 0.04) / 0.2));
          const rel = ease.inOut(clamp01((since - 0.26) / 0.48));
          const wobble = clamp01((since - 0.26) / 0.48);
          const whip = 0.14 * rel * Math.sin(wobble * Math.PI * 2.6 + phase) * (1 - 0.55 * rel);
          const idle = 0.045 * Math.sin(t * 2.6 + phase) * (1 - press);
          const turn = bendAmt * turnK * (press * (1 - rel) + whip) + idle;
          return Math.max(-0.25, Math.min(turnCap, turn));
        };
        fx.ribbon({
          name: 'grass', at: 0, dur: SCENE, segments: 6,
          path: (s, u) => arcPoint(base, a0, turnAt(u), len, s),
          width: (u) => blade.width * sizeK * sceneEnv(u) * (0.92 + 0.08 * Math.sin(phase + u * 9)),
          taper: (q) => (1 - 0.9 * q) * (0.5 + 0.5 * Math.min(1, q * 4)),
          color: blade.paint,
          alpha: 1, glow: 0.16,
        });
      }
    }
  }

  // ---- Mud snout: the lumpy leading lobe, riding the head of the flow (a shape so wind and lift cannot blow it away).
  const snoutEnv = (u: number): number => (calm
    ? ease.out(clamp01(u / 0.07)) * ease.inOut(clamp01((1 - u) / 0.16))
    : ease.out(clamp01(u / 0.1)) * ease.inOut(clamp01((0.66 - u) / 0.22)));
  fx.shape(mudSnout, {
    name: 'mud', at: mudAt, dur: mudDur,
    pos: (u) => center(calm ? 0.66 + 0.18 * ease.inOut(clamp01(u)) : Math.min(0.98, rawHead(u))),
    rot: -slope,
    size: (u) => channel * 1.18 * sizeK * snoutEnv(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.36,
    p: { radius: 0.76, wave: (u) => 2.2 * u + (calm ? 0 : u * 4), foam, churn: calm ? 0.35 : 1 },
  });

  // ---- Droplets: pale froth popping off the flow and dark mud splash where it presses the grass.
  if (!calm) {
    const frothS: readonly number[] = [0.18, 0.44, 0.68, 0.9];
    const frothTotal = Math.max(frothS.length, Math.round(14 * foam * fx.intensity));
    const frothEach = Math.max(1, Math.round(frothTotal / frothS.length));
    for (let i = 0; i < frothS.length; i += 1) {
      const sPos = frothS[i] ?? 0.5;
      const side = i % 2 === 0 ? 1 : -1;
      fx.sprites({
        name: 'foam', at: Math.max(0, crossTime(sPos) - 0.04), emit: 0.26, sprite: 'mote', count: frothEach,
        from: { shape: 'point', at: off(sPos, side * mudW * 0.26) },
        dir: Math.PI / 2 - slope, spread: 1.25, speed: [0.22 * sizeK, 0.72 * sizeK], gravity: 3.8, drag: 1.15,
        life: [0.18, 0.36], size: [0.055 * sizeK, 0.095 * sizeK], aspect: [1.1, 1.8], rot: 'velocity',
        color: ['core', 'accent', 'primary'], alphaOver: fall(0.32), glow: 0.55,
      });
    }
    const splashS: readonly number[] = [0.2, 0.46, 0.68, 0.88];
    const splashTotal = Math.max(splashS.length, Math.round(splash * fx.intensity));
    const splashEach = Math.max(1, Math.round(splashTotal / splashS.length));
    for (let i = 0; i < splashS.length; i += 1) {
      const sPos = splashS[i] ?? 0.5;
      const side = i % 2 === 0 ? 1 : -1;
      fx.sprites({
        name: 'splash', at: Math.max(0, crossTime(sPos) - 0.03), emit: 0.16, sprite: 'mote', count: splashEach,
        from: { shape: 'point', at: off(sPos, side * (channel + 0.12)) },
        dir: Math.PI / 2 - slope * 0.55 - side * 0.3, spread: 1.15,
        speed: [0.7 * sizeK, 1.6 * sizeK], gravity: 4.9, drag: 0.9,
        life: [0.28, 0.55], size: [0.06 * sizeK, 0.11 * sizeK], aspect: [1.2, 2.2], rot: 'velocity',
        color: ['core', 'accent', 'primary'], alphaOver: fall(0.4), glow: 0.45,
      });
    }
  }

  fx.sound('water', { at: T0, pitch: 0.78, volume: 0.5 });
  fx.sound('sweep', { at: T0 + (calm ? 0.5 : T * 0.45), pitch: 0.72, volume: 0.26 });
  fx.feel({ at: T0 + (calm ? 0.4 : T * 0.55), shake: 0.12 });
}

export default defineEffect({
  id: 'earth.muddy-chute-grass',
  title: 'Muddy chute bending grass',
  category: 'earth',
  use: 'Place along a sloped trough or hillside ditch when a muddy surge should rush down the channel and flatten the grass in its path.',
  find: {
    en: ['muddy chute bending grass', 'mudslide down a chute', 'muddy flow flattening grass', 'silt surge in a flume', 'muddy runoff bending reeds', 'slope wash pressing grass'],
    zh: ['泥浆滑槽压弯草丛', '泥流冲过槽道压伏草', '泥泞沟槽压弯草叶', '山泥顺槽滑下压草'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.35,
  extentMax: 4.1,
  center: [0.2, 0.12],
  kind: 'liquid',
  objects: ['chute', 'grass'],
  params: {
    length: { default: 2.45, min: 1.8, max: 3.0, about: 'Half-length of the chute along the slope.' },
    slope: { default: 0.36, min: 0.2, max: 0.5, about: 'Steepness of the chute in radians.' },
    flow: { default: 1, min: 0.72, max: 1.35, about: 'How fast the mud front travels down the chute.' },
    channel: { default: 0.5, min: 0.36, max: 0.66, about: 'Half-width of the chute floor and trough.' },
    blades: { default: 7, min: 4, max: 10, about: 'Grass tufts along each bank of the chute.' },
    grassHeight: { default: 1.15, min: 0.7, max: 1.45, about: 'Length of the tallest grass blades.' },
    bend: { default: 1.35, min: 0.7, max: 1.65, about: 'How far the mud presses each blade over, in radians.' },
    splash: { default: 20, min: 8, max: 32, about: 'Mud droplets thrown up where the surge front passes.' },
    foam: { default: 0.62, min: 0.25, max: 1, about: 'Thickness of the pale froth on the flow and its crest.' },
  },
  variants: {
    redClay: {
      about: 'A thick red clay slip races down a narrow chute and slams the grass flat.',
      colors: ['#b0502c', '#5a2a1b', '#e89148', '#ffd9a4'],
      params: { channel: 0.42, flow: 1.22, bend: 1.55, foam: 0.48, splash: 22, grassHeight: 1.2 },
      parts: {
        grass: { colors: ['#5f8f3a', '#2f5a28', '#b7d86a'] },
        chute: { colors: ['#7f6b53', '#44372a', '#c8b08a'] },
      },
    },
    lushBank: {
      about: 'A slow deep wash runs down a broad channel through tall lush grass.',
      colors: ['#8a6a3a', '#46321e', '#d8ad62', '#f6e3b4'],
      params: { channel: 0.6, flow: 0.76, grassHeight: 1.38, blades: 9, bend: 1.12, splash: 12, foam: 0.72 },
      parts: {
        grass: { colors: ['#4fa53f', '#1f6b34', '#b8ee6c'] },
        chute: { colors: ['#9b8869', '#4e4232', '#d9c8a4'] },
      },
    },
    miniTrickle: {
      about: 'A short shallow trickle in a compact trough with a few low grass tufts.',
      colors: ['#7d7f88', '#3f424c', '#b9bec9', '#eef1f7'],
      params: { length: 1.85, slope: 0.24, channel: 0.38, flow: 1.2, grassHeight: 0.78, blades: 4, bend: 1.25, splash: 8, foam: 0.35 },
      parts: {
        grass: { colors: ['#4d9a52', '#25613a', '#a9e58a'] },
        chute: { colors: ['#8a7b68', '#473c30', '#cdbb9d'] },
      },
    },
    flashFlood: {
      about: 'A huge fast storm surge tears down a long steep chute with heavy spray.',
      colors: ['#9a5e2c', '#4a2a16', '#f0a04a', '#ffe7b8'],
      params: { length: 2.95, slope: 0.48, channel: 0.62, flow: 1.32, grassHeight: 1.3, blades: 9, bend: 1.6, splash: 30, foam: 0.95 },
      parts: {
        grass: { colors: ['#6c9a3e', '#32592a', '#c6d977'] },
        chute: { colors: ['#6d5d4d', '#3a2f25', '#b59e80'] },
      },
    },
  },
  build(fx) { buildScene(fx as Fx<Param>, false); },
  reduced(fx) { buildScene(fx as Fx<Param>, true); },
});
