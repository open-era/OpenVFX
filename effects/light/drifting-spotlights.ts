import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { smokyBeam } from '../../shapes/drifting-spotlights.ts';

type Params = 'count' | 'spacing' | 'sweep' | 'width' | 'haze' | 'depth';

function cast(fx: Fx<Params>, calm: boolean): void {
  const { spacing, sweep, width, haze, depth } = fx.p;
  const count = Math.round(fx.p.count);
  const phase = fx.rand.angle();
  const travel = sweep * (calm ? 0.12 : 1);
  const radius = width * (0.8 + 0.2 * Math.sqrt(fx.intensity));
  const shut = fx.look.solid > 0
    ? keys([0, 1], [0.36, 0.44], [0.49, 0])
    : keys([0, 1], [0.68, 0.18], [0.82, 0]);
  const tones: Role[] = ['primary', 'accent', 'secondary'];
  for (let i = 0; i < count; i++) {
    const lane = count === 1 ? 0 : 2 * i / (count - 1) - 1;
    const source = lane * spacing;
    const angle = phase + i * 2.15;
    const landing = (u: number) => source * 0.52 + travel * Math.sin(2 * Math.PI * u + angle);
    const half = (u: number) => (landing(u) - source) / 2;
    const box = (u: number) => Math.abs(half(u)) + radius * 1.65;
    const color = tones[i % 3]!;
    fx.shape(smokyBeam, {
      name: 'shafts', size: [box, 2.2], pos: u => [source + half(u), 2],
      color, color2: 'secondary', color3: i === 2 ? 'primary' : 'core', glow: 0.42,
      p: {
        lean: u => half(u) / box(u), spread: u => radius / box(u),
        haze, drift: calm ? 0.1 : 1,
      },
      close: { p: { spread: shut }, alpha: fx.look.solid > 0 ? keys([0, 1], [0.49, 1], [0.5, 0]) : shut },
    });
    fx.shape(disc, {
      name: 'pools', space: 'ground', pos: u => [landing(u), 0],
      size: [radius * 1.35, radius * depth * 1.35],
      p: { radius: 0.76, hole: -0.3, bloom: 1.4 },
      color, color2: 'core', glow: 0.54, close: { size: shut },
    });
    fx.shape(disc, {
      name: 'flares', pos: [source, 4], size: [radius * 0.45, radius * 0.21],
      p: { radius: 0.62, hole: -0.3, bloom: 2.1 },
      color, color2: 'core', glow: 0.85, close: { size: shut },
    });
  }
  fx.sound('sweep', { volume: 0.32, pitch: 0.62 });
}

