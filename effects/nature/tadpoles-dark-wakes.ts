import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { tadpole } from '../../shapes/tadpoles-dark-wakes.ts';

type Params = 'count' | 'radius' | 'laps' | 'tail' | 'tailWidth' | 'wake' | 'wakeWidth' | 'wriggle' | 'body';

const DURATION = 3;
const RELEASE = 0.55;
/** The orbit lies in the tilted plane spanned by x and (0, 1, -1): every point keeps z = -y, so its floor
 *  shadow sits directly under it in the floor view and at the same spot in the flat projection. */
const Q = Math.SQRT1_2;

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, laps, tail, tailWidth, wake, wakeWidth, wriggle, body } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.min(6, Math.max(2, Math.round(count * (0.7 + 0.3 * fx.intensity))));
  const circuits = Math.max(1, Math.round(laps));
  const spin = fx.rand.range(0, TAU);
  const waveAmp = wriggle * k * (calm ? 0.4 : 1);
  const vanish = {
    size: (u: number): number => Math.max(0, 1 - 3 * u) ** 1.2,
    alpha: (u: number): number => Math.max(0, 1 - 2.7 * u) ** 1.4,
  };
  const wakeColor = fx.recoloured('wakes')
    ? (['secondary', 'secondary', 'primary'] as const)
    : (['dark', 'dark', 'secondary'] as const);

  for (let i = 0; i < n; i++) {
    const lane = 0.58 + 0.42 * ((i + 0.5) / n);
    const R = radius * lane;
    const H = 0.92 * R;
    const start = spin + (TAU * i) / n + fx.rand.range(-0.28, 0.28);
    const phase = fx.rand.range(0, TAU) + i * 1.7;
    const bodyR = body * k * (0.86 + 0.16 * lane);
    const bodySpan = 0.68 * bodyR;
    const bodyArc = bodySpan / Math.max(0.4, R);
    const tailArc = (tail * k) / Math.max(0.4, R);
    const wakeArc = (wake * k) / Math.max(0.4, R);
    const sink = 0.07 * k;

    const angle = (u: number): number => start + TAU * circuits * u;
    // A point on the orbit plane: r off the orbital radius, t along the direction of travel.
    const plane = (a: number, dr: number, dt: number): Vec3 => {
      const c = Math.cos(a), s = Math.sin(a);
      const rr = R + dr;
      const lift = Q * (rr * s + dt * c);
      return [rr * c - dt * s, H + lift, -(H + lift)];
    };
    const heading = (u: number): number => {
      const a = angle(u);
      return Math.atan2(Q * Math.cos(a), -Math.sin(a));
    };

    // Short dark wake: a low, ink-dark plume sliding out behind the body under the bright tail.
    const wakePath = (s: number, u: number): Vec3 => {
      const a = angle(u) - 0.7 * bodyArc - wakeArc * (1 - s);
      const w = Math.sin(TAU * 1.6 * (1 - s) + phase + 0.6 + TAU * circuits * 2 * u);
      const amp = waveAmp * 0.32 * s ** 1.3;
      const p = plane(a, amp * w + wakeWidth * k * 0.34, 0);
      return [p[0], p[1] - sink, p[2]];
    };
    fx.ribbon({
      name: 'wakes',
      close: vanish,
      path: wakePath,
      segments: 18,
      width: wakeWidth * k,
      taper: s => Math.pow(s, 0.72) * (0.82 + 0.18 * Math.sin(Math.PI * s)),
      color: wakeColor,
      alpha: soft ? 0.96 : 1,
      glow: 0,
    });

    // Bright wriggling tail: a side-to-side fin ribbon swaying out from the rear of the body.
    const tailPath = (s: number, u: number): Vec3 => {
      const a = angle(u) - bodyArc - tailArc * (1 - s);
      const w = Math.sin(TAU * 2.15 * (1 - s) + phase + TAU * circuits * 2 * u);
      const amp = waveAmp * (0.72 + 0.3 * lane) * (1 - s) ** 1.25;
      return plane(a, amp * w, 0);
    };
    fx.ribbon({
      name: 'tails',
      close: vanish,
      path: tailPath,
      segments: 26,
      width: tailWidth * k * (calm ? 0.92 : 1),
      taper: s => Math.pow(s, 0.5) * (0.6 + 0.4 * Math.sin(Math.PI * s)),
      color: ['accent', 'accent', 'primary', 'core'],
      alpha: 1,
      glow: soft ? 0.55 : 0,
    });

    // Tadpole body: the circling creature itself.
    fx.shape(tadpole, {
      name: 'tadpoles',
      close: vanish,
      pos: u => plane(angle(u), 0, 0),
      size: u => bodyR * (calm ? 1 : 1 - 0.04 * Math.sin(TAU * circuits * 2 * u + phase)),
      rot: heading,
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: 0,
      p: { eye: 0.13, rim: 0.5 },
    });

    // Floor contact: a dark ripple ring breathing on the pond floor right below the tadpole.
    const ripple = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * (u * circuits) + i * 2.13);
    fx.shape(ring, {
      name: 'shadows',
      space: 'ground',
      close: vanish,
      pos: (u): [number, number] => {
        const p = plane(angle(u), 0, 0);
        return [p[0], -p[2] - bodyR * 0.5];
      },
      size: bodyR * 2.05,
      color: 'dark',
      color2: 'secondary',
      alpha: soft ? u => 0.72 * (0.72 + 0.28 * (1 - ripple(u))) : 1,
      glow: 0,
      p: {
        radius: u => (calm ? 0.62 : 0.42 + 0.38 * ripple(u)),
        width: u => (calm ? 0.08 : 0.015 + 0.12 * (1 - ripple(u))),
        bloom: soft ? 0.25 : 0.1,
      },
    });
  }

  fx.sound('bubble', { loop: true, volume: 0.16, pitch: 1.3 });
}

