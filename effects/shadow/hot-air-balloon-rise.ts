import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { flightBasket, flightCast, flightSilk } from '../../shapes/hot-air-balloon-rise.ts';

export default defineEffect({
  id: 'shadow.hot-air-balloon-rise',
  title: 'Hot air balloon rising over its shadow',
  category: 'shadow', kind: 'shadow', objects: ['envelope', 'basket'],
  use: 'Place at the basket’s launch point as a hot air balloon lifts off and its shadow slips away across the ground.',
  find: {
    en: ['hot air balloon rises shadow', 'hot air balloon lift off', 'balloon takeoff shadow', 'ascending balloon cast shadow', 'basket lifts off the ground'],
    zh: ['热气球升空投影', '热气球起飞', '热气球升起影子缩小', '吊篮离地'],
  },
  events: ['jump', 'spawn'],
  timing: 'once', duration: 3.2, extent: 2.55, center: [0.32, 1.92], extentMax: 4.05,
  params: {
    radius: { default: 1, min: 0.72, max: 1.22, about: 'Size of the inflated balloon and its basket in launch units.' },
    panels: { default: 7, min: 4, max: 11, about: 'Number of alternating fabric panels across the visible half of the envelope.' },
    height: { default: 1.86, min: 0.95, max: 2.48, about: 'Height gained by the basket before it recedes.' },
    takeoff: { default: 0.46, min: 0.16, max: 0.95, about: 'Seconds of burner warmup before the basket leaves the ground.' },
    drift: { default: -0.48, min: -1.18, max: 0.85, about: 'Sideways travel during the climb, negative for a left breeze.' },
    reach: { default: 1.08, min: 0.65, max: 1.36, about: 'Half length of the projected balloon at launch.' },
    depth: { default: 0.49, min: 0.3, max: 0.74, about: 'Half depth of the cast shadow on the ground plane.' },
    recession: { default: 0.41, min: 0.18, max: 0.66, about: 'Fraction of shadow size lost as altitude increases.' },
  },
  variants: {
    dawn: { about: 'A red and gold balloon throws a long shadow in the early sun.',
      colors: ['#ed493a', '#782644', '#ffc449', '#fff6cf'], params: { reach: 1.36, depth: 0.37, panels: 5, takeoff: 0.8 } },
    crosswind: { about: 'A small balloon climbs fast and sweeps to the right.',
      params: { radius: 0.78, height: 2.38, drift: 0.83, takeoff: 0.19, reach: 0.72 }, speed: 1.24 },
    festival: { about: 'A broad, finely striped balloon makes a leisurely low ascent.',
      params: { radius: 1.19, panels: 11, height: 1.1, drift: -0.95, depth: 0.68, recession: 0.21 }, speed: 0.82 },
  },
  build(fx) {
    const { radius, panels, height, takeoff, drift, reach, depth, recession } = fx.p as Record<
      'radius' | 'panels' | 'height' | 'takeoff' | 'drift' | 'reach' | 'depth' | 'recession', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const size = radius * Math.sqrt(fx.intensity);
    const start = takeoff / fx.duration;
    const flight = (u: number) => ease.smooth(clamp01((u - start) / (0.93 - start)));
    const lift = (u: number) => height * (calm ? 0.32 : 1) * flight(u);
    const sway = (u: number) => Math.sin(phase + u * 7.4) * (calm ? 0.02 : 0.13);
    const x = (u: number) => (drift * (calm ? 0.2 : 1) + sway(u)) * flight(u);
    const open = (u: number) => ease.outCubic(clamp01(u / 0.13));
    const scale = (u: number) => size * open(u) * (1 - 0.12 * flight(u)) * ease.smooth(clamp01((0.985 - u) / 0.24));
    // Recede about the canopy centre rather than lowering the basket back to the floor.
    const y = (u: number) => lift(u) + 1.51 * size * open(u) * (1 - 0.12 * flight(u));
    const heat = (u: number) => 0.18 + 0.8 * Math.exp(-(((u - start) / 0.12) ** 2));
    const footprint = (u: number) => size * open(u) * (1 - recession * flight(u)) * ease.smooth(clamp01((0.94 - u) / 0.26));
    fx.shape(flightCast, {
      name: 'shadow', space: 'ground', dur: fx.duration,
      pos: u => [x(u) + 0.75 * reach * size * open(u) + lift(u) * 0.46, 0],
      size: [u => reach * footprint(u), u => depth * footprint(u)],
      color: fx.recoloured('shadow', true) ? 'primary' : 'dark', color2: 'secondary',
      alpha: u => fx.look.solid > 0 ? 1 : 0.94 - 0.22 * flight(u), glow: 0,
      p: { haze: u => 0.035 + 0.115 * flight(u) },
    });
    fx.shape(flightBasket, {
      name: 'basket', dur: fx.duration, pos: u => [x(u), y(u) - 1.18 * scale(u)],
      size: u => 0.475 * scale(u), color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { swing: u => sway(u) * flight(u), burn: heat },
    });
    fx.shape(flightSilk, {
      name: 'envelope', dur: fx.duration, pos: u => [x(u), y(u)], size: scale,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { panels: Math.round(panels), turn: u => 0.08 * Math.sin(phase) + (calm ? 0 : 0.21 * flight(u)), heat },
    });
    fx.sound('whoosh', { at: 0.05, volume: 0.34, pitch: 0.8 });
    fx.sound('rise', { at: takeoff, volume: 0.26, pitch: 0.85 });
  },
});
