import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dustOnGlass, reflectedType } from '../../shapes/dust-on-glass.ts';

export default defineEffect({
  id: 'text.screen-dust-glow',
  title: 'Screen dust catching letter glow',
  category: 'text',
  use: 'Centre a title or score on a dusty display and let its light pick out specks on the glass.',
  find: {
    en: ['screen dust catches letter glow', 'dusty monitor text', 'lit lint on glass', 'backlit title', 'glowing letters behind dust'],
    zh: ['屏幕灰尘映出字光', '玻璃上的尘埃', '发光文字', '显示器上的灰尘', '标题扫光'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: 2,
  extent: 3.2,
  extentMax: 3.9,
  kind: 'glow',
  objects: ['letters', 'reflection'],
  needs: ['text'],
  params: {
    height: { default: 1.45, min: 1.05, max: 1.78, about: 'Cap height before fitting the lettering to the glass.' },
    width: { default: 3, min: 2.2, max: 3.6, about: 'Half width of the illuminated area of glass.' },
    cells: { default: 15, min: 9, max: 22, about: 'Grains across half the display, from scattered grit to fine dust.' },
    grain: { default: 1.05, min: 0.7, max: 1.4, about: 'Thickness of individual dust grains and fibres.' },
    sweep: { default: 0.92, min: 0.55, max: 1.24, about: 'Seconds for the light to cross the letters.' },
    beam: { default: 0.49, min: 0.27, max: 0.86, about: 'Width of the bright reflection relative to the glass.' },
    spread: { default: 1.8, min: 1.2, max: 2.4, about: 'Vertical reach of the light on the dust.' },
  },
  variants: {
    phosphor: { about: 'A green terminal readout lights a fine film of dust.', colors: ['#62ff9c', '#158e79', '#bbff77'], params: { cells: 21, beam: 0.32, sweep: 1.15 } },
    sunset: { about: 'A broad amber reflection catches coarse grit on an old sign.', colors: ['#ffb647', '#be4524', '#ffee9c'], params: { cells: 10, grain: 1.34, beam: 0.78, spread: 2.26 } },
    quickScore: { about: 'A compact blue score with a fast glint for brief notifications.', speed: 1.45, scale: 0.8, colors: ['#68dfff', '#4757df', '#eeaaff'], params: { height: 1.08, sweep: 0.57, spread: 1.34 } },
  },
  build(fx) {
    const { height, width, cells, grain, sweep, beam, spread } = fx.p as Record<
      'height' | 'width' | 'cells' | 'grain' | 'sweep' | 'beam' | 'spread', number>;
    const flat = fx.look.solid > 0;
    const glyphs = Array.from(fx.label.trim() || 'GLOW');
    const advances = glyphs.map(c => /[ !ilI.]/.test(c) ? 0.46 : /[MW@]|[^ -~]/.test(c) ? 1.12 : 0.78);
    const units = advances.reduce((a, b) => a + b, 0);
    const cap = Math.min(height, 1.53 * width / units);
    const front = (seconds: number) => 2.4 * (seconds - 0.12) / sweep - 1.2;
    const power = keys([0, 0], [0.14, 1], [0.62, 0.95], [0.79, 0.68], [0.97, 0]);
    const phase = fx.rand.range(1, 59);
    const poolWidth = Math.min(width, units * cap * 0.57 + 0.64);
    const poolLight = keys([0, 0], [0.16, 1], [0.74, 1], [0.98, 0]);
    fx.shape(reflectedType, {
      name: 'backlight', dur: 1.87, pos: [0, 0, -0.45], facing: 'upright', color: 'secondary', color2: 'accent', color3: 'primary',
      size: [poolWidth, u => cap * 0.92 * poolLight(u)], glow: flat ? 0 : 0.62,
      p: { front: u => front(1.87 * u) * width / poolWidth, beam },
    });
    let x = -units * cap / 2;
    glyphs.forEach((text, i) => {
      const step = advances[i]! * cap;
      const centre = x + step / 2;
      x += step;
      if (text === ' ') return;
      const hit = 0.12 + (0.5 + centre / (2.4 * width)) * sweep;
      const shine = (u: number) => Math.exp(-(((u * 2 - hit) / (beam * sweep * 0.46)) ** 2));
      const size = (u: number) => cap * ease.outCubic(clamp01((u * 2 - hit * 0.18) / 0.25))
        * ease.outCubic(clamp01((1.85 - 2 * u) / 0.46));
      if (!flat) fx.shape(glow, {
        name: 'reflection', pos: [centre, 0, -0.22], facing: 'upright', size: u => size(u) * (1.05 + 0.26 * shine(u)),
        color: 'secondary', color2: 'primary', alpha: u => 0.52 + 0.43 * shine(u), glow: 0.9,
      });
      fx.text({ name: 'reflection', text, pos: u => [centre, -0.087 * size(u)],
        size: u => size(u) * 1.06, color: 'secondary' });
      fx.text({ name: 'letters', text, pos: [centre, 0], size, color: 'primary' });
      fx.text({ name: 'letters', text, pos: [centre, 0], size, color: 'core',
        alpha: u => flat ? (shine(u) > 0.52 ? 1 : 0) : 0.87 * shine(u) });
    });

    fx.shape(dustOnGlass, {
      name: 'dust', dur: 1.91, pos: [0, 0, 0.45], facing: 'upright', size: [width, spread], color: 'secondary', color2: 'accent', color3: 'core', glow: 0.55,
      p: { cells: cells * (flat ? 0.6 : 0.83) * Math.sqrt(fx.intensity), grain, phase, beam, front: u => front(1.91 * u), power },
    });
    // A few larger chips have two facets. Both brighten together and stay put as the light passes.
    const count = Math.ceil(cells * 0.58 * fx.intensity);
    for (let i = 0; i < count; i++) {
      const px = (1.77 * (i + fx.rand.next()) / count - 0.885) * width;
      const py = (i % 2 ? 1 : -1) * (0.42 * cap + spread * fx.rand.range(0.06, 0.44));
      const at = 0.04 + sweep * (0.5 + px / (2.4 * width));
      const radius = grain * fx.rand.range(0.09, 0.23);
      const flash = keys([0, 0], [0.26, 1], [0.47, 0.65], [1, 0]);
      for (const axis of [0, 1]) {
        fx.ribbon({ name: 'glints', at, dur: 0.24 + 0.38 * beam,
          path: (s, u) => {
            const reach = (2 * s - 1) * flash(u) * radius;
            return [px + (axis ? 0.12 : 1) * reach, py + (axis ? 0.72 : -0.12) * reach, 0.5 + (axis ? 0.06 : -0.04) * reach];
          },
          color: ['accent', 'core', 'accent'], width: u => radius * 0.41 * flash(u),
          taper: s => Math.sin(Math.PI * s) ** 2, glow: 0.95,
        });
      }
    }
    fx.sound('sparkle', { at: 0.12 + 0.32 * sweep, volume: 0.28, pitch: 1.2 });
  },
});
