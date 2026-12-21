import { defineEffect, ease, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { measuringWrap, spoolFlange } from '../../shapes/measuring-spool-settle.ts';

type Param = 'radius' | 'band' | 'depth' | 'bore' | 'divisions' | 'tilt' | 'cycles' | 'damping';
const settle = 0.71;

function reel(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, band, depth, bore, divisions, tilt, cycles, damping } = fx.p as Record<Param, number>;
    const start = fx.rand.sign() * fx.rand.range(0.91, 1.04);
    const amplitude = start * Math.min(0.62, tilt * Math.sqrt(fx.intensity)) * (calm ? 0.16 : 1);
    const phase = fx.rand.range(-1.8, 1.8);
    const tab = fx.rand.sign() * fx.rand.range(0.33, 0.5);
    const turns = cycles * (calm ? 0.5 : 1);
    const progress = (u: number) => Math.min(1, u / settle);
    const envelope = (u: number) => (1 - progress(u)) ** damping;
    const angle = (u: number) => amplitude * envelope(u) * Math.cos(TAU * turns * progress(u));
    const size = (u: number) => radius * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.845) / 0.135))));
    // Support of the rotated bottom ellipse: its lowest point stays on the table at every lean.
    const center = (u: number, offset: number): Vec2 => {
      const a = angle(u), c = Math.cos(a), s = Math.sin(a);
      const foot = 0.82 * Math.hypot(s, depth * c) + 0.045 * c;
      return [-size(u) * (offset + 0.18) * s, size(u) * (foot + (band + offset) * c)];
    };
    const line = { head: 1, tail: 0, glow: 0, segments: 16,
      alpha: (u: number) => size(u) / radius, taper: (s: number) => Math.sqrt(4 * s * (1 - s)) };
    fx.ribbon({ ...line, name: 'contact', color: ['secondary', 'primary', 'secondary'],
      path: (s, u) => {
        const a = angle(u), c = Math.cos(a), sn = Math.sin(a);
        const lean = sn / Math.hypot(sn, depth * c);
        const touch = (band - 0.135) * sn - 0.82 * (1 - depth * depth) * c * lean;
        return [size(u) * ((s - 0.5) * (1.66 - Math.abs(lean) * 0.93) + touch), 0];
      }, width: u => size(u) * (0.095 - 0.07 * Math.abs(angle(u))) });
    const flange = (offset: number) => ({
      size, rot: angle, glow: 0,
      pos: (u: number) => center(u, offset),
      p: { depth, bore, gleam: (u: number) => -0.33 + 0.65 * angle(u) },
    });
    fx.shape(spoolFlange, { ...flange(-band), name: 'base', color: 'primary', color2: 'secondary', color3: 'accent' });
    fx.shape(measuringWrap, { name: 'tape', size, rot: angle, pos: u => center(u, 0), glow: 0,
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { half: band, depth, divisions: Math.round(divisions), phase, tab } });
    fx.shape(spoolFlange, { ...flange(band), name: 'hub', color: 'primary', color2: 'secondary', color3: 'core' });
    // Paired air strokes contract with each swing and vanish before the still pose.
    for (const side of [-1, 1]) {
      fx.ribbon({ ...line, name: 'sway', color: ['primary', 'accent', 'core'],
        path: (s, u) => {
          const [x, y] = center(u, 0);
          const k = envelope(u), t = (s - 0.5) * k;
          const clearance = 0.94 + (band + 0.18) * Math.abs(Math.sin(angle(u)));
          return [x + side * size(u) * (clearance + 0.09 * k - 0.32 * t * t), y + size(u) * (0.83 * t + 0.1)];
        }, width: u => size(u) * envelope(u) * (calm ? 0.032 : 0.071) });
    }
    for (let i = 0; i < 3; i += 1) {
      const at = (0.25 + i * 0.5) / cycles;
      fx.sound('hit', { at: at * settle * fx.duration, volume: 0.28 * (1 - at) ** damping, pitch: 1.27 + i * 0.12 });
    }
    fx.signal('settled', settle * fx.duration);
  };
}

export default defineEffect({
  id: 'ambient.measuring-spool-settle', title: 'Measuring spool wobbles to rest', category: 'ambient',
  use: 'Play at the table contact point when a measuring reel is set down and rocks from rim to rim before sitting flat.',
  find: {
    en: ['measuring spool wobbles to rest', 'graduated tape reel rocking', 'marked spool tilts back and forth', 'tape measure settles upright', 'damped reel wobble'],
    zh: ['量尺线轴摇晃后静止', '带刻度的卷尺盘', '卷尺盘左右摇摆', '尺带卷轴逐渐停稳'],
  },
  timing: 'once', duration: 3.2, kind: 'jolt', objects: ['base', 'tape', 'hub'], events: ['hit.light'],
  center: [0, 0.72], extent: 1.68, extentMax: 3.2,
  params: {
    radius: { default: 1.18, min: 0.83, max: 1.43, about: 'Size of the entire reel and its contact patch.' },
    band: { default: 0.35, min: 0.25, max: 0.47, about: 'Half the width of the measuring tape between the two flanges.' },
    depth: { default: 0.26, min: 0.17, max: 0.37, about: 'Foreshortening of the circular ends seen from above.' },
    bore: { default: 0.26, min: 0.14, max: 0.4, about: 'Radius of the recessed winding socket.' },
    divisions: { default: 16, min: 9, max: 24, about: 'Number of ruler divisions around the visible half of the tape.' },
    tilt: { default: 0.49, min: 0.19, max: 0.62, about: 'Initial lean from vertical in radians.' },
    cycles: { default: 2.8, min: 1.65, max: 4.1, about: 'Full rocking cycles before the flat hold.' },
    damping: { default: 1.52, min: 1.05, max: 2.8, about: 'How quickly each successive rim lift loses height.' },
  },
  variants: {
    survey: { about: 'A broad yellow survey reel rolls heavily from edge to edge.', colors: ['#dd7029', '#38243b', '#ffd252'],
      params: { radius: 1.38, band: 0.27, bore: 0.38, cycles: 1.8, damping: 1.19 }, speed: 0.83 },
    tailor: { about: 'A narrow rose sewing measure gives a quick shallow shimmy.', colors: ['#c64776', '#46264e', '#ffe4c9'],
      params: { radius: 0.86, divisions: 11, band: 0.43, tilt: 0.28, cycles: 3.7 }, speed: 1.24 },
    steel: { about: 'A tall steel reel tipped sharply onto its rim brakes in a few short knocks.', colors: ['#79bdcb', '#142e52', '#c1e9f0'],
      params: { band: 0.46, depth: 0.34, bore: 0.17, divisions: 22, tilt: 0.61, damping: 2.5 } },
  },
  build: reel(false), reduced: reel(true),
});
