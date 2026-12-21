import { defineEffect, ease } from '../../core/index.ts';
import { claySlip } from '../../shapes/wet-clay-paste.ts';

export default defineEffect({
  id: 'earth.wet-clay-paste',
  title: 'Wet red clay paste',
  category: 'earth',
  use: 'Place at the centre of a fresh daub as a trowel spreads red clay and light slides over its wet ridges.',
  find: {
    en: ['red clay paste wet shine', 'glossy terracotta smear', 'pottery slip', 'wet mud trowel marks', 'shiny red ochre daub'],
    zh: ['红陶泥湿亮反光', '湿红黏土', '泥浆涂抹', '陶泥刮痕', '赭红泥膏'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.6,
  extent: 1.75,
  extentMax: 2.35,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 1.65, min: 1, max: 2.25, about: 'Half span of the trowel stroke in world units.' },
    breadth: { default: 0.87, min: 0.57, max: 1.12, about: 'Breadth of the clay relative to the length of the stroke.' },
    ridges: { default: 4.3, min: 2.2, max: 6.5, about: 'Number of furrows left by the tool across the paste.' },
    bend: { default: 0.15, min: -0.16, max: 0.32, about: 'Bow of the swipe, from a scoop to a raised arch.' },
    grit: { default: 0.055, min: 0.018, max: 0.105, about: 'Roughness of the torn edges and the wet ridges.' },
    gloss: { default: 1, min: 0.45, max: 1.7, about: 'Width of the wet reflections across the furrows.' },
    spreadTime: { default: 0.32, min: 0.18, max: 0.57, about: 'Fraction of the play spent dragging out the clay.' },
  },
  variants: {
    ironOxide: { about: 'A broad, heavily furrowed daub of dark iron-rich slip.', colors: ['#ba4126', '#6a2017', '#e7844c', '#fff2d8'], params: { breadth: 1.09, ridges: 5.8, bend: 0.23 } },
    kaolin: { about: 'A long, smooth swipe of pale porcelain clay for fine pottery.', colors: ['#f1dec8', '#a29186', '#fad4a4', '#ffffff'], params: { breadth: 0.61, grit: 0.021, ridges: 2.6, gloss: 1.48 }, speed: 0.78 },
    riverMud: { about: 'A short gritty scoop of dull brown riverbank mud.', colors: ['#926044', '#46291e', '#d69963', '#fff5de'], params: { radius: 1.23, grit: 0.1, bend: -0.14, gloss: 0.58, spreadTime: 0.51 } },
    floodlit: {
      about: 'Broad cool floodlight reflections sweep across smooth dark wet clay.',
      colors: ['#3a4d61', '#141f2b', '#6d92b5', '#eaf4ff'],
      params: { ridges: 2.3, gloss: 1.6, grit: 0.02, breadth: 1.08, bend: 0.08, spreadTime: 0.45 },
      parts: {
        paste: { colors: ['#3a4d61', '#141f2b', '#6d92b5', '#eaf4ff'] },
        furrows: { colors: ['#2a3a4c', '#0e1720', '#54708c', '#d8e6f4'] },
        sheen: { colors: ['#c4e0ff', '#5f97cc', '#e8f4ff', '#ffffff'], glow: 1.25 },
      },
      speed: 0.86,
    },
  },
  build(fx) {
    const { radius, breadth, ridges, bend, grit, gloss, spreadTime } = fx.p as Record<'radius' | 'breadth' | 'ridges' | 'bend' | 'grit' | 'gloss' | 'spreadTime', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const angle = fx.rand.range(-0.12, 0.17);
    const size = (u: number) => {
      const deposit = 0.62 + 0.38 * ease.outCubic(Math.min(1, u / spreadTime));
      const lift = Math.min(1, Math.max(0, (u - 0.68) / 0.29));
      return span * deposit * (1 - lift * lift * (3 - 2 * lift));
    };
    const stroke = {
      advance: (u: number) => ease.outCubic(Math.min(1, u / spreadTime)),
      ridges, bend, grit, gloss, breadth,
      gleam: (u: number) => -0.62 + 1.21 * ease.out(Math.min(1, u / 0.95)),
    };
    const paint = fx.recoloured('paste');
    const scored = fx.recoloured('furrows');
    // Follow the same stroke through the deposit, from the compressed troughs up to the wet ridges.
    const level = (h: number) => (u: number): [number, number, number] => [0, 0, size(u) * h * breadth * 0.094];
    for (let i = 0; i <= 8; i++) {
      const layer = i / 8;
      fx.shape(claySlip, {
        name: 'paste', space: 'ground', pos: level(layer), dur: 1.6, size, rot: angle, glow: 0,
        color: paint ? 'primary' : 'bad', color2: paint ? 'accent' : 'gold', color3: 'secondary',
        p: { ...stroke, pass: 0, layer, tinted: paint ? 1 : 0 },
      });
    }
    fx.shape(claySlip, {
      name: 'furrows', space: 'ground', pos: level(0.48), dur: 1.6, size, rot: angle, glow: 0,
      color: scored ? 'secondary' : 'bad', color2: scored ? 'primary' : 'bad', color3: scored ? 'accent' : 'gold',
      p: { ...stroke, pass: 1 },
    });
    fx.shape(claySlip, {
      name: 'sheen', space: 'ground', pos: level(1.02), dur: 1.6, size, rot: angle, glow: 0.08,
      color: fx.recoloured('sheen') ? 'primary' : 'light', color2: fx.recoloured('sheen') ? 'accent' : 'gold', color3: fx.recoloured('sheen') ? 'secondary' : 'bad',
      p: { ...stroke, pass: 2 },
    });
    fx.sound('hit', { volume: 0.18 });
  },
});
