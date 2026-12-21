import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { riverBird } from '../../shapes/pebble-bird-takeoff.ts';

const duration = 1.72;
const interval = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));

function build(fx: Fx) {
  const { size, span, beats, climb, reach, grit, polish, windup } = fx.p as Record<
    'size' | 'span' | 'beats' | 'climb' | 'reach' | 'grit' | 'polish' | 'windup', number>;
  const calm = fx.reduced;
  const radius = size * fx.rand.range(0.96, 1.04) * fx.intensity ** 0.18;
  const grain = fx.rand.range(0, TAU);
  const distance = calm ? 0.46 : 1;
  const flight = (u: number) => interval(u, windup, 1);
  const open = (u: number) => ease.smooth(interval(u, windup * 0.47, windup));
  const tuck = (u: number) => Math.sin(Math.PI * interval(u, 0.045, windup));
  const beat = (u: number) => Math.cos(TAU * flight(u) * beats * (calm ? 0.44 : 1));
  const scale = (u: number) => radius * ease.outCubic(interval(u, 0, 0.08)) *
    (1 - 0.19 * flight(u)) * (1 - ease.smooth(interval(u, 0.73, 0.968)));
  const pitch = (u: number) => -0.18 * tuck(u) + open(u) * (0.38 - 0.24 * flight(u));
  const x = (u: number) => distance * reach * flight(u) ** 1.32;
  const y = (u: number) => radius * (0.425 - 0.065 * tuck(u)) + distance *
    (climb * (1 - (1 - flight(u)) ** 1.4) + 0.062 * (1 - beat(u)));
  const gleam = (u: number) => Math.sin(5.6 * u - 1.9) + 0.22 * beat(u);
  const shadow = (u: number) => radius * (1 + 0.16 * tuck(u)) * (1 - ease.smooth(interval(u, windup, windup + 0.26)));
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: duration, size: [u => shadow(u) * 0.64, u => shadow(u) * 0.095],
    color: 'secondary', color2: 'dark', glow: 0, alpha: 0.67, p: { radius: 0.9, hole: -0.1, bloom: 0 },
  });
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'grit', sprite: 'mote', at: windup * duration, count: grit * fx.intensity * 0.5,
      from: { shape: 'line', from: [-0.24 * radius, 0.03], to: [0.22 * radius, 0.03] },
      dir: side < 0 ? 2.54 : 0.6, spread: 0.46, speed: [1.65 * distance, 3.1 * distance], gravity: 6.4,
      drag: 1.1, life: [0.24, 0.48], size: [0.039 * radius, 0.084 * radius], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0.14,
    });
  }

  // Roll the far wing forward while the near wing sweeps back, exposing the separate stones.
  const wing = (far: boolean) => {
    const length = (u: number) => scale(u) * (0.69 + (span - 0.69) * open(u)) * (far ? 0.91 : 1);
    fx.shape(riverBird, {
      name: 'wings', dur: duration, glow: 0,
      pos: u => [x(u) + scale(u) * (far ? 0.14 : 0.065), y(u) + scale(u) * (far ? 0.12 : 0.012)],
      rot: u => pitch(u) + 0.1 - open(u) * (0.34 + (far ? 0.69 : 0) + (calm ? 0.42 : 0.99) * beat(u)),
      size: [length, u => scale(u) * (0.76 + 0.14 * open(u))],
      color: far ? 'secondary' : 'accent', color2: far ? 'primary' : 'secondary', color3: 'core',
      p: { wing: 1, spread: open, grain, polish, gleam: u => gleam(u) - 0.45 * beat(u) },
    });
  };
  wing(true);
  fx.shape(riverBird, {
    name: 'bird', dur: duration, pos: u => [x(u), y(u)], rot: pitch, glow: 0,
    size: [scale, u => scale(u) * (1 - 0.14 * tuck(u))], color: 'primary', color2: 'secondary', color3: 'core',
    p: { grain, gleam, polish },
  });
  wing(false);
  fx.sound('hit', { at: windup * duration, pitch: 1.85, volume: 0.18 });
  fx.sound('whoosh', { at: windup * duration + 0.045, pitch: 1.42, volume: 0.36 });
}

export default defineEffect({
  id: 'nature.pebble-bird-takeoff', title: 'Polished pebble bird taking off', category: 'nature',
  use: 'Place at the feet of a stone bird when the little carving comes alive and flies up to the right.',
  find: {
    en: ['polished pebble bird taking off', 'shiny stone bird takes flight', 'agate wings unfolding', 'carved bird flying away'],
    zh: ['抛光卵石鸟起飞', '石雕小鸟展翅', '玛瑙鸟飞走'],
  },
  timing: 'once', duration, center: [0.44, 1.18], extent: 1.95, extentMax: 2.7,
  kind: 'figure', objects: ['bird', 'wings'], events: ['charge.release'], elemental: true,
  params: {
    size: { default: 1.1, min: 0.8, max: 1.34, about: 'Size of the polished carving before it takes flight.' },
    span: { default: 1.18, min: 0.89, max: 1.45, about: 'Length of each open wing relative to the body.' },
    beats: { default: 2.6, min: 1.4, max: 3.8, about: 'Wing beats during the climb.' },
    climb: { default: 1.95, min: 1.1, max: 2.56, about: 'Height gained above the launch point.' },
    reach: { default: 1.65, min: 0.65, max: 2.35, about: 'Horizontal travel before the bird recedes.' },
    grit: { default: 14, min: 6, max: 30, about: 'Loose grains kicked sideways on takeoff.' },
    polish: { default: 1, min: 0.24, max: 1.7, about: 'Strength of the moving reflections on the stones.' },
    windup: { default: 0.26, min: 0.18, max: 0.38, about: 'Fraction of the play spent crouching and opening the wings.' },
  },
  variants: {
    jade: { about: 'A long green jade wing pulls the carving into a slow vertical climb.',
      colors: ['#52bf93', '#134547', '#96e7ac', '#efffdb'], speed: 0.82, params: { span: 1.4, reach: 0.72, beats: 1.65 } },
    skippingStone: { about: 'A small slate bird darts low and fast over the ground.',
      colors: ['#92b1cc', '#344160', '#65cde5'], speed: 1.2, params: { size: 0.82, climb: 1.12, reach: 2.27, beats: 3.55 } },
    sunstone: { about: 'A broad amber bird showers grit as its bright wings rise.',
      colors: ['#ffb53a', '#a73e27', '#f17743'], params: { size: 1.3, grit: 28, polish: 1.63, windup: 0.36 } },
  },
  build, reduced: build,
});
