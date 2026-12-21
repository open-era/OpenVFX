import { defineEffect, keys, TAU, type Vec2 } from '../../core/index.ts';
import { keybed, pianoVotive } from '../../shapes/piano-candle.ts';

type Control = 'keys' | 'radius' | 'band' | 'depth' | 'relief' | 'flicker' | 'candleSize';

// Turned votive wax pillar centred at 0.56 so its base rests cleanly on the piano keys.
const CANDLE_PROFILE: readonly Vec2[] = [
  [0.5, -0.54], [0.53, -0.47], [0.53, 0.38], [0.54, 0.45], [0.49, 0.49], [0, 0.49],
];

// Teardrop flame core centred above the wick.
const FLAME_PROFILE: readonly Vec2[] = Array.from({ length: 9 }, (_, i): Vec2 => {
  const t = i / 8;
  const r = i === 0 || i === 8 ? 0 : 0.44 * Math.sqrt(t) * (1 - t) * 1.85;
  return [r, -0.52 + 1.04 * t];
});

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
    const ground = { size, space: 'ground' as const, close };
    fx.shape(keybed, { ...ground, name: 'keyboard', pos: [0, 0, 0.008], color: 'secondary', color2: 'core', color3: 'accent', p: surface });
    fx.shape(keybed, { ...ground, name: 'sharps', pos: [0, 0, 0.042], color: 'secondary', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 3 } });
    fx.shape(keybed, { ...ground, name: 'spill', pos: [0, 0, 0.05], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.48,
      p: { ...surface, pass: 1 } });
    fx.shape(keybed, { ...ground, name: 'ring', pos: [0, 0, 0.056], color: fx.recoloured('ring') ? 'accent' : 'gold', color2: 'core', glow: 0.39,
      p: { ...surface, pass: 2 } });
    const wax = size * candleSize;
    const candleY = 0.56 * wax;
    const flameY = 1.66 * wax;
    const away = (2 - Math.sqrt(3)) * candleY;
    const planeZ = -away;
    const flameClose = { size: keys([0, 1], [0.28, 0]) };
    const flameRole = fx.recoloured('flame') ? 'accent' : 'gold';
    fx.mesh({ name: 'candle', pos: [0, away, candleY], variation: 0, size: wax, close,
      geometry: { kind: 'lathe', profile: CANDLE_PROFILE, segments: 18 },
      color: 'secondary', color2: 'primary', color3: 'core',
      rim: 0.65, emissive: 0.14, fallback: 'none' });
    fx.shape(pianoVotive, { name: 'candle', facing: 'camera', pos: [0, candleY, planeZ], size: wax,
      color: 'secondary', color2: 'primary', color3: 'core', close });
    fx.mesh({ name: 'flame', pos: [0, away, flameY], variation: 0, size: wax, close: flameClose,
      geometry: { kind: 'lathe', profile: FLAME_PROFILE, segments: 12 },
      color: flameRole, color2: 'core', color3: 'primary',
      rim: 0.9, emissive: 0.85, fallback: 'none' });
    fx.shape(pianoVotive, { name: 'flame', facing: 'camera', pos: [0, flameY, planeZ], size: wax,
      color: flameRole, color2: 'core', color3: 'primary', glow: 0.48,
      p: { flame: 1, bend: (u) => wave(u) * 0.46, lift: (u) => 1 + 0.16 * wave(u + 0.05) },
      close: flameClose });
    fx.sound('fire', { loop: true, volume: 0.09 });
  },
});
