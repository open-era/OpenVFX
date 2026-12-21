import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { powderBrush } from '../../shapes/powder-brush.ts';

type Control = 'travel' | 'radius' | 'lanes' | 'width' | 'spread' | 'tufts' | 'powder' | 'dust' | 'gleam';

const DURATION = 2;
const ROLL_A = 0.13;
const ROLL_B = 1.3;
const EXIT_A = 1.32;
const EXIT_B = 1.54;
const GROUPS = 5;

const PALETTES: Role[][] = [
  ['secondary', 'primary', 'accent', 'primary'],
  ['primary', 'accent', 'core', 'accent'],
  ['secondary', 'accent', 'primary', 'secondary'],
  ['accent', 'primary', 'secondary', 'primary'],
  ['primary', 'secondary', 'accent', 'core'],
];
const FALLBACK: Role[] = ['primary', 'primary'];

const sstep = (a: number, b: number, x: number): number => ease.smooth(clamp01((x - a) / (b - a)));

/** ease.inOut is symmetric, so its inverse is closed form on both halves. */
function invInOut(y: number): number {
  const t = clamp01(y);
  return t < 0.5 ? Math.sqrt(t * 0.5) : 1 - Math.sqrt((1 - t) * 0.5);
}

interface Lane {
  q: number;
  seed1: number;
  seed2: number;
  laneW: number;
  lateral: (s: number) => number;
  river: (s: number) => number;
  taper: (s: number) => number;
}

