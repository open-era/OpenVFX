import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

function build(fx: Fx) {
  const { radius, height, turns, depth, width, persistence, tip, count } = fx.p as Record<
    'radius' | 'height' | 'turns' | 'depth' | 'width' | 'persistence' | 'tip' | 'count', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-0.65, 0.65);
  // Leave the last stepped drawing clear after the ribbons have closed.
  const dur = fx.duration * 0.93;
  const arrival = 0.76;
  const finish = 0.96;
  const envelope = keys([0, 0], [calm ? 0.28 : 0.055, 1], [calm ? 0.65 : arrival, 1], [finish, 0]);

  // Project a coil from slightly above. The last bend draws in to the exact play point.
  const coil = (t: number, offset = 0): [number, number] => {
    const angle = phase + turns * TAU * t;
    const neck = Math.min(1, (1 - t) / 0.23);
    const r = radius * (1 - 0.26 * t) * neck * neck * (3 - 2 * neck);
    return [r * Math.sin(angle), height * (1 - t) + r * (depth * Math.cos(angle) + offset)];
  };
  const lead = (u: number) => calm ? 1 : Math.min(1, u / arrival);
  const back = (u: number) => {
    if (calm) return 0;
    if (u <= arrival) return Math.max(0, lead(u) - persistence);
    return 1 - persistence * (1 - Math.min(1, (u - arrival) / (finish - arrival))) ** 1.45;
  };
  const path = (s: number, u: number, offset = 0) => {
    const start = back(u);
    return coil(start + s * (lead(u) - start), offset * Math.sin(Math.PI * s));
  };
  const band = (u: number) => weight * width * envelope(u);
  const taper = (s: number) => Math.pow(s, flat ? 0.34 : 0.48);
  fx.ribbon({ name: 'wake', dur, path, segments: 124, taper,
    width: u => band(u) * (flat ? 1.48 : 2.25), color: 'secondary', alpha: flat ? 1 : 0.34, glow: 0.54 });
  fx.ribbon({ name: 'spiral', dur, path, segments: 124, taper,
    width: band, color: ['secondary', 'primary', 'primary', 'accent'], glow: 0.46 });
  fx.ribbon({ name: 'filament', dur, path, segments: 124, taper: s => s * s,
    width: u => band(u) * 0.42, color: ['primary', 'accent', 'core'], glow: 0.8 });
  fx.ribbon({ name: 'filament', dur, path: (s, u) => path(s, u, 0.16), segments: 124,
    taper: s => Math.sin(Math.PI * s), width: u => band(u) * 0.26, color: ['secondary', 'accent', 'primary'], glow: 0.6 });

  // Little points of light stay on the painted curve after the tip passes them.
  const n = Math.round(count * weight);
  for (let i = 0; i < n; i++) {
    const t = 0.04 + 0.84 * (i + fx.rand.next()) / n;
    const size = weight * fx.rand.range(0.105, 0.185);
    const pos = coil(t, fx.rand.range(-0.26, 0.26));
    fx.shape(burst, { name: 'glints', pos, at: dur * (calm ? 0.12 : t * arrival),
      dur: dur * (calm ? 0.78 : 0.22 + 0.09 * (1 - t)), rot: fx.rand.range(-0.3, 0.3),
      size: u => size * Math.sin(Math.PI * u), color: i % 2 ? 'accent' : 'primary', color2: 'core',
      p: { spikes: 4, sharp: 2.8, inner: 0.28, jitter: 0 }, glow: 0.7 });
  }

  const pos = (u: number) => coil(lead(u));
  const head = (u: number) => tip * weight * envelope(u) * (1 + 0.35 * ease.outCubic(Math.max(0, (u - 0.68) / 0.32)));
  if (!flat) fx.shape(glow, { name: 'beacon', pos, dur, size: u => 2.6 * head(u), color: 'primary', glow: 1, alpha: 0.68 });
  fx.shape(disc, { name: 'beacon', pos, dur, size: u => 1.4 * head(u), color: 'primary', color2: 'accent',
    p: { hole: -0.1, radius: 0.56, bloom: 0.24 }, glow: 0.6 });
  fx.shape(burst, { name: 'star', pos, dur, size: u => (flat ? 2.25 : 1.85) * head(u), color: 'core', color2: 'accent',
    rot: Math.PI / 4, p: { spikes: 4, sharp: 2.2, inner: 0.19, jitter: 0 }, glow: 0.88 });
  fx.sound('whoosh', { volume: 0.32, pitch: 0.86 });
  fx.sound('sparkle', { at: dur * arrival, volume: 0.42 });
}

