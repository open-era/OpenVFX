import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { gullMast, mastGull } from '../../shapes/ambient-masthead-gulls.ts';

type Settings = 'count' | 'span' | 'radius' | 'height' | 'spacing' | 'beats' | 'approach' | 'yard' | 'pennant';
const duration = 5.6;
const smooth = (u: number) => ease.smooth(clamp01(u));

function build(fx: Fx<Settings>) {
  const { count, span, radius, height, spacing, beats, approach, yard, pennant } = fx.p as Record<Settings, number>;
  const calm = fx.reduced;
  const n = Math.round(count);
  const strength = Math.sqrt(fx.intensity);
  const start = fx.rand.range(-0.42, 0.42);
  const zSpread = Math.min(1, spacing / 1.48);
  const enter = (u: number) => smooth(u / 0.075);
  const exit = (u: number) => 1 - smooth((u - 0.85) / 0.125);
  const stage = (u: number) => enter(u) * exit(u);
  const berths = Array.from({ length: n }, (_, i) => {
    const slot = (2 * i / (n - 1)) - 1;
    const x = slot * spacing;
    const z = ((i % 2 === 0 ? -1 : 1) * 0.42 + 0.18 * slot) * zSpread;
    const cap = 0.24 - 0.59 * Math.abs(slot) + fx.rand.range(-0.11, 0.11);
    const half = (cap + 2.06) / 1.91;
    const wide = Math.min(0.78, 0.93 * spacing / (n-1));
    const phase = fx.rand.range(0, TAU);
    const touch = approach + 0.125 * i / (n-1);
    return { x, z, slot, cap, half, wide, phase, touch, i };
  });

  for (const { x, z, slot, cap, half, wide, phase } of berths) {
    const yaw = slot * 0.16;
    fx.shape(gullMast, {
      name: 'masts', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      facing: [Math.sin(yaw), 0, Math.cos(yaw)],
      pos: (u): Vec3 => [x * stage(u), (cap - 0.949 * half) * stage(u), z * stage(u)],
      size: [u => wide * stage(u), u => half * stage(u)], p: { yard },
    });
    fx.ribbon({
      name: 'pennants', color: ['accent', 'primary', 'accent'], glow: 0,
      head: stage, alpha: exit,
      width: u => stage(u) * (0.21 + 0.08 * strength) * wide,
      taper: s => 1 - s ** 2.1,
      path: (s, u): Vec3 => {
        const wave = phase + s * 5 - u * TAU * 5;
        const ripple = (calm ? 0.018 : 0.067) * Math.sin(wave);
        const billow = (calm ? 0.03 : 0.22) * s * Math.cos(wave * 0.9);
        return [
          (x + wide * pennant * s * Math.cos(yaw)) * stage(u),
          (cap - half * 0.21 + s * (ripple + 0.025)) * stage(u),
          (z - wide * pennant * s * Math.sin(yaw) + billow) * stage(u),
        ];
      },
    });
  }

  for (const { x, z, cap, phase, touch, i } of berths) {
    const theta = (u: number) => start + TAU * (i / n + u / 0.46);
    const turn = (u: number) => smooth((u - touch + 0.265) / 0.265);
    const flare = (u: number) => smooth((u - touch + 0.12) / 0.09);
    const fold = (u: number) => smooth((u - touch) / 0.09);
    const stroke = (u: number) => Math.sin(phase + u * TAU * beats);
    const berthScale = Math.min(1, spacing / ((n - 1) * span * (0.8 + 0.2 * strength)));
    const size = (u: number) => span * (0.8 + 0.2 * strength) * stage(u) *
      (1 + 0.23 * fold(u)) * lerp(calm ? 1 : 0.92 - 0.14 * Math.sin(theta(u)), berthScale, turn(u));
    fx.shape(mastGull, {
      name: 'gulls', color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      facing: 'upright',
      pos: (u): Vec3 => {
        const t = turn(u);
        const airX = calm ? x + 0.14 * Math.cos(phase) : radius * Math.cos(theta(u));
        const airY = calm ? cap + 0.62 : height + 0.36 * Math.sin(theta(u)) + 0.049 * stroke(u);
        const airZ = calm ? z + 0.16 * Math.sin(phase) : radius * 0.68 * Math.sin(theta(u));
        return [
          lerp(airX, x, t) * exit(u),
          lerp(airY, cap, t) * exit(u) + 0.312 * size(u) * t,
          lerp(airZ, z, t) * exit(u),
        ];
      },
      size,
      rot: u => calm ? 0 : 0.33 * Math.cos(theta(u)) * (1 - turn(u)),
      p: {
        face: x > 0 ? -1 : 1, fold, reach: flare,
        beat: u => lerp((calm ? 0.08 : 0.72) * stroke(u), 0.95, flare(u)),
        nod: u => -0.055 * Math.sin(Math.PI * fold(u)) + 0.014 * fold(u) * Math.sin(phase+u*TAU*3),
      },
    });
    fx.sound('pop', { at: duration * touch, pitch: 1.35 + 0.12 * i, volume: 0.11 });
  }
  fx.sound('sweep', { at: 0.16, volume: 0.17, pitch: 1.15 });
  fx.signal('perched', duration * (approach + 0.215));
}

