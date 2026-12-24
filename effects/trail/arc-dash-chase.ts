import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function chase(fx: Builder, calm: boolean) {
  const { span, rise, count, width, length, pace, offset } = fx.p as Record<'span' | 'rise' | 'count' | 'width' | 'length' | 'pace' | 'offset', number>;
  const weight = width * Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const step = 1.2 / n;
  const duration = 0.94;
  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  const envelope = (u: number) => clamp(u * 8) * clamp((1 - u) * 6);

  // Use the normal of the ellipse so the smaller streaks follow the bend at a constant distance,
  // while the crown bows forward in depth so the arch reads as a 3D trajectory from oblique views.
  const point = (t: number, shift: number, zShift = 0): [number, number, number] => {
    const tt = clamp(t);
    const a = (tt - 0.5) * 2.56;
    const x = Math.sin(a), y = Math.cos(a);
    const r = span / 1.916, h = rise / 0.713;
    const d = shift / Math.hypot(h * x, r * y);
    const bow = rise * 0.65 * Math.sin(Math.PI * tt);
    return [r * x + d * h * x, h * (y - 0.6435) + d * r * y, bow + zShift];
  };
  const travel = (u: number) => u + (pace - 1) * u * (1 - u);
  const front = (u: number) => 2.2 * travel(u);
  fx.ribbon({
    name: 'track', dur: duration, path: s => point(s, 0),
    head: calm ? 1 : u => clamp(front(u) * 1.35), tail: calm ? 0 : u => clamp(front(u) - 1.16),
    width: u => weight * 0.29 * envelope(u), taper: s => Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'primary', 'secondary'], glow: 0.3,
  });

  for (let i = 0; i < n; i++) {
    const lead = i === 0;
    const size = lead ? 1.2 : (i % 3 === 1 ? 0.72 : 1) * fx.rand.range(0.91, 1.06);
    const reach = step * length * size;
    // Group short and long strokes in threes so a stepped frame never just trades one for its neighbour.
    const lag = (i + (i % 3 === 1 ? 0.18 : 0) + (lead ? 0 : fx.rand.range(-0.035, 0.035))) * step;
    const tip = (u: number) => calm ? (n - i - 0.22) / n + 0.025 * (u - 0.5) : front(u) - lag;
    const band = (from: number, to: number, shift: number, zShift = 0) => (s: number, u: number) => {
      const end = tip(u);
      const a = clamp(end - reach * from), b = clamp(end - reach * to);
      return point(a + (b - a) * s, shift, zShift);
    };
    const power = (u: number, delay = 0) => {
      const t = tip(u) - delay * reach;
      return envelope(u) * size * clamp(t / reach) * clamp((1 + reach - t) / reach);
    };
    fx.ribbon({
      name: 'dashes', dur: duration, segments: 10, path: band(1, 0, 0),
      width: u => weight * power(u), taper: s => 0.37 + 0.63 * Math.min(1, s * 2) + 0.24 * Math.max(0, 1 - Math.abs(s - 0.76) * 5),
      color: ['secondary', 'primary', 'primary'], glow: 0.65,
    });
    fx.ribbon({
      name: 'tips', dur: duration, segments: 10, path: band(0.71, 0, 0, width * 0.25),
      width: u => weight * 0.53 * power(u), taper: s => 0.28 + 0.72 * s,
      color: ['accent', 'core', 'core'], glow: 1,
    });
    fx.ribbon({
      name: 'echoes', dur: duration, segments: 10, path: band(1.26, 0.38, offset, -offset * 1.6),
      width: u => weight * 0.48 * power(u, 0.32), taper: s => 0.35 + 0.65 * Math.sin(s * 2.7),
      color: ['secondary', 'accent', 'accent'], glow: 0.8,
    });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'trail.arc-dash-chase',
  title: 'Racing arc dashes',
  category: 'trail',
  use: 'Place the centre of the arch over a jump or a curved attack to send a train of bright dashes from left to right.',
  find: {
    en: ['bright dashes racing along arc', 'chasing lights on a curve', 'dashed jump trajectory', 'broken crescent streaks'],
    zh: ['沿弧线疾驰的亮光短线', '弧形追逐光带', '虚线跳跃轨迹'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 1,
  extent: 2.65,
  extentMax: 3.65,
  kind: 'trail',
  objects: [],
  params: {
    span: { default: 4.6, min: 3.2, max: 6.3, about: 'Distance between the two ends of the arc.' },
    rise: { default: 1.65, min: 0.7, max: 2.7, about: 'Height of the crown above the ends.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of dashes in the passing train.' },
    width: { default: 0.23, min: 0.15, max: 0.31, about: 'Thickness of each bright dash.' },
    length: { default: 0.59, min: 0.36, max: 0.73, about: 'Fraction of each interval filled by light.' },
    pace: { default: 1.26, min: 0.5, max: 1.6, about: 'Entry speed relative to the average, trading a fast start for a slower finish.' },
    offset: { default: 0.2, min: 0.12, max: 0.35, about: 'Distance from the track to the outer echoes.' },
  },
  variants: {
    skip: { about: 'Short jade flashes skim a shallow arc for a quick sidestep.', colors: ['#16bb79', '#15528b', '#71e835'], speed: 1.3, params: { rise: 0.92, count: 9, length: 0.51, width: 0.28, offset: 0.26 } },
    vault: { about: 'Broad gold bars climb a high arch to mark a powerful leap.', colors: ['#ffaf24', '#d45020', '#fff584'], params: { rise: 2.55, count: 4, width: 0.27, length: 0.69, offset: 0.31 } },
    countdown: { about: 'A slow violet sequence gathers speed without a connecting line for a timed cue.', colors: ['#a785ff', '#6327c9', '#ff93ed'], speed: 0.7, params: { pace: 0.5, span: 3.5, count: 6 }, parts: { track: { off: true } } },
    jumpCharge: {
      about: 'A blue arch fills with bright cyan pulses as a jump charges, then clears at takeoff.',
      colors: ['#24dafa', '#3761ef', '#98fff2'], speed: 0.6, glow: 1.3,
      params: { pace: 0.5, span: 3.8, rise: 2.1, count: 7, length: 0.69, width: 0.31 },
      parts: { track: { size: 2.8 }, tips: { size: 1.1 }, dashes: { off: true }, echoes: { off: true } },
    },
    goldScurry: {
      about: 'A small, fast golden streak glows along a shallow arc for a quick scurrying dash.',
      colors: ['#ffd700', '#a85e00', '#fff4b0'], speed: 1.5, scale: 0.95, glow: 2.2, intensity: 1.15,
      params: { rise: 0.78, span: 3.9, count: 9, width: 0.28, length: 0.62, pace: 1.4, offset: 0.16 },
    },
  },
  build(fx) { chase(fx, false); },
  reduced(fx) { chase(fx, true); },
});
