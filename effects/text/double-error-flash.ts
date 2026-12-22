import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'size' | 'interval' | 'hold' | 'punch' | 'stripes' | 'stroke' | 'span';

function warning(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { size, interval, hold, punch, stripes, stroke, span } = fx.p;
    const text = fx.label || 'ERROR';
    // Reserve extra space for wide scripts and fit a long message between the rails.
    let units = 0;
    for (const c of text) units += c.charCodeAt(0) > 255 ? 1.1 : /[MW@]/.test(c) ? 1 : 0.79;
    const h = size * Math.sqrt(fx.intensity);
    const cap = h * Math.min(1.52, 6.1 / Math.max(1, units));
    const half = Math.max(1.05 * h, units * cap * 0.324);
    const flat = fx.look.solid > 0;
    const count = Math.round(stripes);
    const slant = (fx.rand.next() < 0.5 ? -1 : 1) * (0.18 + fx.rand.next() * 0.18);
    const kick = 0.8 + fx.rand.next() * 0.4;
    const mark = fx.recoloured('stripes') ? 'secondary' : 'bad';
    const line = fx.recoloured('underline') ? 'accent' : 'bad';
    const bar = fx.recoloured('cap') ? 'accent' : 'bad';
    const face = fx.recoloured('message') ? 'primary' : 'bad';

    for (let beat = 0; beat < (calm ? 1 : 2); beat++) {
      const at = beat * interval;
      const dur = calm ? interval + hold * 1.25 : hold * (beat ? 1.25 : 1);
      const open = keys([0, calm ? 0.9 : 0.68], [0.13, 1], [0.72, 1], [1, 0]);
      const pop = keys([0, 0.78], [0.13, 1 + punch * kick], [0.4, 1], [0.74, 1], [1, 0]);
      const body = (u: number) => calm ? open(u) : pop(u);
      const opacity = keys([0, 0.4], [0.1, 1], [0.71, 1], [1, 0]);
      const retract = (u: number) => calm ? 0 : (1 - ease.outCubic(Math.min(1, u * 2.6))) * punch;

      for (const side of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const offset = (i + 0.5) * stroke * 1.55;
          const length = 0.86 - i * 0.1;
          fx.ribbon({
            name: 'stripes', at, dur, segments: 2, taper: () => 1,
            color: mark, glow: 0,
            path: (s, u) => [
              side * (half * Math.min(1, open(u) * 1.5) + h * (0.29 + offset + 1.9 * retract(u))) + (s - 0.5) * h * slant * open(u),
              (s * 2 - 1) * length * h * open(u),
            ],
            width: u => h * stroke * open(u),
          });
        }
        // Split rails bracket the label without hiding the scene behind it.
        fx.ribbon({
          name: 'cap', at, dur, segments: 4, taper: () => 1,
          color: bar, glow: 0,
          path: (s, u) => [
            side * (h * 0.12 + (half * span * 0.73 - h * 0.12) * s * open(u)),
            h * (0.81 + retract(u)),
          ],
          width: u => h * stroke * open(u),
        });
        fx.ribbon({
          name: 'underline', at: at + 0.024, dur: dur - 0.024, segments: 4, taper: () => 1,
          color: line, glow: 0,
          path: (s, u) => [
            side * (h * 0.1 + (half * span - h * 0.1) * (1 - s) * open(u)),
            -h * (0.81 + retract(u)),
          ],
          width: u => h * stroke * 1.22 * open(u),
        });
      }
      fx.text({
        name: 'message', text, at, dur, color: face,
        size: u => cap * body(u), alpha: flat ? 1 : opacity,
      });
    }
    fx.sound('pop', { pitch: 0.86, volume: 0.52 });
    fx.sound('pop', { at: interval, pitch: 0.62, volume: 0.58 });
  };
}

export default defineEffect({
  id: 'text.double-error-flash',
  title: 'Double red error text flash',
  category: 'text',
  use: 'Flash ERROR twice above a rejected action or invalid field, or pass text to show a custom warning.',
  find: {
    en: ['double red error text flash', 'error message blinks twice', 'invalid input', 'access denied', 'red warning label', 'action rejected'],
    zh: ['红色错误文字闪两次', '错误提示双闪', '输入无效', '拒绝访问', '操作失败'],
  },
  events: ['ui.error'],
  timing: 'once', duration: 0.96, extent: 3.25, extentMax: 5.1,
  kind: 'glyph', objects: [], needs: ['text'],
  params: {
    size: { default: 1, min: 0.65, max: 1.3, about: 'Height of the label and its warning marks in units.' },
    interval: { default: 0.42, min: 0.36, max: 0.52, about: 'Seconds from the first flash to the second.' },
    hold: { default: 0.26, min: 0.19, max: 0.3, about: 'Seconds for the first pulse; the second holds a quarter longer.' },
    punch: { default: 0.12, min: 0.03, max: 0.22, about: 'Extra letter size and outward kick of the stripes at each attack.' },
    stripes: { default: 3, min: 1, max: 4, about: 'Number of slanted warning marks on each side, rounded.' },
    stroke: { default: 0.19, min: 0.12, max: 0.22, about: 'Weight of the warning stripes and rails relative to the text.' },
    span: { default: 0.95, min: 0.5, max: 1.24, about: 'Width of the split underline relative to the word.' },
  },
  variants: {
    compact: { about: 'A short, heavy double blink for a crowded form field.', params: { size: 0.9, stripes: 2, stroke: 0.18, hold: 0.24, span: 0.72, interval: 0.36 }, speed: 1.05 },
    caution: { about: 'Amber caution stripes hold longer for a warning that needs attention.', colors: ['#ffae21', '#e97515', '#ffdf72'], params: { stripes: 4, stroke: 0.16, interval: 0.51, hold: 0.3 } },
    amberCount: { about: 'A bold amber double flash brackets a short error count with two slanted marks a side.', colors: ['#ffbf00', '#ff7a00', '#ffe680'], params: { size: 1.22, stripes: 2, stroke: 0.21, interval: 0.38, hold: 0.24, span: 0.92, punch: 0.17 } },
    lockout: { about: 'A bold, widely spaced double strike for a locked control.', params: { size: 1.2, punch: 0.21, stroke: 0.18, stripes: 2, interval: 0.49 }, parts: { underline: { off: true } } },
  },
  build: warning(false),
  reduced: warning(true),
});
