import { defineEffect, keys } from '../../core/index.ts';
import { sandGrooveSunset } from '../../shapes/sand-groove-sunset.ts';

export default defineEffect({
  id: 'earth.sand-groove-sunset',
  title: 'Sand grooves dim at sunset',
  category: 'earth',
  use: 'Place at the centre of a dune as evening shadow climbs from the nearest sand ripples to the horizon.',
  find: {
    en: ['sand grooves dim at sunset', 'last light on wind ripples', 'dune shadows lengthen', 'desert sand at dusk'],
    zh: ['夕阳下沙纹变暗', '沙丘落日', '沙漠暮色', '风吹沙纹上的余晖'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: 3.6,
  extent: 3.2,
  extentMax: 4.4,
  kind: 'shadow',
  objects: ['sand', 'sun'],
  params: {
    radius: { default: 3.1, min: 1.9, max: 4.3, about: 'Half span of the dune and its light.' },
    rows: { default: 9, min: 5, max: 13, about: 'Number of ripples per unit of horizon depth before foreshortening.' },
    bend: { default: 1, min: 0.25, max: 1.65, about: 'How much the wind bends the ridgelines.' },
    rake: { default: 0.16, min: -0.26, max: 0.32, about: 'Slope of the grooves across the sand.' },
    gleam: { default: 0.2, min: 0.09, max: 0.32, about: 'Share of each slope lit along the crest.' },
    grain: { default: 1, min: 0.35, max: 1.8, about: 'Contrast and abundance of sunlit grains.' },
    sun: { default: 0.18, min: 0.11, max: 0.26, about: 'Radius of the sun relative to the dune.' },
    dawn: { default: 0.1, min: 0.04, max: 0.4, about: 'Fraction of the scene spent bringing light over the grooves.' },
    sunset: { default: 0.84, min: 0.48, max: 0.93, about: 'Fraction of the scene before the last light goes out.' },
  },
  variants: {
    catchingLight: {
      about: 'A broad shaft of honey light picks out the edges of fine sand grooves.',
      colors: ['#cf7439', '#663337', '#ffe295', '#fff7d2'],
      params: { rows: 12, gleam: 0.29, grain: 1.6, dawn: 0.4, sunset: 0.93, bend: 0.52, rake: -0.12 },
    },
    redDunes: {
      about: 'A large copper sun sinks behind sweeping red dunes.',
      colors: ['#dd5324', '#4d1532', '#ff9c42', '#ffea99'],
      params: { rows: 5, sun: 0.26, bend: 1.55, rake: 0.27, sunset: 0.61 },
    },
    blueHour: {
      about: 'A thin silver rim lingers on indigo sand after the sun has left the sky.',
      colors: ['#565bc2', '#211941', '#97cdff', '#ebeaff'],
      parts: { sun: { off: true } },
      params: { rake: -0.24, gleam: 0.1, grain: 0.5, sunset: 0.52 },
    },
  },
  build(fx) {
    const { radius, rows, bend, rake, gleam, grain, sun, dawn, sunset } = fx.p;
    const span = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.07, 0.92], [0.12, 1], [0.8, 1], [0.88, 0.7], [0.94, 0.14], [0.96, 0]);
    const size = (u: number) => span * open(u);
    const dusk = (u: number) => {
      const t = u < dawn ? (1 - u / dawn) * 0.8 : Math.min(1, (u - dawn) / (sunset - dawn));
      return t * t * (3 - 2 * t);
    };
    const field = { rows, bend, rake, gleam, grain, sun, dusk };
    // The low sun is a world-fixed disc leaning back above the dune; the dune lies on the receiving floor.
    const sunPos = (u: number): [number, number, number] => [0, 0, -0.34 * size(u)];
    fx.shape(sandGrooveSunset, {
      name: 'sun', dur: 3.6, size, color: 'gold', color2: 'secondary', color3: 'core', glow: 0.16,
      pos: sunPos, facing: [0, 0.42, 0.91], p: { ...field, pass: 0 },
    });
    fx.shape(sandGrooveSunset, {
      name: 'sand', dur: 3.6, size, space: 'ground',
      color: 'primary', color2: 'secondary', color3: fx.recoloured('sand') ? 'accent' : 'gold', glow: 0,
      p: { ...field, pass: 1 },
    });
    fx.shape(sandGrooveSunset, {
      name: 'crests', dur: 3.6, size, space: 'ground', color: 'gold', color2: 'accent', color3: 'core', glow: 0.08,
      p: { ...field, pass: 2 },
    });
    fx.shape(sandGrooveSunset, {
      name: 'grains', dur: 3.6, size, space: 'ground', color: 'accent', color2: 'core', glow: 0.35,
      p: { ...field, pass: 3 },
    });
    fx.sound('wind' as Parameters<typeof fx.sound>[0]);
  },
});