export default defineEffect({
  id: 'nature.tadpoles-dark-wakes',
  title: 'Tadpoles leaving short dark wakes',
  category: 'nature',
  kind: 'trail',
  objects: ['tadpoles'],
  use: 'Place at the middle of a pond or shallow pool for tadpoles circling with bright wriggling tails and short dark wakes trailing behind them; set objects: false for the circling tails and wakes alone.',
  find: {
    en: [
      'tadpoles leave short dark trails',
      'tadpoles leaving short dark wakes',
      'circling tadpoles dark wake trails',
      'tadpoles wriggling bright tails',
      'pond tadpoles with dark wakes',
      'tadpole school circling',
    ],
    zh: ['蝌蚪留下短短的黑色尾迹', '绕圈的蝌蚪', '蝌蚪摆动亮尾', '池塘蝌蚪游动', '蝌蚪游过留下黑尾迹'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.74,
  extentMax: 2.9,
  center: [0, 1.14],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of tadpoles circling the pond, rounded to a whole number.' },
    radius: { default: 1.3, min: 0.95, max: 1.7, about: 'Radius of the circling orbit in effect units.' },
    laps: { default: 1, min: 1, max: 2, about: 'Whole circuits each tadpole swims per loop, rounded to the nearest circuit.' },
    tail: { default: 0.95, min: 0.55, max: 1.35, about: 'Length of the bright wriggling tail behind each tadpole in effect units.' },
    tailWidth: { default: 0.14, min: 0.09, max: 0.21, about: 'Width of the bright tail ribbon in effect units.' },
    wake: { default: 0.62, min: 0.34, max: 0.95, about: 'Length of the short dark wake trailing behind each tadpole in effect units.' },
    wakeWidth: { default: 0.32, min: 0.18, max: 0.42, about: 'Width of the dark wake ribbon in effect units.' },
    wriggle: { default: 0.115, min: 0.04, max: 0.21, about: 'Side-to-side wriggle amplitude of the tails and wakes in effect units.' },
    body: { default: 0.23, min: 0.15, max: 0.31, about: 'Half-size of each tadpole body in effect units.' },
  },
  variants: {
    goldenPond: {
      about: 'Warm gold tadpoles circle slowly with long tails and wide dark wakes in a sunlit pond.',
      colors: ['#ffc46b', '#b3591b', '#ffe9a8'],
      speed: 0.85,
      params: { count: 3, radius: 1.5, tail: 1.2, tailWidth: 0.2, wake: 0.85, wakeWidth: 0.32, wriggle: 0.15, body: 0.25 },
    },
    inkCloud: {
      about: 'A murky school of five small tadpoles leaves broad, lingering plumes of dark ink.',
      colors: ['#4de0d0', '#0f4a5a', '#b7fff4'],
      params: { count: 5, radius: 1.1, tail: 0.62, tailWidth: 0.12, wake: 0.95, wakeWidth: 0.42, wriggle: 0.17, body: 0.17 },
    },
    fryShoal: {
      about: 'Tiny quick fry dart in a tight ring with short tails and brief dark wakes.',
      colors: ['#ff9ad5', '#5a2b8c', '#fff0fb'],
      speed: 1.35,
      params: { count: 5, radius: 1.0, body: 0.15, tail: 0.58, tailWidth: 0.09, wake: 0.38, wakeWidth: 0.2, wriggle: 0.09 },
    },
    moonPond: {
      about: 'Pale blue moonlit tadpoles glide slowly with long lazy tails and soft deep wakes.',
      colors: ['#9bb8ff', '#2b3a8c', '#e8f0ff'],
      speed: 0.7,
      params: { count: 3, radius: 1.42, laps: 1, tail: 1.3, tailWidth: 0.14, wake: 0.78, wakeWidth: 0.26, wriggle: 0.2, body: 0.24 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
