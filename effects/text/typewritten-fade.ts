import { defineEffect, ease, keys } from '../../core/index.ts';
import { fanfold, typeSlugs } from '../../shapes/typewritten-fade.ts';

type Controls = 'radius' | 'height' | 'holes' | 'fold' | 'pitch' | 'weight' | 'hold' | 'stagger';

export default defineEffect({
  id: 'text.typewritten-fade',
  title: 'Typewritten letters fading on paper',
  category: 'text',
  use: 'Centre on a clue as the typewriter ink bleaches out of a confidential note and leaves blank paper.',
  find: {
    en: ['typewritten letters fading on paper', 'vanishing typewriter ink', 'typed message fading letter by letter', 'disappearing secret document'],
    zh: ['纸上的打字机字迹逐渐褪色', '打字机墨迹消失', '逐字淡去的密信', '纸上文字渐隐'],
  },
  events: ['checkpoint'], kind: 'glyph', objects: ['paper', 'margins'], needs: ['text'],
  timing: 'once', duration: 2.8, extent: 2.55, extentMax: 3.15,
  params: {
    radius: { default: 2.24, min: 1.55, max: 2.84, about: 'Half span of the stationery frame in units.' },
    height: { default: 0.68, min: 0.52, max: 0.86, about: 'Half height of the page relative to the frame.' },
    holes: { default: 8, min: 5, max: 12, about: 'Number of feed holes in each margin.' },
    fold: { default: 0.24, min: 0.12, max: 0.35, about: 'Length of the turned corner along the top edge.' },
    pitch: { default: 0.215, min: 0.163, max: 0.241, about: 'Carriage advance per letter relative to the page radius.' },
    weight: { default: 0.14, min: 0.10, max: 0.185, about: 'Weight of each ink strike relative to the type height.' },
    hold: { default: 0.25, min: 0.14, max: 0.41, about: 'Fraction of the play to hold the print before it fades.' },
    stagger: { default: 0.46, min: 0, max: 0.74, about: 'Share of the fade spent moving across the row, 0 for simultaneous fading.' },
  },
  variants: {
    carbonCopy: {
      about: 'A broad blue carbon copy loses its heavy, widely spaced print in one wash.',
      colors: { primary: '#6ba5cf', secondary: '#203668', core: '#deedf1', accent: '#3d5baf' },
      params: { radius: 2.66, pitch: 0.24, weight: 0.178, height: 0.56, stagger: 0 },
    },
    archive: {
      about: 'A tall sepia file with worn fine print fades slowly from left to right.',
      colors: { primary: '#daae6a', secondary: '#543526', core: '#fff0ca', accent: '#bf583c' },
      params: { height: 0.85, pitch: 0.182, holes: 11, weight: 0.112, hold: 0.36, stagger: 0.67 }, speed: 0.8,
    },
    dispatch: {
      about: 'A small dispatch with a deep dog-ear erases in quick succession.',
      params: { radius: 1.64, height: 0.54, holes: 5, fold: 0.33, stagger: 0.73, hold: 0.15 }, speed: 1.35,
    },
  },
  build(fx) {
    const { radius, height, holes, fold, pitch, weight, hold, stagger } = fx.p as Record<Controls, number>;
    const r = radius * Math.pow(fx.intensity, 0.22);
    const rot = fx.rand.range(-0.095, -0.026);
    const seed = fx.rand.range(1, 42);
    const flat = fx.look.solid > 0;
    const page = keys([0, 0], [0.082, 1], [0.78, 1], [0.95, 0]);
    const size = (u: number) => r * ease.smooth(page(u));
    const sheet = { size, rot, glow: 0 };
    const paper = { height, holes: Math.round(holes), fold, seed };
    fx.shape(fanfold, { ...sheet, name: 'paper', color: 'primary', color2: 'core', color3: 'secondary', p: paper });
    fx.shape(fanfold, { ...sheet, name: 'margins', color: 'accent', color2: 'secondary', color3: 'core', p: { ...paper, trim: 1 } });

    const fade = keys([hold, 0], [0.735, 1]);
    const headerFade = keys([hold * 0.83, 0], [0.60, 1]);
    const tone = fx.recoloured('letters', true) ? 1 : 0.27;
    const cap = Math.min(pitch * 0.77, height * 0.253);
    fx.shape(typeSlugs, { ...sheet, name: 'heading', color: 'accent', color2: 'secondary',
      p: { heading: 1, baseline: 0.46 * height, pitch: 0.625 * pitch, cap: cap * 0.56,
        weight, seed, lag: stagger, fade: headerFade, tone } });

    fx.shape(typeSlugs, { ...sheet, name: 'letters', color: 'secondary', color2: 'primary',
      p: { baseline: -0.09 * height, pitch, cap, weight, seed, lag: stagger, fade, tone } });

    const letters = Array.from(fx.label.trim() || '017');
    // Leave room for a full-width script below the message without crowding the rules.
    const wide = letters.some(c => c.charCodeAt(0) > 255);
    const step = Math.min(pitch * (wide ? 1.13 : 0.77), 0.88 / letters.length);
    for (const [i, text] of letters.entries()) {
      const x = (i + 0.5 - letters.length / 2) * step;
      const y = -0.575 * height + fx.rand.range(-0.005, 0.005);
      const lag = stagger * (i + 0.5) / letters.length;
      const ink = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (fade(u) - lag) / (1 - stagger))));
      const scale = Math.min(0.30 * height, step * (wide ? 0.91 : 1.14));
      fx.text({ name: 'reference', text, color: 'secondary', rot,
        pos: u => [size(u) * (x * Math.cos(rot) - y * Math.sin(rot)), size(u) * (x * Math.sin(rot) + y * Math.cos(rot))],
        size: u => size(u) * scale * (flat ? ink(u) : 1), alpha: flat ? 1 : ink });
    }
    fx.sound('hit', { at: 0.15, volume: 0.11, pitch: 1.8 });
    fx.sound('sweep', { at: 2.8 * hold, volume: 0.14, pitch: 1.32 });
  },
});