function buildRoll(fx: Fx<Control>, calm: boolean): void {
  const { travel, radius, lanes, width, spread, tufts, powder, dust, gleam } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pathL = travel * k * (calm ? 0.62 : 1);
  const xa = -0.5 * pathL;
  const xb = 0.5 * pathL;
  const R = radius * k;
  const rollWindow = ROLL_B - ROLL_A;
  const rollAt = (t: number): number => ease.inOut(clamp01((t - ROLL_A) / rollWindow));
  const xAt = (t: number): number => xa + pathL * rollAt(t);
  const enter = (t: number): number => ease.outCubic(clamp01(t / 0.09));
  const leave = (t: number): number => 1 - ease.inOut(clamp01((t - EXIT_A) / (EXIT_B - EXIT_A)));
  const brushSize = (t: number): number => R * enter(t) * leave(t);
  const shown = (t: number): number => enter(t) * leave(t);
  const lay = (t: number): number => enter(t) * (1 - sstep(1.36, 1.84, t));
  const settle = (t: number): number => 1 - sstep(1.48, 1.86, t);

  // The brush drum rolls clockwise as it moves right, without slipping.
  fx.shape(powderBrush, {
    name: 'brush', dur: DURATION,
    pos: (u) => {
      const t = u * DURATION;
      return [xAt(t), R + 0.62 * R * (1 - leave(t))];
    },
    size: (u) => Math.max(0.001, brushSize(u * DURATION)),
    alpha: (u) => (brushSize(u * DURATION) > 0.004 ? 1 : 0),
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    p: { turn: (u) => (xAt(u * DURATION) - xa) / R, tufts: Math.round(tufts), bend: calm ? 0.08 : 0.2 },
  });

  // Soft pressed-powder patch under the drum, trailing along the floor.
  fx.shape(disc, {
    name: 'contact', space: 'ground', dur: DURATION,
    pos: (u) => [xAt(u * DURATION), 0],
    size: [(u) => R * 1.3 * shown(u * DURATION), (u) => R * 0.5 * shown(u * DURATION)],
    alpha: (u) => 0.4 * shown(u * DURATION),
    color: 'primary', color2: 'secondary', glow: 0, p: { radius: 0.8, hole: -0.1, bloom: 0 },
  });

  // Parallel powder streaks laid on the floor behind the drum, fanning out as they age.
  const n = Math.max(1, Math.round(lanes));
  const baseW = width * k;
  const laneDefs: Lane[] = [];
  for (let i = 0; i < n; i += 1) {
    const q = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const seed1 = fx.rand.range(0, TAU);
    const seed2 = fx.rand.range(0, TAU);
    const laneW = baseW * (0.82 + 0.18 * fx.rand.range(0.7, 1.1)) * (1 - 0.22 * Math.abs(q));
    const reach = spread * k * (0.82 + 0.18 * fx.rand.range(0.6, 1.1));
    const lateral = (s: number): number => q * reach * (0.26 + 0.74 * (1 - s));
    const river = (s: number): number => 0.028 * k * Math.sin(s * 8.5 + seed1) * (0.4 + 0.6 * Math.abs(q));
    const taper = (s: number): number => {
      const tailPinch = 0.16 + 0.84 * sstep(0, 0.26, s);
      const heave = 0.78 + 0.22 * Math.sin(s * 29 + seed2 + q * 1.7);
      const dry = 0.55 + 0.45 * sstep(0.28, 0.62, 0.5 + 0.5 * Math.sin(s * 11 + seed1 * 1.3));
      return tailPinch * heave * dry;
    };
    laneDefs.push({ q, seed1, seed2, laneW, lateral, river, taper });
    const palette: Role[] = PALETTES[i % PALETTES.length] ?? FALLBACK;
    fx.ribbon({
      name: 'streaks', space: 'ground', dur: DURATION,
      head: (u) => rollAt(u * DURATION), tail: 0, segments: 44,
      path: (s) => [xa + s * pathL, lateral(s) + river(s)],
      width: (u) => laneW * lay(u * DURATION),
      alpha: (u) => settle(u * DURATION),
      taper,
      color: palette,
      glow: soft ? 0.18 : 0,
    });
  }

  // Bright broken highlight ribbons riding the middle lanes.
  const gl = Math.max(1, Math.floor(n / 2));
  const second = Math.max(0, gl - 1);
  const glintLanes = n > 1 && second !== gl ? [gl, second] : [gl];
  for (const li of glintLanes) {
    const lane = laneDefs[li];
    if (lane) {
      const gw = Math.max(0.02 * k, lane.laneW * (0.16 + 0.34 * gleam));
      fx.ribbon({
        name: 'gleam', space: 'ground', dur: DURATION,
        head: (u) => rollAt(u * DURATION), tail: 0, segments: 44,
        path: (s) => [xa + s * pathL, lane.lateral(s) + lane.river(s) + 0.012 * k * Math.sin(s * 17 + lane.seed2)],
        width: (u) => gw * lay(u * DURATION),
        alpha: (u) => settle(u * DURATION),
        taper: (s) => {
          const glint = Math.max(0, Math.sin(s * 23 + lane.seed1 * 2.1));
          return lane.taper(s) * glint * glint * (0.25 + 0.75 * s);
        },
        color: ['accent', 'core', 'accent', 'core'],
        glow: soft ? 0.6 : 0,
      });
    }
  }

  // Powder puffs and loose grains kicked up from the contact line as the drum passes each spot.
  const puffsPer = Math.max(1, Math.round((dust * fx.intensity) / GROUPS));
  const grainsPer = Math.max(1, Math.round((powder * fx.intensity) / GROUPS));
  const segLen = pathL / GROUPS;
  const bump = calm ? 0.6 : 1;
  for (let g = 0; g < GROUPS; g += 1) {
    const c0 = g / GROUPS;
    const c1 = (g + 1) / GROUPS;
    const xg = xa + 0.5 * (c0 + c1) * pathL;
    const tStart = ROLL_A + rollWindow * invInOut(c0);
    const span = Math.max(0.05, rollWindow * (invInOut(c1) - invInOut(c0)));
    const reachR = Math.min(R * 0.62, segLen * 0.5);

    fx.sprites({
      name: 'puffs', sprite: 'puff', at: tStart, emit: span,
      count: puffsPer, life: [0.34, 0.62],
      from: { shape: 'disc', at: [xg, 0.1 * k], r: reachR },
      flight: { from3d: { shape: 'sphere', at: [xg, 0.1 * k, 0], r: reachR }, tilt: 0.7, dragZ: 1.8 },
      dir: Math.PI / 2, spread: 1.8,
      speed: [0.28 * k * bump, 0.85 * k * bump],
      gravity: 0.3, drag: 1.8,
      size: [0.07 * k, 0.15 * k],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.62, 0.85], [0.85, 0], [1, 0]),
      alpha: 0.8,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.16 : 0,
    });

    fx.sprites({
      name: 'grains', sprite: 'mote', at: tStart, emit: span,
      count: grainsPer, life: [0.24, 0.44],
      from: { shape: 'disc', at: [xg, 0.05 * k], r: reachR * 0.9 },
      flight: { from3d: { shape: 'sphere', at: [xg, 0.05 * k, 0], r: reachR * 0.85 }, tilt: 0.82, dragZ: 0.7 },
      dir: Math.PI / 2, spread: 1.5,
      speed: [1.2 * k * bump, 3.0 * k * bump],
      gravity: 5.2, drag: 0.9,
      size: [0.045 * k, 0.09 * k],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.65, 0.7], [0.85, 0], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0,
    });
  }

  fx.sound('whoosh', { at: ROLL_A, volume: 0.5 });
  fx.sound('hiss', { at: ROLL_A + 0.12, volume: 0.3, pitch: 0.85 });
}

