import { defineEffect, ease, keys } from '../../core/index.ts';
import { serialCrystal, serialGlass, serialIce } from '../../shapes/frosted-serial-number.ts';

// Clockwise from the top bar, then the crossbar. Keep leading zeroes on the slip.
const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];

export default defineEffect({
  id: 'ice.frosted-serial-number', category: 'ice', title: 'Frosted serial number on glass',
  use: 'Centre on a cold pane to reveal a six-digit clue as ice grows across the glass.',
  find: {
    en: ['frosted serial number on glass', 'icy digits', 'frozen window code', 'frost writing', 'six digit clue'],
    zh: ['玻璃上的霜冻序列号', '冰霜数字', '结霜窗户密码', '六位数线索'],
  },
  events: ['spell.cast'], elemental: true, timing: 'once', duration: 3.2,
  extent: 3.15, extentMax: 3.68, kind: 'glyph', objects: ['glass'],
  params: {
    serial: { default: 482705, min: 0, max: 999999, about: 'Six-digit serial rounded to a whole number and padded with leading zeros.' },
    spacing: { default: 0.74, min: 0.65, max: 0.86, about: 'Distance between neighbouring digit centres.' },
    height: { default: 0.68, min: 0.52, max: 0.81, about: 'Vertical scale of the frozen digits.' },
    weight: { default: 0.105, min: 0.075, max: 0.145, about: 'Thickness of the icy strokes.' },
    freeze: { default: 0.82, min: 0.38, max: 1.3, about: 'Seconds for the cold front to reach the last digit.' },
    flowers: { default: 10, min: 4, max: 18, about: 'Number of ice flowers along the bevel.' },
    spread: { default: 0.33, min: 0.2, max: 0.43, about: 'Reach of the largest crystal branches.' },
    grain: { default: 0.052, min: 0.014, max: 0.12, about: 'Roughness of frost at the stroke edges.' },
  },
  variants: {
    deepFreeze: { about: 'Thick rime and overlapping ice flowers for a deep chill.', params: { flowers: 18, spread: 0.43, weight: 0.14, grain: 0.115, freeze: 1.2 } },
    engraving: { about: 'A thin, tightly spaced stamp on a small piece of glass.', scale: 0.76, params: { spacing: 0.65, height: 0.54, weight: 0.08, flowers: 4, spread: 0.22 } },
    hiddenCode: { about: 'A quick reveal directly on an existing window without a separate pane.', parts: { glass: { off: true } }, params: { freeze: 0.4, height: 0.8, spacing: 0.86 }, speed: 1.25 },
    gaugeFrost: { about: 'Bold gauge numerals frosted straight onto a dial face with no glass slip, the ice creeping across slowly.', scale: 1.1, parts: { glass: { off: true }, crystals: { off: true } }, params: { spacing: 0.66, height: 0.81, weight: 0.145, freeze: 1.25, grain: 0.115 } },
  },
  build(fx) {
    const { serial, spacing, height, weight, freeze, flowers, spread, grain } = fx.p as Record<
      'serial' | 'spacing' | 'height' | 'weight' | 'freeze' | 'flowers' | 'spread' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const w = spacing * 4.15 * k;
    const h = (height + 0.65) * k;
    const pace = fx.reduced ? 0.12 : freeze;
    const tilt = fx.rand.range(0.12, 0.24);
    const open = keys([0, 0], [0.075, 1], [0.891, 1], [1, 0]);
    const span = (u: number) => w * (fx.look.solid > 0 ? Math.sqrt(open(u)) : 1);
    fx.shape(serialGlass, {
      name: 'glass', dur: 3.15, size: [span, h], color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: fx.look.solid > 0 ? 1 : open, glow: 0,
      p: { slope: tilt, open: fx.look.solid > 0 ? open : 1, glint: fx.reduced ? -0.5 : u => -0.77 + 1.65 * ease.smooth(u), depth: 0.31 },
    });
    for (let i = 0; i < 6; i++) {
      const digit = Math.floor(Math.round(serial) / 10 ** (5 - i)) % 10;
      const mask = masks[digit]!;
      const x = (i - 2.5) * spacing * k;
      const at = 0.08 + pace * i / 5;
      const dur = 2.77 - at + i * 0.034;
      const front = keys([0, -0.16], [0.48 / dur, 1.22], [1 - 0.51 / dur, 1.22], [1, -0.16]);
      const shine = (u: number) => fx.reduced ? -1.6 : (u * dur + at - 1.44 - i * 0.115) * 5;
      const size = [spacing * k * 0.875, height * k] as const;
      fx.shape(serialIce, {
        name: 'etching', at, dur, pos: [x, -0.035 * k], size, color: 'secondary', color2: 'primary', color3: 'accent',
        p: { mask, front, shine, weight: weight + 0.035, grain: grain * 1.35, relief: 0.72 }, glow: 0,
      });
      fx.shape(serialIce, {
        name: 'digits', at, dur, pos: [x, 0], size, color: 'primary', color2: 'core', color3: 'accent',
        p: { mask, front, shine, weight, grain }, glow: 0.18,
      });
    }
    // One tiled strip per edge keeps the crystal count independent of the draw budget.
    const count = Math.round(flowers);
    for (const side of [-1, 1]) {
      const n = side > 0 ? Math.ceil(count / 2) : Math.floor(count / 2);
      const run = w * 0.8;
      const pad = 0.53 * k;
      fx.shape(serialCrystal, {
        name: 'crystals', at: 0.07, dur: 2.74, pos: [0, side * h * 0.7], size: [run + pad, pad],
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.16,
        p: { count: n, run: run / pad, radius: spread * k / pad, pace, phase: fx.rand.range(1, 23) },
      });
    }
    fx.sound('whoosh', { at: 0.04, volume: 0.19, pitch: 1.24 });
    fx.sound('chime', { at: pace + 0.43, volume: 0.33, pitch: 1.42 });
  },
});
