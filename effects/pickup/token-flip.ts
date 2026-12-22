import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { burst } from '../../shapes/basic.ts';
import { flipToken } from '../../shapes/flip-token.ts';

type Knob = 'count' | 'radius' | 'spread' | 'travel' | 'turns' | 'lineWidth' | 'depth' | 'stagger';

// Built in space: each token is an upright plate turned outward with its lane and leaning slightly back, and the
// whole row fans through depth — outer lanes stand nearer or farther from the viewer — while the climb and the
// twin rails carry every token back in depth as it rises. Flat hosts drop z and facing, so the 2D picture is
// the exact same fan of tokens and rails.
const LANE_Z = 0.4;
const CLIMB_Z = 0.55;
const LANE_YAW = 0.42;
const LEAN = 0.16;

function sequence(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { count, radius, spread, travel, turns, lineWidth, depth, stagger } = fx.p as Record<Knob, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const opening = keys([0, 0], [0.1, 0.82], [0.19, 1.06], [0.27, 1], [0.73, 1], [0.8, 1.05], [0.96, 0]);
    const trace = keys([0, 0], [0.15, 1], [0.49, 1], [0.76, 0]);
    const sweep = (u: number) => ease.outCubic(Math.min(1, u / 0.74));
    const climbZ = CLIMB_Z * k * (calm ? 0.35 : 1);
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const at = stagger * i / (n - 1);
      const dur = 1.12;
      const tilt = fx.rand.range(-0.13, 0.13) - lane * 0.14;
      const drift = fx.rand.range(-0.08, 0.08);
      const reach = k * travel * (calm ? 0.22 : 1);
      const x = lane * spread * k;
      const y = k * (0.67 - 0.58 * lane * lane + drift);
      const fit = Math.min(1, 3.4 / n, 1.48 * spread / (n - 1));
      const r = radius * k * fit * (1 - 0.1 * Math.abs(lane));
      const pos = (s: number): [number, number] => [
        x * (1 - (calm ? 0 : 0.38) * (1 - s) ** 2), y - reach * (1 - s),
      ];
      // Depth toward the viewer: lanes fan out in z, and the climb carries each plate back as it rises.
      const zAt = (s: number): number => k * lane * LANE_Z - climbZ * s;
      const yaw = lane * LANE_YAW;
      const cosLean = Math.cos(LEAN);
      const facing: Vec3 = [Math.sin(yaw) * cosLean, Math.sin(LEAN), Math.cos(yaw) * cosLean];
      const roll = fx.rand.range(0.56, 0.71);
      const turn = (u: number) => {
        const t = Math.min(1, u / roll);
        return calm ? 0.38 * Math.sin(Math.PI * t) : Math.round(turns) * Math.PI * t * (2 - t);
      };
      // The two rails follow the very same curve as the centre of the moving token.
      for (const sign of [-1, 1]) {
        const path = (s: number, u: number): [number, number, number] => {
          const [px, py] = pos(s);
          const gap = Math.min(1, (sweep(u) - s) * 4.5);
          return [px + sign * r * (0.16 + 0.34 * s) * gap, py, zAt(s)];
        };
        const rails = {
          name: 'lines', at, dur, path, head: sweep, segments: 18,
          tail: (u: number) => Math.min(1, Math.max(0, (u - 0.24) / 0.52) ** 2),
          taper: (s: number) => 0.55 + 0.45 * s,
        };
        const width = lineWidth * k * (flat ? 1.65 : 1.25) * (sign < 0 ? 1 : 0.78);
        if (!flat) fx.ribbon({ ...rails, width: u => 2.9 * width * trace(u), color: 'primary', alpha: 0.32, glow: 1 });
        fx.ribbon({ ...rails, width: u => width * trace(u),
          color: ['secondary', 'primary', 'accent', 'core'], glow: 0.82 });
      }
      fx.shape(flipToken, {
        name: 'tokens', at, dur, facing, pos: (u: number): [number, number, number] => {
          const s = sweep(u);
          const [px, py] = pos(s);
          return [px, py, zAt(s)];
        }, size: u => r * opening(u),
        rot: u => tilt * (1.6 - sweep(u)), color: 'primary', color2: 'secondary', color3: 'accent',
        p: { turn, depth }, glow: 0.08,
      });
      // The glint pops on the token's own face plane, just proud of it in depth.
      const lockS = sweep(Math.min(1, roll));
      fx.shape(burst, {
        name: 'glints', at: at + dur * roll, dur: 0.25,
        pos: [x + 0.53 * r, y + 0.57 * r, zAt(lockS) + 0.06 * k], facing,
        size: u => r * 0.62 * Math.sin(Math.PI * Math.sqrt(u)), rot: u => tilt + u * 0.28,
        color: 'core', color2: 'accent', p: { spikes: 4, inner: 0.13, sharp: 3, radius: 0.87, jitter: 0 }, glow: 0.9,
      });
      fx.sound('coin', { at: at + dur * roll, pitch: 0.92 + 0.09 * i, volume: 0.66 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'pickup.token-flip',
  title: 'Tokens flipping with glowing lines',
  category: 'pickup',
  use: 'Play at the centre of a reward reveal to fan out a row of spinning tokens on twin lines of light.',
  find: {
    en: ['tokens flipping with glowing lines', 'coin flip trails', 'spinning chips', 'reward token reveal', 'luminous coin streaks'],
    zh: ['代币翻转带发光线条', '金币翻转光轨', '旋转筹码', '奖励代币亮相'],
  },
  events: ['pickup.coin', 'score.gain'],
  timing: 'once', duration: 1.4, extent: 1.95, extentMax: 2.65,
  kind: 'trail', objects: ['tokens'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of tokens in the fan.' },
    radius: { default: 0.59, min: 0.42, max: 0.7, about: 'Size of each token before fitting it into the row.' },
    spread: { default: 1.2, min: 1, max: 1.65, about: 'Distance from the centre to the outer lanes.' },
    travel: { default: 1.6, min: 1.05, max: 2.15, about: 'Length of the climb along the luminous rails.' },
    turns: { default: 3, min: 1, max: 5, about: 'Number of half turns before the face locks in place.' },
    lineWidth: { default: 0.079, min: 0.045, max: 0.14, about: 'Width of the bright line running beneath each token.' },
    depth: { default: 0.15, min: 0.08, max: 0.24, about: 'Thickness of the ridged token edge during the flip.' },
    stagger: { default: 0.18, min: 0.04, max: 0.28, about: 'Time in seconds between the first and last launches.' },
  },
  variants: {
    jackpot: { about: 'Five golden tokens cascade across a wide payout display.', colors: ['#ffc44b', '#9a381c', '#fff199'], params: { count: 5, spread: 1.65, stagger: 0.27, travel: 2 } },
    duel: { about: 'Two heavy blue chips turn over once for a head-to-head result.', colors: ['#1ee7fc', '#193285', '#cffff8'], params: { count: 2, radius: 0.7, turns: 1, depth: 0.23, spread: 1 }, speed: 0.82 },
    quick: { about: 'A compact rapid flip with short fine lines for frequent bonuses.', scale: 0.76, speed: 1.34, params: { stagger: 0.05, lineWidth: 0.05, travel: 1.1, turns: 2 }, parts: { glints: { off: true } } },
  },
  build: sequence(false), reduced: sequence(true),
});
