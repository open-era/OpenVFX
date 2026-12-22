import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { pathSun, pathWorld, planetTrack } from '../../shapes/concentric-planet-paths.ts';

function build(fx: Fx) {
  const { count, radius, spacing, width, planetSize, starSize, wake, haze, turns } = fx.p as
    Record<'count' | 'radius' | 'spacing' | 'width' | 'planetSize' | 'starSize' | 'wake' | 'haze' | 'turns', number>;
  const n = Math.round(count);
  const outer = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const calm = fx.reduced;
  const tracks = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const r = outer * (0.33 + 0.67 * Math.pow(t, spacing));
    const start = phase + i * 2.4 + fx.rand.range(-0.38, 0.38);
    // Whole revolutions make even the fastest inner world meet its wake at the seam.
    const laps = Math.round(turns) + n - i - 1;
    const angle = (u: number) => start + (calm ? 0.055 * Math.sin(TAU * u) : TAU * laps * u);
    const tone = (['accent', 'secondary', 'primary'] as const)[i % 3]!;
    const size = outer * planetSize * (i === n - 2 ? 1.2 : 0.78 + 0.28 * t);
    const pos = (u: number): [number, number, number] => [r * Math.cos(angle(u)), r * Math.sin(angle(u)), size];
    return { r, angle, pos, tone, size, t };
  });

  for (const { r, angle, tone, t } of tracks) {
    const size = r / 0.8;
    fx.shape(planetTrack, {
      name: 'paths', space: 'ground', size, color: tone, color2: 'core', color3: tone, glow: 0.52,
      p: { bearing: angle, width: width * outer / size, wake, mist: Math.min(0.18, haze * outer / size) },
      close: { size: keys([0, 1], [0.28 + 0.15 * t, 1], [0.49 + 0.26 * t, 0], [1, 0]) },
    });
  }
  for (const { angle, pos, tone, size } of tracks) {
    fx.shape(pathWorld, {
      name: 'planets', space: 'ground', facing: 'camera', pos, size: size / 0.72, color: 'secondary', color2: tone === 'secondary' ? 'primary' : tone,
      color3: 'core', glow: 0.08,
      p: { angle, bands: fx.rand.range(0.15, 0.53), tilt: fx.rand.range(-0.45, 0.45) },
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });
  }
  fx.shape(pathSun, {
    name: 'sun', space: 'ground', facing: 'camera', pos: [0, 0, outer * starSize * 0.42], size: outer * starSize, color: 'core', color2: 'accent', color3: 'primary', glow: 0.72,
    rot: u => phase + (calm ? 0 : TAU * u),
    p: { rays: u => 0.4 + (calm ? 0.02 : 0.1) * Math.cos(6 * TAU * u) },
    close: { size: keys([0, 1], [0.56, 1], [0.66, 1.14], [0.88, 0], [1, 0]) },
  });
  fx.sound('sparkle', { pitch: 0.78, volume: 0.24 });
  fx.sound('charge', { loop: true, pitch: 0.58, volume: 0.075 });
}

export default defineEffect({
  id: 'cosmic.concentric-planet-paths', title: 'Glowing concentric planet paths', category: 'cosmic',
  use: 'Place the sun at the centre of a star map to trace nested circular routes as planets travel around it.',
  find: {
    en: ['glowing concentric planet paths', 'nested planetary orbits', 'solar system map', 'planets circling a star', 'luminous orbital tracks'],
    zh: ['发光同心行星轨道', '行星公转', '太阳系星图', '环绕恒星的行星', '多层同心圆轨迹'],
  },
  kind: 'orbit', objects: ['sun', 'planets'], events: ['objective'],
  timing: 'loop', duration: 12, release: 0.78, elemental: true, extent: 3, extentMax: 4,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of nested circles, with one world on each.' },
    radius: { default: 2.4, min: 1.7, max: 3.2, about: 'Radius of the outermost orbit in units.' },
    spacing: { default: 1, min: 0.8, max: 1.18, about: 'Spacing exponent; higher values bring the inner orbits closer together.' },
    width: { default: 0.019, min: 0.012, max: 0.027, about: 'Width of the filament relative to the outer radius.' },
    planetSize: { default: 0.077, min: 0.05, max: 0.094, about: 'Typical planet radius as a fraction of the outer orbit.' },
    starSize: { default: 0.24, min: 0.14, max: 0.29, about: 'Reach of the solar corona relative to the outer orbit.' },
    wake: { default: 1.45, min: 0.48, max: 2.85, about: 'Length in radians of the bright wake along each orbit.' },
    haze: { default: 0.062, min: 0.025, max: 0.1, about: 'Spread of light around each path in soft styles, relative to the outer radius.' },
    turns: { default: 2, min: 1, max: 3, about: 'Whole laps per cycle for the outer planet, with one extra lap per inner track.' },
  },
  variants: {
    twinWorlds: { about: 'Two large worlds circle a warm star on broad amber tracks.',
      colors: ['#ff9154', '#bd485f', '#ffce6e', '#fff4c3'], params: { count: 2, width: 0.027, planetSize: 0.094, starSize: 0.29 } },
    iceSystem: { about: 'Five fine blue orbits carry small icy planets with long wakes.',
      colors: ['#51ebff', '#4971da', '#a2edff', '#f0ffff'], params: { count: 5, planetSize: 0.053, width: 0.013, wake: 2.7, turns: 1 } },
    navigation: { about: 'Three luminous routes without celestial bodies frame a map marker.',
      objects: false, params: { count: 3, spacing: 1.18, width: 0.026, wake: 0.75 } },
    eclipse: { about: 'A pale world skims the glowing rim of a large golden star, eclipsing its edge.',
      colors: { primary: '#ff8a3c', secondary: '#5b3f7a', accent: '#ffcf6b', core: '#fff7e2' },
      params: { count: 2, planetSize: 0.094, starSize: 0.29, width: 0.016, wake: 1.6 },
      parts: {
        sun: { colors: { core: '#fffbe8', accent: '#ffd166', primary: '#ff8a2e' }, size: 1.45 },
        planets: { colors: { secondary: '#7c88a8', primary: '#e6edff', accent: '#eef3ff', core: '#fff1c8' }, size: 1.6 },
        paths: { colors: { primary: '#7a6cff', secondary: '#3d2f9a', accent: '#7aa8ff', core: '#dce8ff' }, opacity: 0.8 },
      } },
  },
  build, reduced: build,
});
