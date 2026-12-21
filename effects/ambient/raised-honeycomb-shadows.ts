import { defineEffect, type Fx } from '../../core/index.ts';
import { honeycombRelief } from '../../shapes/honeycomb-relief.ts';

type Param = 'reach' | 'cols' | 'wall' | 'relief' | 'sway' | 'cloud' | 'bands' | 'pace' | 'glint';
type Builder = Fx<Param>;

const TAU = Math.PI * 2;

// Lay out the whole comb from one builder so the full and reduced versions share a shape.
function shadeComb(fx: Builder, calm: boolean) {
  const { reach, cols, wall, relief, sway, cloud, bands, pace, glint } = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.round(cols));
  const cycles = Math.max(1, Math.round(pace));
  const seed = fx.rand.next() * 17;
  const base = fx.rand.range(0, TAU);
  const reachNow = reach * Math.sqrt(fx.intensity);
  const shut = (u: number) => Math.max(0, 1 - u * 1.25) ** 2;
  const motion = calm ? (u: number) => 0.15 * Math.sin(TAU * u) : (u: number) => u;
  const p = { cols: n, wall, relief, angle: base, sway, pace: cycles, cloud, bands, seed, glint, motion };
  const place = { space: 'ground' as const, dur: 6, size: reachNow, close: { size: shut } };

  // The raised honeycomb itself, its rims catching the low light as its shadows shift.
  fx.shape(honeycombRelief, {
    ...place, name: 'cells', color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.06, p: { ...p, pass: 0 },
  });
  // Broad shade bands drifting over the relief, darkening whole groups of cells.
  fx.shape(honeycombRelief, {
    ...place, name: 'shadows', color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...p, pass: 1 },
  });
  // Bright glints sliding along the inner rims that face the light.
  fx.shape(honeycombRelief, {
    ...place, name: 'glints', color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.5, p: { ...p, pass: 2 },
  });
  fx.sound('wind', { loop: true, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.raised-honeycomb-shadows',
  title: 'Shifting shadows on raised honeycomb',
  category: 'ambient',
  use: 'Lay on a floor or panel when a low moving light drags shifting rim shadows across raised hexagonal honeycomb cells.',
  find: {
    en: ['shifting shadows on raised honeycomb', 'moving shadows inside honeycomb cells', 'raised hexagonal comb relief', 'changing rim shadows on hex cells', 'raking light across honeycomb'],
    zh: ['凹凸蜂巢上的移动阴影', '六角蜂巢单元内的光影', '蜂巢浮雕阴影', '光影扫过蜂巢'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 6,
  release: 0.6,
  extent: 2.5,
  extentMax: 3.4,
  kind: 'shadow',
  objects: ['cells'],
  params: {
    reach: { default: 2.5, min: 1.7, max: 3.4, about: 'Half-width of the honeycomb patch in effect units.' },
    cols: { default: 7, min: 4, max: 10, about: 'Approximate number of hexagonal cells across the patch.' },
    wall: { default: 0.2, min: 0.1, max: 0.32, about: 'Share of each cell taken by its raised rim.' },
    relief: { default: 0.62, min: 0.2, max: 0.95, about: 'How far each raised rim casts its shadow across the cell floor.' },
    sway: { default: 1.5, min: 0.5, max: 2.6, about: 'Angle in radians the light swings across the relief.' },
    cloud: { default: 0.55, min: 0.2, max: 1, about: 'Coverage of the broad drifting shade bands crossing the comb.' },
    bands: { default: 2, min: 1, max: 4.5, about: 'How many shade bands drift across the patch.' },
    pace: { default: 2, min: 1, max: 3, about: 'How many times the light and shade sweep the comb each loop.' },
    glint: { default: 0.8, min: 0.25, max: 1.3, about: 'Width of the bright glints on the lit inner rims.' },
  },
  variants: {
    dusk: {
      about: 'A low amber evening light rakes the comb and throws long shadows while the shade creeps slowly.',
      colors: ['#ffb347', '#7a3b1a', '#ffe08a'], speed: 0.8,
      params: { relief: 0.85, sway: 0.9, pace: 1, cloud: 0.45, glint: 0.7, wall: 0.24 },
    },
    gust: {
      about: 'Brisk daylight swings the light quickly and drives thick cloud shade bands across the honeycomb.',
      colors: ['#f4e8c8', '#b07a3c', '#fff3b0'], speed: 1.5,
      params: { sway: 2.2, pace: 3, bands: 3.5, cloud: 0.9, relief: 0.45, cols: 8 },
    },
    comb: {
      about: 'A close, broad-celled comb with thick wax rims and strong glints for a honey-gold mood.',
      colors: ['#ffc21a', '#8a4a00', '#fff1a0'],
      params: { cols: 5, wall: 0.3, relief: 0.7, glint: 1.25, cloud: 0.45, sway: 1.1 },
    },
    moon: {
      about: 'Cool blue moonlight dims the glints and spreads deep soft cloud shadows over the comb.',
      colors: ['#9fd0ff', '#243a78', '#e4f4ff'], speed: 0.7,
      params: { sway: 0.7, relief: 0.78, cloud: 1, bands: 1.4, glint: 0.35, wall: 0.16 },
    },
  },
  build(fx) { shadeComb(fx, false); },
  reduced(fx) { shadeComb(fx, true); },
});