export default defineEffect({
  id: 'light.drifting-spotlights',
  title: 'Drifting spotlights in smoky air',
  category: 'light',
  use: 'Place at stage centre to sweep crossing cones of light through curls of smoke above the floor.',
  find: {
    en: ['drifting spotlights in smoky air', 'stage lights through fog', 'moving searchlights', 'concert haze'],
    zh: ['烟雾中移动的聚光灯', '舞台光束', '探照灯扫过烟雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 0.6,
  extent: 2.65,
  extentMax: 3.65,
  center: [0, 2],
  kind: 'lightcast',
  objects: [],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of independently aimed spotlights.' },
    spacing: { default: 1.48, min: 0.72, max: 1.92, about: 'Distance from centre to each outer light.' },
    sweep: { default: 1.05, min: 0.32, max: 1.56, about: 'Sideways travel of each pool from its resting point.' },
    width: { default: 0.58, min: 0.34, max: 0.82, about: 'Radius of each cone where it reaches the stage.' },
    haze: { default: 1.1, min: 0.22, max: 1.9, about: 'Density of smoke scattering the light.' },
    depth: { default: 0.33, min: 0.18, max: 0.59, about: 'Depth of each pool relative to its width.' },
  },
  variants: {
    blueShadow: {
      about: 'A lone cool spotlight wanders through deep blue shadow for a quiet solo.',
      colors: ['#3b8afc', '#111b62', '#71cfff', '#bfdfff'],
      params: { count: 1, width: 0.79, sweep: 1.32, haze: 0.78 }, speed: 0.75,
    },
    cabaret: {
      about: 'A close pair of broad amber lights crosses in thick smoke.',
      colors: ['#ffb345', '#bc412a', '#ff7b58'],
      params: { count: 2, width: 0.78, spacing: 0.94, haze: 1.68 },
    },
    concert: {
      about: 'Four narrow lights rake a wide stage in alternating colours.',
      params: { count: 4, spacing: 1.9, width: 0.39, sweep: 1.44 }, speed: 1.5,
    },
    dustHeadlights: {
      about: 'Two warm white headlight beams cut across thick airborne dust.',
      colors: ['#ffe1a6', '#a8742e', '#fff0cf', '#fffaf0'],
      params: { count: 2, spacing: 1.05, sweep: 1.56, width: 0.58, haze: 1.82, depth: 0.58 },
      parts: {
        flares: { off: true },
        pools: { opacity: 0.62, glow: 0.7 },
      },
      glow: 1.35, intensity: 1.15, speed: 0.75,
    },
    harborMist: {
      about: 'Slow banks of harbor smoke drift over a row of warm quay lamps and soften their points into blurred halos.',
      colors: ['#ffc470', '#819db2', '#ffe8bd', '#fffcf5'],
      params: { count: 3, spacing: 1.82, sweep: 0.42, width: 0.8, haze: 1.9, depth: 0.54 },
      parts: {
        shafts: { opacity: 0.88, glow: 1.0 },
        flares: { size: 3.4, opacity: 0.44, glow: 1.1, saturation: 0.8 },
        pools: { size: 1.15, opacity: 0.55, glow: 0.95 },
      },
      glow: 1.1, intensity: 0.9, speed: 0.48,
    },
    icyFloodlights: {
      about: 'Two broad white-blue floodlights sweep wide arcs through frozen haze.',
      colors: ['#6fd2ff', '#1b5a86', '#bfeaff', '#eafaff'],
      params: { count: 2, spacing: 1.65, sweep: 1.52, width: 0.82, haze: 1.88, depth: 0.54 },
      parts: {
        shafts: { glow: 1.05 },
        pools: { opacity: 0.6, glow: 0.85 },
      },
      glow: 1.25, intensity: 1.05, speed: 1.15,
    },
    warmUplights: {
      about: 'Three warm amber stage lights slowly rise from the floor and fan upward through drifting haze.',
      colors: ['#ff9d3d', '#9c3f18', '#ffc978', '#ffe8bd'],
      params: { count: 3, spacing: 1.42, sweep: 1.18, width: 0.7, haze: 1.72, depth: 0.48 },
      parts: {
        shafts: { rotation: Math.PI, offset: [0, 4], glow: 0.95 },
        flares: { offset: [0, -4], size: 1.7, glow: 1.1 },
        pools: { rotation: Math.PI, size: 0.62, opacity: 0.46 },
      },
      glow: 1.15, speed: 0.4, intensity: 1.0,
    },
    ventUplight: {
      about: 'A single beam rises from a glowing floor vent and sways up through thick vent haze.',
      colors: ['#8ff5cf', '#1e6f66', '#d6fff2', '#f4fffb'],
      params: { count: 1, width: 0.6, sweep: 1.42, haze: 1.88, depth: 0.42 },
      parts: {
        shafts: { rotation: Math.PI, offset: [0, 4] },
        flares: { offset: [0, -4], size: 1.75, glow: 1.15 },
        pools: { rotation: Math.PI, size: 0.55, opacity: 0.4 },
      },
      glow: 1.25, speed: 0.65,
    },
  },
  build: fx => cast(fx, false),
  reduced: fx => cast(fx, true),
});
