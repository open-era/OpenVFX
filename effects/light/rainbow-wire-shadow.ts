import { defineEffect, keys } from '../../core/index.ts';
import { wireSunbow } from '../../shapes/wire-sunbow.ts';

export default defineEffect({
  id: 'light.rainbow-wire-shadow',
  title: 'Wire shadow on a rainbow',
  category: 'light',
  use: 'Place at the middle of a projected rainbow to show a wire crossing the light as the spectrum opens.',
  find: {
    en: ['dark wire shadow on rainbow', 'cable silhouette across a rainbow', 'obstructed spectrum', 'prism light with a dark stripe'],
    zh: ['彩虹上的暗线', '电线投影在彩虹上', '被遮挡的光谱', '棱镜光带上的阴影'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: 1.6,
  extent: 2.1,
  extentMax: 2.7,
  kind: 'shadow',
  objects: [],
  params: {
    radius: { default: 2.05, min: 1.35, max: 2.65, about: 'Sets the size of the entire projection.' },
    arc: { default: 1.3, min: 0.85, max: 1.48, about: 'How far the bow reaches on each side in radians.' },
    breadth: { default: 0.29, min: 0.2, max: 0.36, about: 'Spread of the dispersed colours across the bow.' },
    wire: { default: 0.062, min: 0.035, max: 0.105, about: 'Thickness of the dark wire cast across the light.' },
    slope: { default: 0.48, min: -0.68, max: 0.78, about: 'Lean of the shadow away from vertical.' },
    travel: { default: 0.26, min: 0.065, max: 0.42, about: 'How far the passing wire shadow moves on either side of centre.' },
    opening: { default: 0.24, min: 0.12, max: 0.46, about: 'Fraction of the play spent opening the rainbow.' },
  },
  variants: {
    highNoon: { about: 'A broad bright arch with a nearly still vertical shadow.', params: { arc: 1.47, slope: 0, travel: 0.07, breadth: 0.36 }, speed: 0.72 },
    moonbow: { about: 'A thin cool spectrum with a heavy crossing shadow for moonlit scenes.', colors: ['#86afff', '#46ede1', '#9762de'], params: { slope: -0.62, breadth: 0.2, wire: 0.09 } },
    sunCatch: { about: 'A small fast glint of rainbow cut by a fine moving thread.', params: { radius: 1.42, arc: 0.91, opening: 0.13, wire: 0.039, travel: 0.38 }, speed: 1.45 },
    prismSweep: { about: 'A broad wire-free prism rainbow that turns as it opens to sweep across the wall.', spin: 2, speed: 1.25, parts: { wireShadow: { off: true } }, params: { arc: 1.47, breadth: 0.36, radius: 2.4, opening: 0.13 } },
  },
  build(fx) {
    const { radius, arc, breadth, wire, slope, travel, opening } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [opening * 0.45, 0.78], [opening, 1], [0.7, 1], [0.86, 0.62], [0.96, 0]);
    const span = (u: number) => arc * open(u);
    const width = (u: number) => breadth * open(u);
    const offset = (u: number) => -travel * Math.cos(Math.PI * u) * open(u);
    const sweep = (u: number) => (u * 2 - 1) * arc;
    const p = { arc: span, breadth: width, wire, slope, offset, sweep };
    const sizing = (u: number) => size * Math.min(1, open(u) * 3);
    fx.shape(wireSunbow, {
      name: 'spectrum', dur: 1.6, size: sizing, pos: u => [0, 0, -0.015 * sizing(u)], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...p, layer: 0, dispersion: fx.recoloured('spectrum') ? 0 : 1 },
    });
    fx.shape(wireSunbow, {
      name: 'fringe', dur: 1.6, size: sizing, pos: [0, 0, 0], facing: 'upright',
      color: 'accent', color2: 'core', glow: 0.32,
      p: { ...p, layer: 1 },
    });
    fx.shape(wireSunbow, {
      name: 'wireShadow', dur: 1.6, size: sizing, pos: u => [0, 0, 0.018 * sizing(u)], facing: 'upright',
      color: fx.recoloured('wireShadow', true) ? 'primary' : 'dark', glow: 0,
      p: { ...p, layer: 2 },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
  },
});
