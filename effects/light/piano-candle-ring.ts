import { defineEffect, keys, TAU } from '../../core/index.ts';
import { keybed, pianoVotive } from '../../shapes/piano-candle.ts';

type Control = 'keys' | 'radius' | 'band' | 'depth' | 'relief' | 'flicker' | 'candleSize';

export default defineEffect({
  id: 'light.piano-candle-ring',
  title: 'Candlelight ring on piano keys',
  category: 'light',
  use: 'Centre on the lit keys of a piano while a candle casts a wavering ring across the raised sharps and flat naturals.',
  find: {
    en: ['candlelight ring on piano keys', 'piano keyboard candle halo', 'flicker on ivory and ebony', 'votive reflection on black and white keys'],
    zh: ['琴键上的烛光光环', '钢琴黑白键烛光倒影', '烛火照亮琴键'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.4, kind: 'lightcast', objects: ['keyboard', 'sharps', 'candle'], elemental: true,
  params: {
    keys: { default: 10, min: 7, max: 14, about: 'Number of natural keys across the pool of light.' },
    radius: { default: 0.58, min: 0.37, max: 0.69, about: 'Radius of the reflection relative to the keyboard half span.' },
    band: { default: 0.038, min: 0.021, max: 0.073, about: 'Half width of the bright reflected rim.' },
    depth: { default: 0.62, min: 0.44, max: 0.7, about: 'Foreshortening of the circle along the keys.' },
    relief: { default: 0.065, min: 0.026, max: 0.12, about: 'Height of the steps in the light where it meets a sharp.' },
    flicker: { default: 0.68, min: 0.15, max: 1, about: 'Strength of the draught bending the flame and displacing the ring.' },
    candleSize: { default: 0.21, min: 0.15, max: 0.29, about: 'Scale of the candle and its flame against the keys.' },
  },
  variants: {
    recital: { about: 'A wide honey glow spreads across two octaves for a candlelit recital.', colors: ['#ffb844', '#632e28', '#ff7027', '#fff5c4'], params: { keys: 14, radius: 0.68, band: 0.055, flicker: 0.31 } },
    nightSong: { about: 'A slender silver reflection holds steady over a dark keyboard.', colors: ['#8cbfff', '#2e2256', '#b49aff', '#edfaff'], params: { depth: 0.47, flicker: 0.18, band: 0.023, candleSize: 0.16 }, speed: 0.75 },
    draught: { about: 'A large guttering candle pulls its tight ring over a single octave.', params: { keys: 7, candleSize: 0.28, radius: 0.4, relief: 0.11, flicker: 1 }, speed: 1.35 },
    monitor: { about: 'A cold blue screen glow washes and flickers quickly across the keys with no candle lit.', colors: ['#3d8bff', '#101a33', '#9bdcff', '#f0fbff'], params: { flicker: 1, keys: 13, radius: 0.68, band: 0.048, relief: 0.04 }, speed: 1.6, parts: { candle: { off: true }, flame: { off: true } } },
  },
  build(fx) {
    const { keys: count, radius, band, depth, relief, flicker, candleSize } = fx.p as Record<Control, number>;
    const phase = fx.rand.next() * TAU;
    const gust = flicker * (fx.reduced ? 0.16 : 1);
    const wave = (u: number) => gust * (0.68 * Math.sin(TAU * u * 2 + phase) + 0.32 * Math.sin(TAU * u * 5 - phase));
    const size = 2.4 * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.24, 1], [0.82, 0]) };
    const surface = {
      count: Math.round(count), depth, height: relief, band,
      drift: (u: number) => wave(u) * 0.093,
      reach: (u: number) => radius * (1 + 0.105 * wave(u + 0.11)),
      warmth: (u: number) => 0.92 + 0.17 * wave(u + 0.05),
    };
    fx.shape(keybed, { name: 'keyboard', size, color: 'secondary', color2: 'core', color3: 'accent', p: surface, close });
    fx.shape(keybed, { name: 'sharps', size, color: 'secondary', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 3 }, close });
    fx.shape(keybed, { name: 'spill', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.48,
      p: { ...surface, pass: 1 }, close });
    fx.shape(keybed, { name: 'ring', size, color: fx.recoloured('ring') ? 'accent' : 'gold', color2: 'core', glow: 0.39,
      p: { ...surface, pass: 2 }, close });
    const wax = size * candleSize;
    fx.shape(pianoVotive, { name: 'candle', size: wax, color: 'secondary', color2: 'primary', color3: 'core', close });
    fx.shape(pianoVotive, { name: 'flame', size: wax, pos: [0, wax * 1.22],
      color: fx.recoloured('flame') ? 'accent' : 'gold', color2: 'core', color3: 'primary', glow: 0.48,
      p: { flame: 1, bend: (u) => wave(u) * 0.46, lift: (u) => 1 + 0.16 * wave(u + 0.05) },
      close: { size: keys([0, 1], [0.28, 0]) } });
    fx.sound('fire', { loop: true, volume: 0.09 });
  },
});
