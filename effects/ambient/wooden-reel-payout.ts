import { defineEffect, ease, type Fx, type Vec2 } from '../../core/index.ts';
import { laidCoils, timberCheek } from '../../shapes/wooden-reel-payout.ts';

type Param = 'radius' | 'turns' | 'bore' | 'reach' | 'gauge' | 'slack' | 'pull';
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

function payout(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, turns, bore, reach, gauge, slack, pull } = fx.p as Record<Param, number>;
    const angle = fx.rand.angle();
    const phase = fx.rand.range(-0.5, 0.5);
    const tilt = fx.rand.range(-0.16, 0.12);
    const start = 0.075;
    const show = (u: number) => smooth(u / 0.085) * smooth((0.97 - u) / 0.17);
    const size = (u: number) => radius * show(u);
    const progress = (u: number) => smooth((u - start) / pull);
    const paid = (u: number) => calm ? 0.54 + 0.34 * progress(u) : progress(u);
    const roll = (u: number) => 0.755 - 0.29 * paid(u);
    // A thinner roll turns faster for the same distance pulled.
    const spin = (u: number) => angle + reach / (radius * 0.29) * Math.log(0.755 / roll(u));
    const cheek = (x: number) => ({
      name: 'reel', size, glow: 0, pos: (u: number): Vec2 => [x * 1.18 * size(u), 0],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { angle: spin, bore },
    } as const);
    fx.shape(timberCheek, cheek(0.51));
    fx.shape(laidCoils, { name: 'coils', size, glow: 0, color: 'accent', color2: 'secondary', color3: 'core',
      p: { turns: Math.round(turns), radius: roll, spin } });
    fx.shape(timberCheek, cheek(-0.51));

    const length = (u: number) => 1.04 * radius + reach * paid(u);
    const width = (u: number) => gauge * show(u) * Math.min(1.35, Math.sqrt(fx.intensity));
    const exit = (u: number) => 0.06 + 0.16 * paid(u);
    const wrap = (s: number, u: number): Vec2 => {
      const r = roll(u);
      return [size(u) * (exit(u) - (1 - s) * (0.09 + 0.36 * r * (1 + Math.cos(3.3 * s)))),
        size(u) * r * (1.33 * (1 - smooth(s)) - 0.46)];
    };
    // A loose bight travels out to the cut end and straightens under tension.
    const line = (s: number, u: number): Vec2 => {
      const t = paid(u), sweep = 4 * t * (1 - t);
      const wave = Math.sin(6.28 * (s - 0.76 * t) + phase) * (calm ? 0 : sweep);
      const curve = Math.sin(Math.PI * s) * (0.48 + 0.54 * sweep + 0.48 * wave);
      return [show(u) * (exit(u) * radius + s * length(u)),
        show(u) * (-roll(u) * radius * 0.46 - (0.43 + tilt) * smooth(s) - slack * curve)];
    };
    const band = { glow: 0, head: 1, tail: 0, taper: () => 1, segments: 48,
      alpha: (u: number) => smooth((0.97 - u) / 0.075) };
    const join = { ...band, name: 'rope', segments: 16, path: wrap, taper: (s: number) => smooth(s * 3) };
    fx.ribbon({ ...join, width: u => width(u) * 1.17, color: 'secondary' });
    fx.ribbon({ ...join, width, color: ['secondary', 'accent', 'accent'] });
    fx.ribbon({ ...band, name: 'rope', path: line, width: u => width(u) * 1.2, color: 'secondary' });
    fx.ribbon({ ...band, name: 'rope', path: line, width, color: 'accent' });
    fx.ribbon({ ...band, name: 'rope', width: u => width(u) * 0.28, color: 'core', path: (s, u) => {
      const [x, y] = line(s, u);
      return [x, y + width(u) * 0.24];
    } });
    // Measure each diagonal back from the tip, so it emerges from the drum
    // instead of scaling apart as the free length grows.
    for (let i = 1; i < (1.04 * radius + reach) / (gauge * 1.22); i++) {
      const dist = i * gauge * 1.22;
      fx.ribbon({ ...band, name: 'lay', segments: 3, color: 'primary',
        width: u => width(u) * 0.31 * smooth((length(u) - dist) / gauge),
        path: (s, u) => {
          const [x, y] = line(Math.max(0, 1 - dist / length(u)), u);
          return [x + (s - 0.5) * width(u) * 0.54, y + (s - 0.5) * width(u) * 0.85];
        } });
    }
    for (let i = -1; i <= 1; i++) {
      const strand = fx.rand.range(1.1, 1.85);
      fx.ribbon({ ...band, name: 'fray', segments: 7, color: i === 0 ? 'core' : 'accent',
        width: u => width(u) * 0.37, taper: s => 1 - s * s,
        path: (s, u) => {
          const [x, y] = line(1, u);
          return [x + width(u) * (s * strand - 0.13), y + width(u) * (i * (0.23 + 0.68 * s) + 0.24 * s * s)];
        } });
    }
    fx.sound('hit', { at: fx.duration * start, pitch: 0.82, volume: 0.22 });
    fx.sound('hit', { at: fx.duration * (start + pull), pitch: 0.66, volume: 0.3 });
    fx.signal('taut', fx.duration * (start + pull));
  };
}

export default defineEffect({
  id: 'ambient.wooden-reel-payout', title: 'Rope uncoiling from a wooden reel', category: 'ambient',
  use: 'Place at the axle when a dropped weight pulls braided rope off a wooden drum toward the right.',
  find: {
    en: ['rope uncoiling from wooden reel', 'wooden spool paying out rope', 'unwind hemp cord', 'winch line running out'],
    zh: ['木线轴放绳', '麻绳从木轮上展开', '卷筒放出绳索', '绞盘松绳'],
  },
  events: ['item.drop'], timing: 'once', duration: 2.15, center: [1.32, -0.35], extent: 2.92, extentMax: 4.02,
  kind: 'cord', objects: ['reel'],
  params: {
    radius: { default: 1.08, min: 0.82, max: 1.34, about: 'Size of the wooden reel at the axle.' },
    turns: { default: 7, min: 4, max: 10, about: 'Number of visible wraps across the drum.' },
    bore: { default: 0.17, min: 0.09, max: 0.29, about: 'Radius of the axle hole relative to the flange.' },
    reach: { default: 2.42, min: 1.38, max: 3.05, about: 'Length of rope pulled out beyond the rim.' },
    gauge: { default: 0.155, min: 0.115, max: 0.22, about: 'Thickness of the loose braid and its cut fibres.' },
    slack: { default: 0.61, min: 0.19, max: 0.91, about: 'Depth of the travelling bight before the line tightens.' },
    pull: { default: 0.64, min: 0.4, max: 0.71, about: 'Fraction of the play spent pulling line off the drum.' },
  },
  variants: {
    dockside: { about: 'A slow heavy mooring hawser unwinds from a broad oak reel.',
      colors: ['#dc984a', '#542817', '#f3ce83', '#fff5cf'], params: { gauge: 0.22, turns: 5, radius: 1.28, pull: 0.71 } },
    fishingLine: { about: 'A thin line races out straight from a small reel.',
      colors: ['#6998ae', '#26334d', '#71f4df'], params: { radius: 0.85, reach: 3, gauge: 0.115, pull: 0.41, slack: 0.21 } },
    looseTwine: { about: 'A short tuft of loose twine dips into a deep fold.',
      params: { reach: 1.4, slack: 0.9, turns: 10, bore: 0.26 }, speed: 0.82 },
  },
  build: payout(false), reduced: payout(true),
});
