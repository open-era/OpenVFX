import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rollEdges, rollGrain } from '../../shapes/grain-freeze-roll.ts';

type Controls = 'freezeAt' | 'advance' | 'letterSize' | 'spacing' | 'holes' | 'gauge' | 'grain' | 'grainSize' | 'boil';

function roll(fx: Fx<Controls>): void {
  const { freezeAt, advance, letterSize, spacing, holes, gauge, grain, grainSize, boil } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const salt = fx.rand.next();
  const dur = fx.duration - 0.12;
  const w = 2 * k;
  const h = 1.68 * k;
  const stop = freezeAt / dur;
  const rows = Math.round(advance);
  const lines = (fx.label.trim() || 'PAUSE').split(/\r?\n/).filter(line => line.trim().length > 0);
  const flat = fx.look.solid > 0;
  // Stop the stock mid-stride, not on an ease-out. Only the grain keeps running.
  const feed = (u: number) => (calm ? 0.14 : rows) * spacing * (Math.min(u / stop, 1) - 1);
  const shutter = (u: number) => ease.smooth(clamp01(u / 0.095)) * ease.smooth(clamp01((1 - u) / 0.175));
  const latch = (u: number) => ease.outCubic(clamp01((u - stop) / 0.055));
  const size = [(u: number) => w * shutter(u), (u: number) => h * shutter(u)] as const;
  fx.shape(rollEdges, {
    name: 'film', dur, size, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { travel: u => feed(u) / 1.68, holes: Math.round(holes), gauge, lock: latch },
  });

  // A multiline caption stops on its last line; a single line repeats like a test print.
  for (let i = -1; i <= rows + 1; i++) {
    const text = lines[(lines.length * (rows + 2) - 1 - i) % lines.length]!;
    let units = 0;
    for (const c of text) units += /[^\x00-\x7f]/.test(c) ? 1.05 : /[MW@]/.test(c) ? 0.9 : 0.65;
    const cap = Math.min(letterSize, 2.64 / Math.max(1, units), spacing * 1.07);
    const y = (u: number) => i * spacing + feed(u);
    const mask = (u: number) => ease.smooth(clamp01((1.49 - Math.abs(y(u))) / 0.56));
    const focus = (u: number) => 1 - ease.smooth(clamp01(Math.abs(y(u)) / spacing));
    const height = (u: number) => k * cap * shutter(u) * mask(u) * (0.56 + 0.44 * focus(u));
    fx.text({
      name: i === 0 ? 'caption' : 'echoes', dur, text, color: i === 0 ? 'core' : i % 2 ? 'primary' : 'secondary',
      pos: u => [0, k * y(u) * shutter(u)], size: height,
      alpha: u => height(u) <= 0 ? 0 : flat ? 1 : 0.48 + 0.52 * focus(u),
    });
  }
  fx.shape(rollGrain, {
    name: 'grain', dur, size, color: 'accent', color2: 'secondary',
    p: {
      offset: salt, cells: 1 / grainSize,
      frame: u => calm ? 0 : Math.floor(Math.max(0, u - stop) * dur * boil),
      density: u => grain * (u < stop ? 0.075 : calm ? 0.65 : 1),
    },
  });
  // Keep the pause mark outside the text column even with tightly spaced lines.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'pause', at: freezeAt, dur: dur - freezeAt, color: 'accent',
      path: (s, u) => {
        const t = stop + u * (1 - stop);
        return [(1.31 + side * 0.102) * k * shutter(t), (0.82 + 0.32 * s) * k * shutter(t)];
      },
      width: u => 0.133 * k * latch(stop + u * (1 - stop)) * shutter(stop + u * (1 - stop)),
    });
  }
  fx.signal('freeze', freezeAt);
  fx.sound('sweep', { volume: 0.23, pitch: 0.78 });
  fx.sound('pop', { at: freezeAt, volume: 0.5, pitch: 0.67 });
}

export default defineEffect({
  id: 'text.grain-freeze-roll', title: 'Scrolling text freeze with film grain', category: 'text',
  use: 'Place at the center of a title card to roll captions upward and catch the last line in a grainy freeze frame.',
  find: {
    en: ['scrolling text freezing with grain', 'film credits freeze frame', 'vertical caption roll stops in static', 'paused film title'],
    zh: ['滚动文字颗粒定格', '胶片字幕暂停', '片尾字幕滚动定格', '带噪点的停帧文字'],
  },
  events: ['level.complete', 'ui.ready'], needs: ['text'], timing: 'once', duration: 2.4,
  extent: 2.08, kind: 'glyph', objects: ['film'],
  params: {
    freezeAt: { default: 1.12, min: 0.72, max: 1.52, about: 'Seconds of scrolling before the caption stops.' },
    advance: { default: 3, min: 2, max: 5, about: 'Number of lines to feed through the frame.' },
    letterSize: { default: 0.88, min: 0.54, max: 1.04, about: 'Height of the central caption, fitted to its available space.' },
    spacing: { default: 0.98, min: 0.82, max: 1.19, about: 'Distance from one baseline to the next.' },
    holes: { default: 9, min: 5, max: 15, about: 'Number of perforations down each film edge.' },
    gauge: { default: 0.13, min: 0.085, max: 0.18, about: 'Width of each punched margin relative to the frame half-width.' },
    grain: { default: 0.2, min: 0.075, max: 0.36, about: 'Density of speckles across the frozen print.' },
    grainSize: { default: 0.016, min: 0.009, max: 0.033, about: 'Grain diameter as a fraction of the frame half-width.' },
    boil: { default: 12, min: 4, max: 20, about: 'Distinct grain exposures per second during the hold.' },
  },
  variants: {
    newsreel: { about: 'A coarse monochrome print stops early and crackles slowly.', colors: ['#bed0d7', '#586273', '#f4e8d5'], params: { freezeAt: 0.78, grainSize: 0.03, grain: 0.31, boil: 6, holes: 6 } },
    microfilm: { about: 'A fine amber reader speeds through tightly spaced lines.', colors: ['#ffa531', '#b75928', '#ffec9a'], params: { advance: 5, letterSize: 0.6, spacing: 0.82, holes: 15, gauge: 0.09, grainSize: 0.01 } },
    slowCredits: { about: 'Two wide-spaced credits drift into a clean hold without a pause icon.', speed: 0.79, params: { advance: 2, spacing: 1.18, freezeAt: 1.5, grain: 0.09 }, parts: { pause: { off: true } } },
    holesOnly: { about: 'Just two wide perforated film edges scroll past and freeze, with no caption, grain or pause mark.', speed: 1.15, params: { freezeAt: 1.52, advance: 5, holes: 15, gauge: 0.18, spacing: 1.19 }, parts: { caption: { off: true }, echoes: { off: true }, grain: { off: true }, pause: { off: true } } },
  },
  build: roll, reduced: roll,
});
