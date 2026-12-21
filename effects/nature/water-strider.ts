import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { footLens, skateWave, striderShell } from '../../shapes/water-strider.ts';

const crossing = 2.4;
const duration = 3;
type Param = 'distance' | 'span' | 'body' | 'steps' | 'dimple' | 'radius' | 'linger' | 'width';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function skate(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { distance, span, body, steps, dimple, radius, linger, width } = fx.p as Record<Param, number>;
    const stride = distance * (calm ? 0.36 : 1);
    const cycles = Math.round(steps * (calm ? 0.5 : 1));
    const heading = 0.48 + (fx.rand.next() - 0.5) * 0.34;
    const c = Math.cos(heading), s = Math.sin(heading);
    const strength = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * TAU;
    const across = (u: number) => (calm ? 0.032 : 0.115) * Math.sin(phase + u * TAU);
    const point = (u: number, a: number, b: number): Vec2 => {
      const x = stride * (u - 0.5) + a;
      const y = across(u) + b;
      return [x * c - y * s, x * s + y * c];
    };
    const show = (u: number) => smooth(u / 0.085) * smooth((1 - u) / 0.115);
    const stroke = width * strength * (fx.look.theme.pixel > 0 ? 1.18 : 1);
    // Shoulder, knee, and contact coordinates in the insect's forward/lateral frame.
    const joints = [
      [0.42, 0.66, 0.34, 0.84, 0.65],
      [0.19, 0.31, 0.64, -0.10, 1.29],
      [-0.08, -0.61, 0.34, -1.15, 0.78],
    ] as const;
    const legs: ((v: number, u: number) => Vec2)[] = [];
    for (const side of [-1, 1]) {
      for (let j = 0; j < joints.length; j++) {
        const [root, kneeX, kneeY, toeX, toeY] = joints[j]!;
        const shift = ((side === 1 ? j : j + 1) % 2) * 0.5 + 0.045 * j;
        const reach = span * (0.96 + 0.08 * fx.rand.next());
        const land = (i: number) => (i + shift) / cycles;
        const footprint = (i: number) => point(Math.min(1, land(i) + 0.29 / cycles), toeX * reach, side * toeY * reach);
        // A foot holds for 58% of its stroke. Its wake remains anchored after lift-off.
        // Only the long middle oars push hard enough to send a wave out across the pond.
        const first = Math.ceil(0.085 * cycles - shift);
        const last = Math.floor(0.885 * cycles - shift);
        for (let i = first; j === 1 && i <= last; i++) {
          const start = land(i);
          const at = start * crossing;
          const life = Math.min(linger * (0.9 + fx.rand.next() * 0.1), duration - at - 0.05);
          const r = radius * (calm ? 0.76 : 1);
          fx.shape(skateWave, {
            name: 'ripples', space: 'ground', at, dur: life, pos: footprint(i),
            size: [r, r * 0.72], color: 'primary', color2: 'secondary', color3: 'core',
            alpha: u => smooth(u / 0.08) * smooth((1 - u) / 0.48), glow: 0.18,
            p: { age: u => u, weight: stroke / r, tilt: 0.32 * side * fx.rand.next() },
          });
        }
        const swing = (u: number) => {
          const step = u * cycles - shift;
          return smooth((step - Math.floor(step) - 0.58) / 0.42);
        };
        const toe = (u: number): Vec2 => {
          const i = Math.floor(u * cycles - shift);
          const t = swing(u);
          const [x, y] = footprint(i), [nx, ny] = footprint(i + 1);
          const lift = side * reach * 0.13 * Math.sin(t * Math.PI);
          const [ax, ay] = point(u, root * body * show(u), side * body * 0.09 * show(u));
          return [ax + show(u) * (x + (nx - x) * t + s * lift - ax),
            ay + show(u) * (y + (ny - y) * t - c * lift - ay)];
        };
        const lens = (u: number) => 1.32 * dimple * strength * show(u) * (j === 1 ? 1.13 : 0.92)
          * (1 - smooth(Math.sin(Math.PI * swing(u)) * 1.42));
        fx.shape(footLens, {
          name: 'dimples', space: 'ground', dur: crossing, pos: toe, size: [lens, u => lens(u) * 0.68],
          color: 'secondary', color2: 'primary', color3: 'core', glow: 0.07,
          p: { depth: u => 0.83 + 0.17 * Math.cos(TAU * (cycles * u - shift)) },
        });
        legs.push((v, u) => {
          const a = show(u);
          const [ax, ay] = point(u, root * body * a, 0);
          const [bx, by] = point(u, a * reach * (kneeX + 0.065 * Math.sin(TAU * (cycles * u - shift))), a * side * kneeY * reach);
          const [tx, ty] = toe(u);
          const k = Math.min(1, v * 2), f = Math.max(0, v * 2 - 1);
          return [ax + (bx - ax) * k + (tx - bx) * f, ay + (by - ay) * k + (ty - by) * f];
        });
      }
    }
    // Each ribbon crosses the midline beneath the shell, joining a pair of legs.
    for (let j = 0; j < joints.length; j++) {
      const left = legs[j]!, right = legs[j + joints.length]!;
      fx.ribbon({
        name: 'legs', space: 'ground', dur: crossing, segments: 16,
        color: ['primary', 'accent', 'secondary', 'accent', 'primary'],
        width: u => stroke * show(u), taper: v => 1.22 - 0.49 * Math.abs(2 * v - 1),
        path: (v, u) => v < 0.5 ? left(1 - 2 * v, u) : right(2 * v - 1, u),
      });
    }
    fx.ribbon({
      name: 'feelers', space: 'ground', dur: crossing, segments: 14,
      width: u => stroke * 0.63 * show(u), taper: v => 1 - 0.55 * Math.abs(2 * v - 1),
      color: ['accent', 'secondary', 'accent'],
      path(v, u) {
        const t = v * 2 - 1;
        return point(u, body * show(u) * (0.69 + 0.79 * Math.abs(t)),
          body * show(u) * t * (0.17 + 0.35 * Math.abs(t) + 0.05 * Math.sin(TAU * cycles * u)));
      },
    });
    fx.shape(striderShell, {
      name: 'shell', space: 'ground', dur: crossing, pos: u => point(u, 0, 0), rot: heading,
      size: [u => body * show(u), u => body * 0.52 * show(u)],
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { shine: u => 0.65 + 0.3 * Math.cos(phase + TAU * u) },
    });
    for (let i = 0; i < cycles; i++) {
      fx.sound('sparkle', { at: (i + 0.5) * crossing / cycles, volume: 0.065, pitch: 1.35 + fx.rand.next() * 0.31 });
    }
  };
}