export default defineEffect({
  id: 'light.descending-spiral', title: 'Descending spiral of light', category: 'light',
  use: 'Play at the feet of a character receiving a blessing as a star spirals down around them.',
  find: {
    en: ['blue light trail down spiral', 'descending spiral of light', 'corkscrew light trail', 'star winding down', 'falling helix'],
    zh: ['蓝色光轨螺旋下降', '环绕下落的星光', '向下盘旋的光带', '螺旋光尾'],
  },
  events: ['pickup.powerup', 'checkpoint'], timing: 'once', duration: 1.85,
  extent: 2.55, extentMax: 3.55, center: [0, 2], elemental: true, kind: 'trail', objects: [],
  params: {
    radius: { default: 1.32, min: 0.76, max: 1.8, about: 'Radius of the first turn around the target.' },
    height: { default: 3.6, min: 2.8, max: 4.25, about: 'Height of the coil above the landing point.' },
    turns: { default: 2.85, min: 2.25, max: 3.7, about: 'Number of revolutions before touchdown.' },
    depth: { default: 0.36, min: 0.21, max: 0.47, about: 'Tilt of the loops as a fraction of the radius.' },
    width: { default: 0.135, min: 0.085, max: 0.21, about: 'Width of the light trail just behind the star.' },
    persistence: { default: 0.78, min: 0.62, max: 0.96, about: 'Fraction of the descent held in the luminous wake.' },
    tip: { default: 0.19, min: 0.12, max: 0.27, about: 'Size of the star leading the spiral.' },
    count: { default: 13, min: 5, max: 22, about: 'Number of little glints left along the path.' },
  },
  variants: {
    blue: { about: 'An electric blue trail with a long afterimage for a magic pickup.',
      colors: ['#168aff', '#1230be', '#56daff', '#e7faff'], params: { persistence: 0.94, width: 0.16 } },
    drill: { about: 'A fast narrow corkscrew for a precise target marker.',
      speed: 1.32, params: { turns: 3.6, radius: 0.8, count: 6, tip: 0.14, width: 0.1 } },
    sunset: { about: 'A broad golden star sweeps two slow turns around a reward.',
      colors: ['#ff9827', '#c14057', '#ffdf62', '#fff7c9'], speed: 0.84,
      params: { turns: 2.25, radius: 1.68, tip: 0.26, count: 21, depth: 0.27 } },
    greenEcho: {
      about: 'A green star sinks slowly, leaving fading star copies above it.',
      colors: ['#22dd55', '#0a7a34', '#7dffab', '#d8ffe4'], speed: 0.82,
      params: { radius: 0.95, height: 4.0, turns: 2.3, tip: 0.25, count: 22 },
      parts: { wake: { off: true }, spiral: { off: true }, filament: { off: true }, glints: { size: 2.9, glow: 1.55, brightness: 1.12 }, beacon: { size: 1.15 } },
    },
    shipTrail: {
      about: 'A fast, slender blue-white engine trail spirals tightly down toward a planet, led by a small craft-like head.',
      colors: ['#5ec8ff', '#1a46c8', '#b6f1ff', '#ffffff'], speed: 1.24,
      params: { radius: 1.0, height: 4.15, turns: 3.45, depth: 0.3, width: 0.115, persistence: 0.95, tip: 0.14, count: 6 },
      parts: { star: { size: 0.62 }, glints: { size: 1.1, glow: 1.5 }, beacon: { size: 1.08, glow: 1.4 }, wake: { glow: 1.15 } },
    },
    gemGlint: {
      about: 'A tight amethyst sparkle sweeps quickly across a gem with bright glittering glints.',
      colors: ['#b25cff', '#4a1fa8', '#ff8ae2', '#fff2ff'], speed: 1.18,
      params: { radius: 0.78, height: 2.8, turns: 3.35, depth: 0.28, width: 0.115, persistence: 0.78, tip: 0.21, count: 18 },
      parts: { glints: { size: 1.55, glow: 1.45 }, star: { size: 1.22, glow: 1.22 }, beacon: { size: 0.88 }, wake: { glow: 1.0 } },
    },
  },
  build, reduced: build,
});
