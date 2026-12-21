import { clamp01, defineEffect, ease } from '../../core/index.ts';

const duration = 1.6;

export default defineEffect({
  id: 'ui.measurement-snap',
  title: 'Measurement snap',
  category: 'ui',
  use: 'Center on a measured span to show a numbered scale clicking into place as a player sets a distance.',
  find: {
    en: ['snapping measurement ticks numbers', 'numbered ruler', 'snap to scale', 'distance readout', 'graduated measurement ticks'],
    zh: ['测量刻度吸附', '数字标尺', '距离读数', '刻度对齐'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once', duration, extent: 2.7, extentMax: 3.4,
  kind: 'hud', objects: [], needs: ['text'],
  params: {
    span: { default: 4.2, min: 3.5, max: 5.4, about: 'Distance between the first and last graduation.' },
    divisions: { default: 5, min: 2, max: 6, about: 'Equal subdivisions between numbered marks.' },
    height: { default: 0.56, min: 0.36, max: 0.82, about: 'Height of the numbered ticks above the rail.' },
    weight: { default: 0.074, min: 0.05, max: 0.1, about: 'Stroke width of the main ticks and track.' },
    digits: { default: 0.47, min: 0.36, max: 0.55, about: 'Cap height of the printed scale numbers.' },
    pointer: { default: 0.29, min: 0.18, max: 0.4, about: 'Half width of the triangular index below the track.' },
    travel: { default: 0.84, min: 0.58, max: 1.02, about: 'Seconds for the index to reach its final notch.' },
    stop: { default: 3, min: 1, max: 4, about: 'Numbered interval where the pointer locks, counting from zero.' },
    step: { default: 10, min: 1, max: 20, about: 'Whole units added at each numbered graduation.' },
  },
  variants: {
    pocket: { about: 'A short, bold four-unit scale for quick placement.', params: { span: 3.5, step: 1, divisions: 2, weight: 0.1, stop: 4, travel: 0.62 }, colors: ['#ff9c35', '#e54736', '#ffec7c'] },
    precision: { about: 'A long, finely divided measuring gauge for deliberate adjustments.', params: { span: 5.4, divisions: 6, height: 0.76, weight: 0.055, step: 12, travel: 1 }, colors: ['#4bdbff', '#5476fa', '#77ffbf'] },
    midpoint: { about: 'A large index snaps to the center of a low, violet scale.', params: { stop: 2, height: 0.38, digits: 0.4, pointer: 0.4, divisions: 4, step: 5 }, colors: ['#e186ff', '#8653f7', '#ffaecc'] },
  },
  build(fx) {
    const { span, divisions, height, weight, digits, pointer, travel, stop, step } = fx.p as
      Record<'span' | 'divisions' | 'height' | 'weight' | 'digits' | 'pointer' | 'travel' | 'stop' | 'step', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const pitch = span * k / 4;
    const count = Math.round(divisions);
    const target = Math.round(stop);
    const unit = Math.round(step);
    const w = weight * k;
    const y = -0.17 * k;
    const h = height * k;
    const tip = pointer * k;
    const start = 0.17;
    const beat = travel / target;
    // The spring first crosses the mark before it settles. Cue the contact, not the end of the rebound.
    const contact = (i: number) => start + (i === 0 ? 0 : i - 0.24) * beat;
    const lock = contact(target);
    const notch = (i: number) => pitch * (i - 2);
    const exit = (u: number) => ease.inOut(clamp01((0.97 - u) / 0.16));
    const appear = (u: number) => ease.outCubic(clamp01(u / 0.12)) * exit(u);
    const spread = (u: number) => calm ? 1 : appear(u);
    const progress = (u: number) => {
      if (calm) return target;
      const t = clamp01((u * duration - start) / travel) * target;
      const i = Math.floor(t);
      const f = clamp01((t - i - 0.36) / 0.64);
      return i + ease.outBack(f * f);
    };
    const active = (i: number, u: number) => {
      if (calm || i > target) return 0;
      const t = u * duration - contact(i);
      return Math.max(0, 1 - Math.abs(t) / 0.15);
    };
    const uniform = () => 1;
    const cap = fx.rand.range(1.04, 1.18) * digits * k;
    const fade = (u: number) => clamp01((0.965 - u) / 0.065);
    const tickRatio = fx.rand.range(0.34, 0.46);
    fx.ribbon({ alpha: fade, name: 'rail', color: 'secondary', segments: 2, taper: uniform,
      path: (s, u) => [(s * 2 - 1) * (2 * pitch + cap) * spread(u), y], width: u => w * 1.65 * appear(u) });
    fx.ribbon({ alpha: fade, name: 'measure', color: ['primary', 'accent'], segments: 8, taper: uniform,
      path: (s, u) => [(notch(progress(u) * s) - cap * (1 - s)) * spread(u), y - w * 0.46], width: u => w * 0.74 * appear(u) });

    // Small ticks spring out of the rail first; the numbered teeth kick again at the detents.
    for (let j = 0; j <= 4 * count; j++) {
      const i = j / count;
      const major = j % count === 0;
      const half = j % count === count / 2;
      const x = notch(i);
      const open = (u: number) => {
        if (calm) return appear(u);
        const f = clamp01((u - 0.025 - 0.032 * Math.abs(2 - i)) / 0.115);
        return ease.outBack(f) * exit(u);
      };
      const length = h * (major ? 1 : half ? 0.68 : tickRatio);
      fx.ribbon({ alpha: fade, name: major ? 'ticks' : 'subticks', color: major ? 'primary' : 'secondary', segments: 2, taper: uniform,
        path: (s, u) => [x * spread(u), y + s * length * open(u) * (1 + (major ? 0.23 * active(i, u) : 0))],
        width: u => w * (major ? 1.4 : 0.82) * open(u) });
      if (major) {
        fx.text({ name: 'numbers', text: String(i * unit), color: 'core',
          pos: u => [x * spread(u), y + (h * (1 + 0.23 * active(i, u)) + digits * k * 0.86) * spread(u)],
          size: u => digits * k * open(u) * (1 + 0.2 * active(i, u)) });
      }
    }

    // A tapered vertical stroke makes a solid pointer with its apex on the selected mark.
    const cursor = (u: number) => notch(progress(u)) * spread(u);
    const punch = (u: number) => calm ? 0 : Math.max(0, 1 - Math.abs(u * duration - lock) / 0.17);
    fx.ribbon({ alpha: fade, name: 'index', color: 'accent', segments: 3, taper: s => s,
      path: (s, u) => [cursor(u), y - (0.075 * k + s * tip * (1.25 + punch(u) * 0.3)) * appear(u)],
      width: u => 2 * tip * appear(u) });
    for (let i = 0; i <= target; i++) {
      const selected = (u: number) => Math.round(progress(u)) === i;
      fx.text({ name: 'reading', color: 'accent', text: String(i * unit),
        pos: u => [cursor(u), y - (1.65 * tip + digits * k * 0.98) * spread(u)],
        size: u => selected(u) ? digits * k * 1.38 * appear(u) * (1 + 0.14 * punch(u)) : 0 });
      fx.sound('pop', { at: contact(i), pitch: 1.1 + i * 0.14, volume: i === target ? 0.32 : 0.16 });
    }
    fx.signal('locked', lock);
  },
});
