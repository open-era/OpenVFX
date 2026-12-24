import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewGleam, grassBead } from '../../shapes/nature-grass-dew.ts';

type Param = 'count' | 'height' | 'spread' | 'width' | 'sway' | 'radius' | 'shine' | 'linger' | 'reflection';

function meadow(fx: Fx<Param>, calm: boolean) {
  const { count, height, spread, width, sway, radius, shine, linger } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.p.reflection;
  const n = Math.round(count);
  const close = { size: (u: number) => ease.smooth(clamp01(1 - 1.45 * u)) };
  const phase = fx.rand.next();
  const wet = [];
  for (let i = 0; i < n; i++) {
    const lane = 2 * (i + 0.5) / n - 1;
    const x = spread * (lane + (fx.rand.next() - 0.5) / n);
    const y = 0.29 * (lane * lane + fx.rand.next());
    const tall = height * (0.45 + 0.55 * fx.rand.next()) * (1 - 0.28 * lane * lane);
    const shift = phase + x * 0.13 + 0.1 * fx.rand.next();
    const swing = (u: number) => sway * (calm ? 0.1 : 1) * Math.sin(TAU * (u - shift));
    const lean = 0.28 * lane + 0.87 * (fx.rand.next() - 0.5);
    for (let j = 0; j < 3; j++) {
      const side = j - 1;
      const length = tall * (side ? 0.28 + 0.43 * fx.rand.next() : 1);
      const bend = lean + 0.43 * side;
      const path = (s: number, u: number): [number, number] => [
        k * (x + s * (0.07 * side + s * s * (bend + swing(u) * length / height))),
        k * (y + s * length * (1 - s * 0.15 * Math.abs(bend))),
      ];
      fx.ribbon({
        name: 'grass', path, close: { ...close, alpha: close.size }, segments: 10, glow: 0,
        width: k * width * (side ? 0.76 : 1),
        taper: s => (1 - s) * (0.85 + 1.85 * s),
        color: side ? ['secondary', 'good', 'primary'] : ['secondary', 'good', 'accent', 'primary'],
      });
      if (!side) wet.push(path);
    }
  }

  for (const [i, path] of wet.entries()) {
    const r = k * radius * (0.55 + 0.45 * fx.rand.next());
    const t = 0.53 + 0.42 * fx.rand.next();
    const peak = phase + i * 0.382 + 0.065 * fx.rand.next();
    const sparkle = (u: number) => Math.pow(0.5 + 0.5 * Math.cos(TAU * (u - peak)), 1 / linger);
    const gleam = (u: number) => calm ? 0.32 : sparkle(u);
    fx.shape(grassBead, {
      name: 'dew', pos: u => path(t, u), close, glow: 0,
      size: [u => r * (1 + flat * (1.3 + gleam(u))), r * (1 - 0.62 * flat)],
      color: 'accent', color2: 'primary', color3: 'core', p: { gleam },
    });
    fx.shape(dewGleam, {
      name: 'glints', close, color: 'core', color2: 'accent', glow: 0.32,
      pos: u => {
        const [x, y] = path(t, u);
        return [x - 0.24 * r * (1 + flat * (1.3 + gleam(u))), y + 0.36 * r * (1 - 0.62 * flat)];
      },
      size: u => r * shine * (0.1 + 1.23 * gleam(u)),
      rot: u => 0.16 + (calm ? 0 : 0.33 * Math.sin(TAU * (u - peak))),
    });
  }
  fx.sound('sparkle', { at: 0.1, pitch: 1.28, volume: 0.18 });
}

