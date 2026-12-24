import { defineEffect, keys, type Vec3 } from '../../core/index.ts';
import { driftingSilk } from '../../shapes/drifting-silk.ts';

function silkLayers(size: number, breadth: number, billow: number, travel: number, pleats: number,
  columns: number, jewel: number, tempo: number, calm: number) {
  const p = { breadth, billow, travel: travel * calm, pleats, columns: Math.round(columns), jewel, tempo: Math.round(tempo), calm };
  const close = { size: keys([0, 1], [0.2, 0.93], [0.6, 0.22], [0.73, 0]) };
  const facing: Vec3 = [-0.26, 0.44, 0.859];
  const at = (d: number): Vec3 => [d * facing[0], d * facing[1], d * facing[2]];
  return [
    { name: 'silk', size, close, facing, pos: at(0), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04, p: { ...p, layer: 0 } },
    { name: 'hem', size, close, facing, pos: at(0.014), color: 'accent', color2: 'core', glow: 0.16, p: { ...p, layer: 1 } },
    { name: 'sparkles', size, close, facing, pos: at(0.032), color: 'core', color2: 'accent', glow: 0.75, p: { ...p, layer: 2 } },
  ] as const;
}

export default defineEffect({
  id: 'ambient.fabric-sparkles',
  title: 'Sparkles on drifting silk',
  category: 'ambient',
  use: 'Place at the centre of a floating scarf or enchanted textile to catch the light as its folds drift.',
  find: {
    en: ['drifting fabric sparkle points', 'shimmering cloth', 'floating silk scarf', 'twinkling sequins', 'glittering veil'],
    zh: ['飘动的布料闪光点', '丝绸闪烁', '漂浮的纱巾', '亮片闪光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.55,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'glints',
  objects: ['silk', 'hem'],
  elemental: true,
  params: {
    span: { default: 2.2, min: 1.55, max: 2.8, about: 'Scale the entire swatch and its embroidery together.' },
    breadth: { default: 0.32, min: 0.22, max: 0.44, about: 'Widen the scarf across the direction of the folds.' },
    billow: { default: 0.16, min: 0.06, max: 0.23, about: 'Raise the travelling waves along the cloth.' },
    drift: { default: 0.09, min: 0.025, max: 0.13, about: 'Set how far the silk sways from its centre.' },
    pleats: { default: 3.5, min: 1.5, max: 5, about: 'Set the number of satin highlights along the fabric.' },
    columns: { default: 7, min: 4, max: 10, about: 'Set the number of glints in each of three scattered rows.' },
    jewel: { default: 0.075, min: 0.045, max: 0.11, about: 'Set the length of the rays at each sparkle peak.' },
    tempo: { default: 3, min: 1, max: 5, about: 'Set how many times each sequin catches light per loop.' },
  },
  variants: {
    moonVeil: { about: 'A broad, slow veil of silver glints for a moonlit scene.', colors: ['#8197db', '#302462', '#b1eeff'], speed: 0.7, params: { breadth: 0.43, pleats: 2, tempo: 2 } },
    festival: { about: 'A narrow fluttering sash with dense golden embroidery for a celebration.', colors: ['#ec3d67', '#821445', '#ffca49'], params: { breadth: 0.23, columns: 10, billow: 0.22, tempo: 5 } },
    looseGlitter: { about: 'Show only the drifting sparkle points over a costume drawn by the game.', parts: { silk: { off: true }, hem: { off: true } }, params: { jewel: 0.11, columns: 9 } },
    starchedEdge: { about: 'A crisp white starched cloth whose stiff hem catches sharp white-blue glints.', colors: ['#eaf3ff', '#6a7f97', '#ffffff', '#cfe6ff'], speed: 0.55, params: { breadth: 0.22, billow: 0.06, drift: 0.025, pleats: 5, columns: 8, jewel: 0.095, tempo: 4 }, parts: { hem: { glow: 1.9 }, sparkles: { glow: 1.5 } } },
  },
  build(fx) {
    const { span, breadth, billow, drift, pleats, columns, jewel, tempo } = fx.p;
    for (const layer of silkLayers(span * Math.sqrt(fx.intensity), breadth, billow, drift, pleats, columns, jewel, tempo, 1)) {
      fx.shape(driftingSilk, layer);
    }
    fx.sound('sparkle', { loop: true });
  },
  reduced(fx) {
    const { span, breadth, billow, drift, pleats, columns, jewel, tempo } = fx.p;
    for (const layer of silkLayers(span * Math.sqrt(fx.intensity), breadth, billow, drift, pleats, columns, jewel, tempo, 0.15)) {
      fx.shape(driftingSilk, layer);
    }
    fx.sound('sparkle', { loop: true });
  },
});
