import { clamp01, defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { hangingThread, threadLight, slidingPearl } from '../../shapes/light-sliding-strings.ts';

type Params = 'count' | 'span' | 'length' | 'sway' | 'radius' | 'tail' | 'thread' | 'rush';

function strings(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const n = Math.round(p.count);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.25, 0.84], [0.78, 0]) };
  const phase = fx.rand.range(0, 1);
  for (let i = 0; i < n; i++) {
    const lane = i / (n - 1);
    const x = p.span * (lane - 0.5);
    const zBase = (lane - 0.5) * p.span * 0.45 + (i % 2 === 0 ? -0.35 : 0.35) + fx.rand.range(-0.08, 0.08);
    const drop = p.length * (1 - 0.18 * Math.abs(2 * lane - 1) - fx.rand.range(0, 0.09));
    const start = (phase + 0.382 * i + fx.rand.range(-0.05, 0.05)) % 1;
    const r = p.radius * k * fx.rand.range(0.83, 1.08);
    const travel = (u: number) => (start + u + 1) % 1;
    const slide = (u: number) => calm ? 0.16 + start * 0.7 : travel(u) ** p.rush;
    const point = (s: number, u: number): [number, number, number] => [
      x + p.sway * s * Math.sin(TAU * (u + lane * 0.3 + phase - 0.13 * s)) * (calm ? 0.07 : 1),
      p.length * 0.48 - drop * s,
      zBase + 0.06,
    ];
    const pos = (u: number) => point(slide(u), u);
    const bead = (u: number) => r * (calm ? 0.9 + 0.1 * Math.sin(TAU * travel(u))
      : clamp01(Math.min(travel(u) * 8, (1 - travel(u)) * 9)));
    const color = i % 2 ? 'accent' : 'primary';

    const size = 2.75 * r;
    const y = p.length * 0.48 - drop * 0.5;
    fx.shape(hangingThread, {
      name: 'strings', dur: 2, facing: 'upright', pos: [x, y, zBase], size: [0.9, drop * 0.5 + 0.52],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        reach: drop, width: p.thread * k * (flat ? 1.55 : 1.15), tip: r * 0.56,
        angle: u => TAU * (u + lane * 0.3 + phase),
        swing: p.sway * (calm ? 0.07 : 1),
      },
      close: { size: close.size, alpha: close.size },
    });
    fx.shape(threadLight, {
      name: 'trails', dur: 2, facing: 'upright', pos: [x, y, zBase + 0.03], size: [1, drop * 0.5 + 0.6],
      color: 'secondary', color2: color, color3: 'core',
      p: {
        reach: drop, width: bead, streak: p.tail, along: slide,
        angle: u => TAU * (u + lane * 0.3 + phase),
        swing: p.sway * (calm ? 0.07 : 1),
      },
      close: { alpha: close.size, size: close.size },
    });
    fx.shape(slidingPearl, {
      name: 'beads', dur: 2, pos, size: u => size * bead(u) / r, color, color2: 'core',
      color3: 'secondary', glow: 0.18, close,
    });
  }
  fx.sound('sparkle', { volume: 0.23, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.sliding-strings',
  title: 'Light sliding down hanging strings',
  category: 'light',
  use: 'Centre a curtain of gently swaying strings over a doorway or reward panel to send lights sliding down them.',
  find: {
    en: ['light sliding down hanging strings', 'falling lights on cords', 'cascading light curtain'],
    zh: ['光珠沿吊线滑落', '垂挂灯串', '流光帘'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: 2,
  release: 0.42,
  extent: 2.35,
  extentMax: 3.35,
  kind: 'pathpulse',
  objects: ['strings'],
  params: {
    count: { default: 5, min: 2, max: 5, about: 'How many strings carry lights.' },
    span: { default: 3.5, min: 2.6, max: 4.8, about: 'Distance between the outer anchors.' },
    length: { default: 4, min: 2.4, max: 5.2, about: 'Maximum hanging length.' },
    sway: { default: 0.2, min: 0, max: 0.38, about: 'Sideways swing at the tips, 0 for still cords.' },
    radius: { default: 0.18, min: 0.12, max: 0.25, about: 'Radius of each sliding light.' },
    tail: { default: 1.1, min: 0.45, max: 2, about: 'Length of the streak behind each bead.' },
    thread: { default: 0.07, min: 0.04, max: 0.1, about: 'Thickness of the cords.' },
    rush: { default: 1.35, min: 0.8, max: 2.1, about: 'Higher values accelerate the lights more near the bottom.' },
  },
  variants: {
    slidingCoins: {
      about: 'Large golden discs slide on short threads for a coin reward.',
      colors: ['#ffbf19', '#b56517', '#ffdf43', '#fff6cc'],
      params: { count: 4, radius: 0.25, tail: 0.48, sway: 0, length: 3 },
      parts: { strings: { off: true } },
    },
    icicles: {
      about: 'Fine icy drops trace a dense fringe of frozen strands.',
      colors: ['#57d9ff', '#4275df', '#c6faff'], params: { span: 2.6, sway: 0, radius: 0.12, tail: 2 }, speed: 1.5,
    },
    lanterns: {
      about: 'Three coral lights drift along thick swinging cords for a festival.',
      colors: ['#ff5945', '#952383', '#ffd170'], params: { count: 3, thread: 0.08, sway: 0.38, radius: 0.23 }, speed: 0.6,
    },
    swayingCords: {
      about: 'Thick hanging cords sway rhythmically in a walking cadence with faint glints.',
      colors: ['#d9b88c', '#8c6844', '#f2dec0', '#fff4e0'],
      params: { count: 5, span: 3.4, length: 4.8, sway: 0.38, thread: 0.1, radius: 0.12, tail: 0.5 },
      speed: 1.15,
      parts: { beads: { size: 0.45 }, trails: { off: true } },
    },
    tubeBeads: {
      about: 'Bright light beads slide smoothly down rigid glowing vertical tubes.',
      colors: ['#38e8ff', '#1b6ca8', '#a8f9ff', '#ffffff'],
      params: { count: 2, span: 2.6, length: 4.4, sway: 0, thread: 0.1, radius: 0.24, tail: 0.65, rush: 1.0 },
      speed: 1.1,
    },
    foilStrands: {
      about: 'Bright silver foil strips sway and flash as small glints slide down them.',
      colors: ['#edf5ff', '#667f99', '#ffffff', '#ffe9a8'],
      params: { count: 5, span: 3.6, length: 4.4, sway: 0.38, radius: 0.16, tail: 0.5, thread: 0.1, rush: 1.9 },
      speed: 1.7,
      glow: 1.35,
      parts: { strings: { size: 1.5 }, beads: { size: 0.65 }, trails: { opacity: 0.9 } },
    },
    pistonGlint: {
      about: 'Bright glints slide down rigid polished steel shafts in a steady pumping cadence.',
      colors: ['#e2edf8', '#5d7186', '#b9d0e4', '#ffd66e'],
      params: { count: 2, span: 2.8, length: 3, sway: 0, radius: 0.13, tail: 0.65, thread: 0.1, rush: 2.1 },
      speed: 1.5,
      glow: 1.1,
      parts: { strings: { size: 1.5 }, beads: { size: 1.2 } },
    },
  },
  build: fx => strings(fx, false),
  reduced: fx => strings(fx, true),
});