export default defineEffect({
  id: 'earth.powder-brush-roll',
  title: 'Rolling brush lays powder streaks',
  category: 'earth',
  use: 'Play along a patch of floor when a cylindrical roller brush rolls across it, laying fanning streaks of coloured powder and kicking up a little dust.',
  find: {
    en: ['rolling brush leaves powder streaks', 'bristle roller lays powder trails', 'roller brush smears coloured powder', 'powder streaks behind rolling brush', 'drum brush drags powder lines'],
    zh: ['滚刷留下粉末条纹', '滚动毛刷拖出彩色粉末', '滚筒刷拖粉痕', '滚刷粉末拖尾'],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.3,
  center: [0, 0.4],
  kind: 'trail',
  objects: ['brush'],
  elemental: true,
  params: {
    travel: { default: 3.3, min: 2.3, max: 4.2, about: 'Ground distance the brush rolls from left to right.' },
    radius: { default: 0.46, min: 0.32, max: 0.62, about: 'Radius of the bristle drum.' },
    lanes: { default: 5, min: 3, max: 8, about: 'Number of powder streaks laid behind the brush; rounded to a whole number.' },
    width: { default: 0.16, min: 0.1, max: 0.24, about: 'Width of each powder streak.' },
    spread: { default: 0.46, min: 0.24, max: 0.7, about: 'How far the streaks fan out across the floor as they age.' },
    tufts: { default: 20, min: 10, max: 28, about: 'Number of bristle tufts around the drum; rounded to a whole number.' },
    powder: { default: 44, min: 16, max: 68, about: 'Number of loose powder grains kicked up along the pass.' },
    dust: { default: 20, min: 8, max: 32, about: 'Number of powder puffs lifting off behind the brush.' },
    gleam: { default: 0.55, min: 0.15, max: 1, about: 'Width and brightness of the powder highlight lines.' },
  },
  variants: {
    chalkDust: {
      about: 'A quick light pass scatters cool chalk dust in thin pale streaks and a wide cloud.',
      colors: ['#f2f6ff', '#9db4d8', '#ffcf66'],
      speed: 1.15,
      params: { travel: 2.9, width: 0.12, spread: 0.36, lanes: 4, dust: 28, powder: 56, gleam: 0.7 },
    },
    saffronRoller: {
      about: 'A broad heavy roller drags thick saffron powder in a dense warm swathe.',
      colors: ['#ffb43b', '#a84a1c', '#ffe28a'],
      speed: 0.8,
      params: { travel: 4, radius: 0.6, width: 0.23, spread: 0.64, lanes: 7, tufts: 26, dust: 14, powder: 32 },
    },
    rosePigment: {
      about: 'A fast fine-bristled pass fans many narrow magenta and violet pigment lines.',
      colors: ['#ff4fa3', '#7a2bd6', '#ffd1f0'],
      speed: 1.35,
      params: { travel: 2.6, lanes: 8, width: 0.1, spread: 0.5, tufts: 12, powder: 64, dust: 12 },
    },
    powderOnly: {
      about: 'Loose cyan powder streaks and dust trail across the floor with the brush hidden, for games that draw their own roller.',
      colors: ['#8be9ff', '#2c6bd6', '#e8fbff'],
      params: { dust: 24, powder: 50, spread: 0.5, lanes: 6 },
      parts: { brush: { off: true } },
    },
  },
  build(fx) {
    buildRoll(fx, false);
  },
  reduced(fx) {
    buildRoll(fx, true);
  },
});
