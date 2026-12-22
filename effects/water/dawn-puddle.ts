import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { daybreakPool, daybreakRipple, daybreakSun } from '../../shapes/water-dawn-puddle.ts';

export default defineEffect({
  id: 'water.dawn-puddle',
  title: 'Dawn puddle',
  category: 'water',
  use: 'Place on wet ground at daybreak to catch the changing sky and a trembling path of sunlight.',
  find: {
    en: ['dawn puddle blue to pink', 'morning sky reflected in a puddle', 'sunrise on wet pavement', 'first light on rippling water'],
    zh: ['黎明水洼由蓝变粉', '积水倒映朝霞', '湿路日出倒影', '晨光水波'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4, extent: 2.5, extentMax: 3.4,
  kind: 'reflect', objects: ['puddle'],
  params: {
    radius: { default: 2.4, min: 1.3, max: 3.3, about: 'Half width of the wet patch in ground units.' },
    depth: { default: 0.56, min: 0.38, max: 0.82, about: 'Front to back reach compared with the width.' },
    bank: { default: 0.7, min: 0.18, max: 1, about: 'Irregularity of the shoreline.' },
    lip: { default: 0.06, min: 0.03, max: 0.14, about: 'Width of the dark wet rim.' },
    sunrise: { default: 0.46, min: 0.31, max: 0.62, about: 'Fraction of the play when the dawn colour reaches the middle.' },
    sun: { default: 0.145, min: 0.085, max: 0.21, about: 'Size of the solar reflection relative to the pool.' },
    offset: { default: 0.11, min: -0.29, max: 0.32, about: 'Horizontal position of the reflected light.' },
    bands: { default: 8, min: 4, max: 13, about: 'Number of wave crests per half depth of the reflection.' },
    speed: { default: 1.4, min: 0.65, max: 2.5, about: 'Rate of drift of the sky and ripple trains.' },
    spread: { default: 0.38, min: 0.24, max: 0.55, about: 'Distance the paired rings travel across the surface.' },
  },
  variants: {
    blueToPink: { about: 'A cobalt night turns to rose under a broad, pale sunrise.',
      colors: { primary: '#2865df', secondary: '#ff71ac', accent: '#836ac9', core: '#fff5db' },
      params: { sun: 0.165, depth: 0.66, sunrise: 0.41 } },
    still: { about: 'A long narrow roadside puddle catches the first light in a few quiet bands.',
      params: { depth: 0.39, speed: 0.7, bank: 0.32, bands: 4, offset: -0.19 }, parts: { ripples: { off: true } } },
    copper: { about: 'A small rain pool lights up in copper and gold under a low sun.',
      colors: ['#394278', '#ff884e', '#ab426c', '#ffe69d'], params: { radius: 1.8, bank: 1, bands: 11, sun: 0.2, spread: 0.51 } },
    violetGrass: { about: 'A violet dusk sky lies mirrored in a wide shallow wet patch with a grassy green edge.',
      colors: ['#5a2bb0', '#c07bff', '#5ec244', '#f0dcff'],
      params: { bank: 1, lip: 0.12, depth: 0.6, bands: 7, speed: 1.1, sun: 0.13, offset: -0.08, spread: 0.44 } },
  },
  build(fx) {
    const { radius, depth, bank, lip, sunrise, sun, offset, bands, speed, spread } = fx.p as
      Record<'radius' | 'depth' | 'bank' | 'lip' | 'sunrise' | 'sun' | 'offset' | 'bands' | 'speed' | 'spread', number>;
    const seed = 12 * fx.rand.next();
    const calm = fx.reduced;
    const reach = radius * Math.sqrt(fx.intensity);
    const span = (u: number) => reach * ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.985 - u) / 0.19));
    const ground = { dur: fx.duration, space: 'ground', size: [span, (u: number) => depth * span(u)] } as const;
    const dawn = (u: number) => ease.smooth(clamp01((u - sunrise) / 0.71 + 0.5));
    const drift = (u: number) => u * speed * (calm ? 0.22 : 1.65);
    const sky = { seed, bank, dawn, drift };
    fx.shape(daybreakPool, { ...ground, name: 'puddle', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...sky, lip }, glow: 0 });
    fx.shape(daybreakSun, { ...ground, name: 'sunlight', color: 'core', color2: 'primary', color3: 'accent',
      p: { ...sky, sun, offset, bands, chop: calm ? 0.018 : 0.092 }, glow: 0.18 });
    const cycle = (u: number) => drift(u) + seed;
    fx.shape(daybreakRipple, { ...ground, name: 'ripples', color: 'core', color2: 'accent', glow: 0.06,
      p: { seed, bank, spread, front: u => cycle(u) % 1, back: u => (cycle(u) + 0.46) % 1 } });
    fx.sound('rise', { at: fx.duration * (sunrise - 0.18), volume: 0.12, pitch: 0.74 });
  },
});
