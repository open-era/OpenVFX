import { defineEffect, keys } from '../../core/index.ts';
import { gateBoard } from '../../shapes/gate-board.ts';

function makeBoard(steady: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { span, height, lamps, weight, duty, arrow } = fx.p as Record<'span' | 'height' | 'lamps' | 'weight' | 'duty' | 'arrow', number>;
    const size = span * Math.sqrt(fx.intensity);
    const flash = (u: number) => steady ? 0.91 : Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * (u - 0.23)), duty);
    const common = { dur: 1, size, close: { size: keys([0, 1], [0.18, 1.035], [0.7, 0.08], [0.84, 0]) } };
    const plate = { height, weight, count: Math.round(lamps), arrow };
    // Stack rear housing plates behind the lit face so the lightbox has real thickness without dropping to the floor.
    for (const z of [-0.24, -0.19, -0.14, -0.09, -0.04]) {
      fx.shape(gateBoard, {
        ...common, name: 'board', pos: [0, 0, z], facing: 'upright',
        color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
        p: { ...plate, layer: 0 },
      });
    }
    fx.shape(gateBoard, {
      ...common, name: 'board', pos: [0, 0, 0], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...plate, layer: 0 },
    });
    fx.shape(gateBoard, {
      ...common, name: 'letters', pos: [0, 0, 0.04], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'primary', glow: 0.12,
      p: { ...plate, layer: 1, power: fx.recoloured('letters') ? 0 : 1, beam: (u) => 0.12 + 0.88 * flash(u) },
    });
    fx.shape(gateBoard, {
      ...common, name: 'arrows', pos: [0, 0, 0.05], facing: 'upright',
      color: 'accent', color2: 'primary', glow: 0.08,
      p: { ...plate, layer: 2, beam: (u) => flash(u + 0.09) },
    });
    fx.shape(gateBoard, {
      ...common, name: 'lamps', pos: [0, 0, 0.065], facing: 'upright',
      color: fx.recoloured('lamps', true) ? 'primary' : 'core', color2: 'accent', glow: 0.16,
      p: { ...plate, layer: 3, power: fx.recoloured('lamps') ? 0 : 1, beam: flash, chase: steady ? 0 : 1 },
    });
    fx.sound('click' as Parameters<typeof fx.sound>[0]);
  };
}

export default defineEffect({
  id: 'light.gate-board-flash',
  title: 'Flashing gate board sign',
  category: 'light',
  use: 'Center this illuminated GATE board above an entrance when its lane opens or a checkpoint becomes active.',
  find: {
    en: ['flashing white gate board sign', 'blinking GATE lettering', 'checkpoint sign lights', 'entrance marquee', 'gate open signal'],
    zh: ['闪烁白光闸门指示牌', '入口灯牌', '关卡通行提示', '登机口闪灯', '闸口标志'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: 1,
  release: 0.4,
  extent: 2.1,
  extentMax: 2.65,
  kind: 'glow',
  objects: ['board'],
  params: {
    span: { default: 2, min: 1.45, max: 2.5, about: 'Half span of the sign and its light spill.' },
    height: { default: 0.43, min: 0.37, max: 0.54, about: 'Panel height relative to the width of the sign.' },
    lamps: { default: 11, min: 5, max: 17, about: 'Number of lamps across each rail.' },
    weight: { default: 0.032, min: 0.023, max: 0.041, about: 'Thickness of the illuminated lettering.' },
    duty: { default: 3, min: 1, max: 7, about: 'Higher values shorten the bright part of each flash.' },
    arrow: { default: 0.135, min: 0.085, max: 0.19, about: 'Height of the two inward pointing arrows.' },
  },
  variants: {
    boarding: { about: 'A tall blue airport sign with a long white pulse.', colors: ['#40adff', '#193372', '#5affea', '#ffffff'], params: { height: 0.52, lamps: 7, duty: 1.3 } },
    express: { about: 'A narrow amber lane marker with many short chasing lights.', colors: ['#ffb635', '#7d360d', '#ffe054', '#fff9df'], params: { height: 0.38, lamps: 17, weight: 0.026, duty: 6 } },
    sideDoor: { about: 'A small green doorway plaque without the lamp rails.', scale: 0.7, colors: ['#28d796', '#164051', '#aaff97', '#edfff1'], parts: { lamps: { off: true } }, params: { arrow: 0.18, weight: 0.038 } },
  },
  build: makeBoard(false),
  reduced: makeBoard(true),
});
