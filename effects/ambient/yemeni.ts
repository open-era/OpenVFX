import { defineEffect, fade, fall, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { gypsumTown } from '../../shapes/ambient-gypsum.ts';

type Param = 'windows' | 'storeys' | 'windowSize' | 'trim' | 'dusk' | 'shade' | 'brightness' | 'motes';

/** One dusk. 6 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 6;
const RELEASE = 0.6;
/** World size of one storey's cell of a tower house, in units. */
const CELL_W = 1;
const CELL_H = 1.3;

export default defineEffect({
  id: 'ambient.yemeni',
  title: 'Gypsum trim dusk',
  category: 'ambient',
  kind: 'wash',
  objects: ['walls', 'trim', 'panes'],
  use: 'A walled town of tower houses at dusk: white window trim catches the last light, then goes out as the shadows climb the lanes. Play it behind a town, a market or a skyline, and stop it when the scene changes.',
  find: {
    en: ['dusk', 'sunset town', 'tower houses', 'gypsum windows', 'window lights', 'evening village', 'last light', 'twilight town', 'lit windows', 'skyline at dusk'],
    zh: ['黄昏', '日落小镇', '塔楼', '窗户灯光', '傍晚村庄', '暮色', '石膏窗饰'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  // Six towers of five storeys fill 6 by 6.5 units; the widest town, nine towers of seven storeys, 9 by 9.1.
  extent: 3.8,
  extentMax: 6.4,
  params: {
    windows: { default: 6, min: 3, max: 9, about: 'How many tower houses stand side by side, each with a window in every storey. Rounded to a whole number.' },
    storeys: { default: 5, min: 2, max: 7, about: 'How many storeys the tallest tower may have; the towers in a town are of different heights. Rounded to a whole number.' },
    windowSize: { default: 1, min: 0.6, max: 1.25, about: 'Size of each arched window and its trim, as a share of the usual size.' },
    trim: { default: 1, min: 0.5, max: 2, about: 'Thickness of the white gypsum trim round each window: 0.5 a fine line, 2 a broad band.' },
    dusk: { default: 1, min: 0.2, max: 1.5, about: 'How strongly the walls glow with the dusk, brown and warm: 0.2 a faint tint, 1.5 solid walls in the evening colour.' },
    shade: { default: 0.4, min: 0.2, max: 0.5, about: 'When in each dusk the shadows start to climb, as a share of the period: 0.2 early, so the windows go dark soon, 0.5 late, so they burn longer.' },
    brightness: { default: 1, min: 0.3, max: 1.5, about: 'How bright the lit panes burn: 0.3 a pale amber, 1.5 hot at the centre with a stronger glow.' },
    motes: { default: 8, min: 0, max: 24, about: 'Specks of dust turning gold in the last light, drifting over the town; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'A cold blue evening: silver trim and pale panes on blue walls, with a late hush of dust.',
      colors: ['#9fb4ff', '#243060', '#6f8be0', '#f1f5ff'], params: { shade: 0.3, brightness: 0.8, dusk: 1.2 },
    },
    village: {
      about: 'A small hill village: a few low houses with broad, bright trim and a warm glow.',
      params: { windows: 4, storeys: 3, trim: 1.7, windowSize: 1.2, brightness: 1.3 },
    },
    festival: {
      about: 'A wide, tall town on a festival night, every window ablaze under drifting gold dust.',
      colors: ['#ffb43a', '#8a2d1a', '#ff6a3d', '#fff2c8'], params: { windows: 9, storeys: 7, motes: 24, shade: 0.5, brightness: 1.4 },
    },
    hush: {
      about: 'A quiet, quick dusk: thin trim, no dust, and shadows that climb early.',
      speed: 1.3, params: { trim: 0.6, shade: 0.2, dusk: 0.5 }, parts: { motes: { off: true } },
    },
    termiteMounds: {
      about: 'A sunset over tall, windowless earthen spires: warm terracotta walls under a glowing orange sky, with no trim or panes and dust in the last light.',
      colors: ['#ffd58a', '#a85a2a', '#dc9450', '#fff0cf'],
      stretch: [1.05, 1.25],
      params: { windows: 6, storeys: 5, dusk: 1.5, shade: 0.45, motes: 12 },
      parts: { trim: { off: true }, panes: { off: true } },
    },
  },
  source: 'yemeni/gypsum-trim-dusk',
  build(fx) {
    const cols = Math.round(fx.p.windows);
    const rows = Math.round(fx.p.storeys);
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const halfW = (cols * CELL_W) / 2;
    const halfH = ((rows + 0.5) * CELL_H) / 2;
    // Flat styles end by shrinking; soft ones by fading.
    const leave = flat ? { size: keys([0, 1], [0.6, 1], [1, 0]) } : { alpha: fall(0) };
    const base = { cols, rows, wsize: fx.p.windowSize, trim: fx.p.trim, dusk: fx.p.dusk, shade: fx.p.shade, hot: fx.p.brightness };

    // The glow of the sky behind the roofs, soft themes only: it comes up with the light and goes with the shadows.
    if (soft) {
      fx.shape(glow, {
        name: 'sky', pos: [0, 0.25 * halfH], size: [halfW * 1.1, halfH * 0.95], color: 'accent', color2: 'gold', glow: 1,
        alpha: keys([0, 0], [0.15, 0.3], [fx.p.shade + 0.15, 0.3], [0.95, 0], [1, 0]), p: { power: 1.4 }, close: leave,
      });
    }
    fx.shape(gypsumTown, {
      name: 'walls', size: [halfW, halfH], color: 'secondary', color2: 'accent', glow: 0.3, p: { ...base, mode: 0 }, close: leave,
    });
    fx.shape(gypsumTown, {
      name: 'trim', size: [halfW, halfH], color: 'core', color2: 'accent', glow: 0.6, p: { ...base, mode: 1 }, close: leave,
    });
    fx.shape(gypsumTown, {
      name: 'panes', size: [halfW, halfH], color: 'gold', color2: 'core', glow: Math.min(1, 0.55 * fx.p.brightness), p: { ...base, mode: 2 }, close: leave,
    });

    // Dust turning gold where the last light reaches it. A stream repeats every longest life, so 2 s divides the period.
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * n, life: [1.4, 2],
      from: { shape: 'box', w: 1.5 * halfW, h: 1.3 * halfH }, speed: [0.05, 0.25], drag: 0.5, size: pix ? [0.04, 0.06] : [0.04, 0.075],
      sizeOver: pix ? fall(0.4) : keys([0, 0.4], [0.3, 1], [1, 0.3]), alphaOver: pix ? undefined : fade(0.3, 0.4), color: ['core', 'gold', 'accent'], glow: 0.8,
      wobble: { amp: 0.08, freq: 0.7 }, close: { size: keys([0, 1], [0.3, 0]) },
    });

    fx.light({
      name: 'light', pos: [0, 0], color: 'gold', radius: 1.6 * halfW + 1, intensity: keys([0, 0], [0.2, 0.7], [fx.p.shade + 0.1, 0.7], [0.9, 0], [1, 0]),
    });
    fx.sound('sparkle', { volume: 0.2, at: 0.3 });
  },
});
