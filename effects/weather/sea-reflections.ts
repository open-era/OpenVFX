import { defineEffect, fade, keys, type Fx, type Particle } from '../../core/index.ts';
import { seaReflections } from '../../shapes/sea-reflections.ts';

type Params = 'span' | 'depth' | 'waves' | 'swell' | 'band' | 'crossing' | 'rain';

function seascape(fx: Fx<Params>, calm: boolean) {
  const { span, depth, waves, swell, band, crossing, rain } = fx.p;
  const radius = span * Math.sqrt(fx.intensity);
  const opening = keys([0, 0], [0.13, 0.86], [0.22, 1], [0.65, 1], [0.84, 0.65], [0.96, 0]);
  const travel = keys([0, -0.82], [crossing, 0], [0.94, 0.89]);
  const x = (u: number) => travel(u) * (calm ? 0.12 : 1);
  const base = {
    dur: fx.duration,
    alpha: opening,
    size: [radius, radius * depth] as const,
  };
  const floor = { ...base, space: 'ground' as const };
  const water = {
    waves, band, swell, x, opening,
    clock: (u: number) => u * (calm ? 0.45 : 3.6),
    phase: fx.rand.range(0, 6.28),
  };
  fx.shape(seaReflections, {
    ...floor, name: 'sea', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...water, pass: 0 },
  });
  fx.shape(seaReflections, {
    ...floor, name: 'reflections', color: 'accent', color2: 'primary', color3: 'core',
    p: { ...water, pass: 1 }, glow: 0.48,
  });
  fx.shape(seaReflections, {
    ...base, name: 'sun', color: 'accent', color2: 'core', color3: 'primary',
    facing: 'upright', p: { ...water, pass: 2 }, glow: 0.25,
  });
  if (rain > 0) {
    // Stagger short overlapping showers along the path of the light.
    for (let i = 0; i < 12; i++) {
      const u = 0.05 + i * 0.058;
      fx.sprites({
        name: 'rain', at: u * fx.duration, emit: 0.18, count: rain * fx.intensity,
        from: { shape: 'box', w: radius * 0.55, h: radius * 0.18, at: [radius * (x(u + 0.1) - 0.08), radius * 0.78] },
        life: [0.31, 0.39], gravity: radius * (calm ? 3 : 11.8), speed: radius * 0.36, dir: 0, spread: 0,
        sprite: 'spark', size: [radius * 0.012, radius * 0.021], aspect: [6, 9],
        color: ['secondary', 'primary', 'core'], alphaOver: fade(0.17, 0.23), glow: 0.12,
        depthOffset: (p: Particle) => (p.r[3] - 0.5) * radius * 0.6,
      });
    }
  }
  fx.sound('sparkle', { at: fx.duration * crossing, volume: 0.23 });
  if (rain > 0) fx.sound('rain', { volume: 0.3 * rain / 26 });
}

export default defineEffect({
  id: 'weather.sea-reflections',
  title: 'Fading sea reflections sweep',
  category: 'weather',
  use: 'Centre on open water as a break in the clouds sends a path of sunlight across the waves.',
  find: {
    en: ['fading sea reflections sweep', 'sun glitter on ocean waves', 'moving path of light on water', 'seascape shimmer'],
    zh: ['海面反光渐隐', '海上波光粼粼', '阳光扫过水面', '海面日光倒影'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: 2.6,
  extent: 3.2,
  extentMax: 4.4,
  kind: 'reflect',
  objects: [],
  params: {
    span: { default: 3, min: 2, max: 4.2, about: 'Half the width of the seascape in units.' },
    depth: { default: 1, min: 0.68, max: 1.16, about: 'Vertical stretch of the sea from horizon to foreground.' },
    waves: { default: 10, min: 6, max: 16, about: 'Number of wave rows from the horizon to the viewer.' },
    swell: { default: 0.65, min: 0.18, max: 1.2, about: 'Height of the rolling crests relative to their spacing.' },
    band: { default: 0.32, min: 0.16, max: 0.55, about: 'Width of the sun path on the water.' },
    crossing: { default: 0.46, min: 0.31, max: 0.62, about: 'Fraction of the sweep when the reflection reaches the centre.' },
    rain: { default: 0, min: 0, max: 36, about: 'Drops in each passing shower, 0 for none.' },
  },
  variants: {
    rainCurtain: {
      about: 'A dense curtain of rain sweeps across choppy open sea under a clouded sky.',
      colors: ['#66bace', '#23395b', '#a5defa', '#e9f9ff'],
      params: { rain: 32, swell: 1.12, waves: 13, band: 0.47 },
      parts: { sun: { off: true }, reflections: { opacity: 0.55 } },
    },
    moonrise: {
      about: 'A narrow column of silver glimmers slowly across dark blue water.',
      colors: ['#4172bb', '#192558', '#99ceff'], speed: 0.68,
      params: { swell: 0.2, waves: 15, band: 0.18 },
    },
    sunset: {
      about: 'Broad copper ripples catch the last golden light of the evening.',
      colors: ['#e5604e', '#5a2859', '#ffac50', '#fff7b3'],
      params: { waves: 7, depth: 0.78, band: 0.52, crossing: 0.6 },
    },
    duskFade: {
      about: 'A cold violet-blue sea slowly darkens as its last dim glimmers fade out.',
      colors: ['#4a6496', '#0e1834', '#847cba', '#cbc4e4'], speed: 0.56,
      brightness: 0.85, glow: 0.55,
      params: { swell: 0.38, waves: 8, depth: 0.84, band: 0.3, crossing: 0.6 },
      parts: { sun: { opacity: 0.32 }, reflections: { opacity: 0.52 } },
    },
    silverTide: {
      about: 'Calm shallow water turns silver as a slow, narrow glimmer path dims away.',
      colors: ['#c0c0c0', '#5d6b74', '#e9f0f2', '#ffffff'], speed: 0.62,
      brightness: 0.82, glow: 0.5,
      params: { swell: 0.22, waves: 6, depth: 0.74, band: 0.24, crossing: 0.52 },
      parts: { sun: { off: true }, reflections: { opacity: 0.55 }, sea: { brightness: 1.08 } },
    },
  },
  build: fx => seascape(fx, false),
  reduced: fx => seascape(fx, true),
});