export default defineEffect({
  id: 'nature.water-strider', title: 'Water strider footsteps', category: 'nature',
  use: 'Play at the centre of a pond crossing to show a long-legged insect dimpling the surface with each step.',
  find: {
    en: ['insect walking on water dimples', 'pond skater footsteps', 'water strider ripples', 'surface tension under bug legs', 'pond insect skimming across water'],
    zh: ['水黾在水面行走', '昆虫踩水凹痕', '水黾脚下的涟漪', '水面张力', '池塘水虫滑行'],
  },
  events: ['footstep'], timing: 'once', duration, extent: 3.05, extentMax: 4.05,
  kind: 'rings', objects: ['shell', 'legs', 'feelers'], elemental: true,
  params: {
    distance: { default: 2.9, min: 1.6, max: 3.8, about: 'Distance covered during the crossing.' },
    span: { default: 1, min: 0.8, max: 1.26, about: 'Reach of the three pairs of jointed legs.' },
    body: { default: 0.66, min: 0.48, max: 0.81, about: 'Half length of the wing cases and head.' },
    steps: { default: 4, min: 3, max: 6, about: 'Number of rowing cycles during the walk.' },
    dimple: { default: 0.195, min: 0.12, max: 0.26, about: 'Radius of the depression under a planted foot.' },
    radius: { default: 0.64, min: 0.42, max: 0.82, about: 'Maximum spread of each expanding wavelet.' },
    linger: { default: 0.76, min: 0.46, max: 1, about: 'Seconds before a ripple breaks apart.' },
    width: { default: 0.103, min: 0.074, max: 0.136, about: 'Thickness of the legs and their lines of reflected light.' },
  },
  variants: {
    quickSkip: { about: 'A little copper skater races across the pond with short, tight ripples.',
      speed: 1.25, colors: ['#6fd9ed', '#205580', '#ff9147'], params: { steps: 6, body: 0.52, span: 0.83, radius: 0.44, linger: 0.48 } },
    stillPond: { about: 'On still water, slow steps leave broad overlapping rings of reflected moonlight.',
      speed: 0.78, colors: ['#9bcfff', '#5067ae', '#d8faff'], params: { steps: 3, distance: 1.9, radius: 0.82, linger: 1, dimple: 0.23 } },
    reedWalker: { about: 'A wide green strider on stout legs presses deep dimples into the water.',
      colors: ['#68e5ba', '#18717e', '#ccf571'], params: { span: 1.22, body: 0.8, width: 0.09, dimple: 0.26, distance: 3.5 } },
  },
  build: skate(false), reduced: skate(true),
});