export default defineEffect({
  id: 'nature.grass-dew',
  title: 'Morning dew on grass',
  category: 'nature',
  use: 'Place at ground level in a meadow to catch the morning light on droplets clinging to swaying grass.',
  find: {
    en: ['morning grass water glints', 'dew sparkling on grass blades', 'wet lawn at sunrise', 'meadow droplets'],
    zh: ['草叶上的晨露', '草丛水珠闪光', '清晨露珠'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 3,
  release: 0.65,
  extent: 2.55,
  extentMax: 3.35,
  center: [0, 1.45],
  kind: 'glints',
  objects: ['grass'],
  params: {
    count: { default: 6, min: 4, max: 7, about: 'Number of grass tufts carrying dew.' },
    height: { default: 3.2, min: 2.2, max: 4, about: 'Height of the tallest blades.' },
    spread: { default: 1.65, min: 1.15, max: 2.05, about: 'Half the width of the meadow patch.' },
    width: { default: 0.3, min: 0.17, max: 0.38, about: 'Breadth of individual blades.' },
    sway: { default: 0.19, min: 0.05, max: 0.34, about: 'Sideways travel of the blade tips.' },
    radius: { default: 0.2, min: 0.13, max: 0.25, about: 'Radius of the largest water bead.' },
    reflection: { default: 0, min: 0, max: 1, about: 'Flatten the drops into ripples, with 0 keeping them round.' },
    shine: { default: 3.2, min: 1.8, max: 4, about: 'Length of the rays relative to the droplet.' },
    linger: { default: 0.085, min: 0.035, max: 0.21, about: 'How long each reflection holds its peak.' },
  },
  variants: {
    darkWater: {
      about: 'Blue reflections shimmer across the surface of a dark pool.',
      colors: ['#071939', '#1a4a91', '#2889eb', '#81ebff'],
      parts: { grass: { off: true } },
      params: { count: 7, radius: 0.21, linger: 0.17, shine: 3.6, reflection: 1 },
    },
    sunrise: {
      about: 'Broad golden reflections hold on the tips of a short lawn in warm sunlight.',
      colors: ['#92bd43', '#205043', '#ffbf48', '#fffcd4'],
      params: { height: 2.4, width: 0.3, linger: 0.19, shine: 4 },
    },
    frost: {
      about: 'A few large icy beads sit on tall stiff stems in winter.',
      colors: ['#78c2ca', '#425d98', '#a8e7ff', '#ffffff'],
      params: { height: 3.9, count: 4, radius: 0.22, sway: 0.06, width: 0.17 },
    },
    moonlight: {
      about: 'Pale silver light glides slowly across still wet grass at night, its sheen holding wide before fading.',
      colors: ['#1c3a4a', '#14314a', '#9cc8ee', '#f4f9ff'],
      speed: 0.65,
      glow: 1.15,
      params: { count: 6, height: 3.5, spread: 1.9, width: 0.27, sway: 0.05, radius: 0.22, shine: 3.8, linger: 0.21 },
      parts: { grass: { brightness: 0.92, saturation: 0.9 }, dew: { brightness: 1 }, glints: { brightness: 1.05, saturation: 0.85 } },
    },
    frostMoonlight: {
      about: 'Stiff frozen grass and its icy beads gleam slowly in pale silver-blue moonlight.',
      colors: ['#7fc6e8', '#223f7a', '#d6f4ff', '#ffffff'],
      speed: 0.6,
      glow: 1.25,
      params: { count: 4, height: 3.9, spread: 1.75, width: 0.17, sway: 0.05, radius: 0.22, shine: 4, linger: 0.17 },
      parts: { grass: { brightness: 0.9, saturation: 1.05 }, dew: { brightness: 1.1 }, glints: { brightness: 1.25, saturation: 0.7 } },
    },
    crystalNeedles: {
      about: 'Slender icy needles sway in the cold air while sharp white glints flash along their tips.',
      colors: ['#5fb8e8', '#2a4f9e', '#a9e4ff', '#ffffff'],
      glow: 1.3,
      params: { count: 7, height: 4, spread: 1.85, width: 0.17, sway: 0.34, radius: 0.17, shine: 4, linger: 0.04, reflection: 0 },
      parts: { dew: { off: true }, grass: { brightness: 1.05, saturation: 1.1 }, glints: { brightness: 1.3, saturation: 0.8 } },
    },
    skyReflection: {
      about: 'Round dew beads hold an upside-down blue sky, with a thread of green meadow along their top and white light flashing at their rim.',
      colors: { primary: '#58b83d', secondary: '#1d5b30', accent: '#2b86e8', core: '#ffffff' },
      glow: 1.1,
      params: { count: 5, height: 2.6, spread: 1.5, width: 0.28, radius: 0.25, sway: 0.11, shine: 3.2, linger: 0.16, reflection: 0 },
      parts: {
        grass: { colors: { primary: '#58b83d', good: '#58b83d', secondary: '#1d5b30', accent: '#9edb5e' } },
        dew: { colors: { primary: '#1f7ae0', accent: '#93db5c', core: '#ffffff' } },
        glints: { colors: { accent: '#74c6ff', core: '#ffffff' }, brightness: 1.1 },
      },
    },
  },
  build: fx => meadow(fx, false),
  reduced: fx => meadow(fx, true),
});