export default defineEffect({
  id: 'ambient.masthead-gulls', title: 'Seagulls landing on masts', category: 'ambient',
  use: 'Place above a moored ship as gulls circle the rigging, brake and settle one by one on the mast caps.',
  find: {
    en: ['circling seagulls land on masts', 'gulls folding wings on rigging', 'harbour birds coming to roost', 'seabirds perching on sailboat mastheads'],
    zh: ['海鸥盘旋后落在桅杆上', '海鸟收翅停栖', '港口帆船桅顶的鸥群'],
  },
  kind: 'flock', objects: ['masts', 'pennants'], events: ['land'],
  timing: 'once', duration, extent: 2.55, extentMax: 3.25,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of gulls, each with its own mast.' },
    span: { default: 0.69, min: 0.5, max: 0.85, about: 'Half span of the open wings in flight.' },
    radius: { default: 1.72, min: 1.25, max: 2.22, about: 'Horizontal radius of the circling flock.' },
    height: { default: 1.31, min: 1.04, max: 1.68, about: 'Height of the flight path above the anchor.' },
    spacing: { default: 1.48, min: 1.2, max: 1.95, about: 'Distance from the anchor to the outer masts.' },
    beats: { default: 10, min: 6, max: 15, about: 'Wing beats per play before the birds brake.' },
    approach: { default: 0.56, min: 0.49, max: 0.62, about: 'Fraction of the play at the first touchdown.' },
    yard: { default: 0.86, min: 0.54, max: 0.97, about: 'Reach of the crossbars and their supporting ropes.' },
    pennant: { default: 0.92, min: 0.52, max: 1.3, about: 'Length of each flying pennant relative to its spar.' },
  },
  variants: {
    pair: { about: 'Two large gulls drift down to the spars of a small boat.', params: { count: 2, span: 0.84, spacing: 1.2, beats: 7 }, speed: 0.84 },
    flotilla: { about: 'Four small birds wheel over a broad line of moored boats.', params: { count: 4, spacing: 1.94, span: 0.54, radius: 2.18, approach: 0.61 } },
    sunset: { about: 'A low warm flight over violet spars with long amber pennants.', colors: ['#df8756', '#492d65', '#ffca58', '#fff3dd'], params: { height: 1.06, pennant: 1.28, approach: 0.49 } },
    roost: { about: 'A dark flock of crows wheels in a tight circle and settles on the spars together.', colors: ['#262b34', '#4a5364', '#b58a48', '#1c2027'], params: { count: 4, span: 0.72, radius: 2.2, height: 1.56, spacing: 1.72, beats: 15, approach: 0.61 }, speed: 0.92 },
    powerLines: { about: 'Pale gulls wheel down and settle one by one along a line of tall steel poles with wide crossbars and no pennants, like birds landing on power lines.', colors: ['#8b98a3', '#1b2127', '#d7ccb2', '#f4f1e8'], params: { count: 4, span: 0.66, radius: 1.9, height: 1.5, spacing: 1.94, beats: 12, approach: 0.58, yard: 0.97, pennant: 0.52 }, parts: { pennants: { off: true } }, speed: 0.95 },
    orangeFloats: { about: 'Gulls wheel down and settle on a pair of short orange channel buoys with stubby caps and no pennants.', colors: ['#ff7f00', '#9c3a00', '#ffd58a', '#fffaf0'], params: { count: 2, span: 0.72, radius: 1.5, height: 1.12, spacing: 1.2, beats: 8, approach: 0.54, yard: 0.56, pennant: 0.52 }, parts: { pennants: { off: true } }, speed: 0.9 },
  },
  build, reduced: build,
});
