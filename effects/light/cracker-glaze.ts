import { defineEffect, ease } from '../../core/index.ts';
import { crackerGlaze } from '../../shapes/cracker-glaze.ts';

const duration = 2.4;

export default defineEffect({
  id: 'light.cracker-glaze',
  title: 'Cooling cracker glaze',
  category: 'light',
  use: 'Centre on a freshly glazed cracker as its thin shiny coating cools to a matte finish.',
  find: {
    en: ['cracker glaze dulls while cooling', 'shiny biscuit coating turns matte', 'icing loses its shine', 'drying sugar glaze', 'glossy to matte food surface'],
    zh: ['饼干糖衣冷却变哑光', '薄脆饼干糖霜凝固', '糖浆失去光泽', '釉面冷却'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once', duration, extent: 1.55, extentMax: 2.05,
  kind: 'creep', objects: ['cracker'],
  params: {
    radius: { default: 1.5, min: 0.95, max: 2, about: 'Half-size of the space holding the cracker.' },
    depth: { default: 0.74, min: 0.52, max: 0.94, about: 'Foreshortening of the biscuit and the film on it.' },
    holes: { default: 4, min: 3, max: 6, about: 'Number of docking holes along each side.' },
    rim: { default: 0.11, min: 0.065, max: 0.19, about: 'Width of bare crust around the glaze.' },
    shine: { default: 1, min: 0.5, max: 1.35, about: 'Breadth of the bright window reflected in the hot syrup.' },
    cooling: { default: 1.55, min: 0.82, max: 1.84, about: 'Seconds for the last wet patch to set.' },
    grain: { default: 1, min: 0.3, max: 2, about: 'Roughness of the sugar crystals left in the matte coating.' },
  },
  variants: {
    strawberry: {
      about: 'A quick-setting red fruit glaze brushed almost to the edges.',
      colors: ['#e74137', '#9a2331', '#ffbf5c', '#fff6dd'], params: { cooling: 1.05, rim: 0.07, holes: 3 },
    },
    honey: {
      about: 'Broad golden reflections linger over a thin, low wafer.',
      colors: ['#ffad32', '#a65212', '#f5cf83', '#fff6ca'], params: { depth: 0.56, shine: 1.32, cooling: 1.8 },
    },
    cocoa: {
      about: 'A small dark chocolate biscuit sets with a coarse sugar bloom.',
      colors: ['#a96541', '#421f24', '#e8b46b', '#ffede2'], params: { radius: 1.18, depth: 0.9, holes: 5, grain: 1.9, rim: 0.16 },
    },
    solder: {
      about: 'A shiny silver bead of solder cools to a dull grey matte.',
      colors: ['#b9c5d0', '#46525f', '#e6f3ff', '#f5fbff'], params: { radius: 1.32, depth: 0.82, holes: 3, rim: 0.075, shine: 1.35, cooling: 1.2, grain: 1.8 },
    },
    thickAmber: {
      about: 'A slow, heavy honey glaze loses its shine and deepens to dark amber as it sets.',
      colors: ['#e8a63c', '#6b3510', '#f5b95a', '#ffe6b0'], brightness: 0.92,
      params: { depth: 0.56, shine: 0.55, cooling: 1.84, grain: 1.5, rim: 0.08 }, speed: 0.6,
      parts: { reflection: { brightness: 0.62, saturation: 0.9 } },
    },
  },
  build(fx) {
    const { radius, depth, holes, rim, shine, cooling, grain } = fx.p as Record<
      'radius' | 'depth' | 'holes' | 'rim' | 'shine' | 'cooling' | 'grain', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const rot = 0.09 + 0.16 * fx.rand.next();
    const size = (u: number) => scale * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.8) / 0.19))));
    const cool = (u: number) => Math.min(1, u * duration / cooling);
    const surface = { depth, holes: Math.round(holes), inset: rim, shine, grain, cool, salt: fx.rand.next() };
    const common = { dur: duration, space: 'ground' as const, size, rot, glow: 0 };
    const crackerColor = fx.recoloured('cracker') ? 'secondary' : 'gold';
    const lift = (h: number) => (u: number): [number, number, number] => [0, 0, h * size(u)];
    // Stack the fluted biscuit on the ground plane, with glaze and wet reflection raised above its crust.
    fx.shape(crackerGlaze, { ...common, name: 'cracker', pos: lift(0.015), color: crackerColor, color2: 'accent', color3: 'core',
      p: { ...surface, pass: 0 } });
    fx.shape(crackerGlaze, { ...common, name: 'cracker', pos: lift(0.06), color: crackerColor, color2: 'accent', color3: 'core',
      p: { ...surface, pass: 0 } });
    fx.shape(crackerGlaze, { ...common, name: 'glaze', pos: lift(0.1), color: fx.recoloured('glaze') ? 'primary' : 'bad', color2: fx.recoloured('glaze') ? 'accent' : 'secondary', color3: 'accent',
      p: { ...surface, pass: 1 } });
    fx.shape(crackerGlaze, { ...common, name: 'reflection', pos: lift(0.125), color: fx.recoloured('reflection') ? 'accent' : 'gold', color2: 'core', color3: fx.recoloured('reflection') ? 'primary' : 'bad',
      p: { ...surface, pass: 2 } });
    fx.sound('hit', { at: cooling, volume: 0.08 });
  },
});
