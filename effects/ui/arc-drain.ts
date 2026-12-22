import { defineEffect } from '../../core/index.ts';

const duration = 1.5;
const helix = 0.46;
const lean = 0.14;

// Travel clockwise from the lower left to draw a full gauge. Empty it in reverse.
// 3D-first: the gauge is a hoop wound half a turn around the viewing axis and leaning back at
// the top, so the arc spirals from the lower-left notch (behind) over the top to the
// lower-right tip (toward the viewer).
function point(radius: number, sweep: number, fraction: number, lift = 0): [number, number, number] {
  const angle = Math.PI / 2 + sweep * (0.5 - fraction);
  return [radius * Math.cos(angle), radius * Math.sin(angle),
    helix * (fraction - 0.5) - lean * Math.sin(angle) + lift];
}

function remaining(u: number, hold: number) {
  const t = Math.min(1, Math.max(0, (u - hold) / (0.8 - hold)));
  return (1 - t) * (1 + 0.6 * t - 1.2 * t * t);
}

export default defineEffect({
  id: 'ui.arc-drain',
  title: 'Lit arc draining backward',
  category: 'ui',
  use: 'Center on a shield icon after a heavy hit to show its charge draining backward to the starting notch.',
  find: {
    en: ['lit arc draining backward', 'reverse radial countdown', 'depleting charge gauge', 'shrinking luminous arc', 'cooldown meter emptying counterclockwise'],
    zh: ['发光弧线反向缩短', '逆时针倒计时', '环形进度条耗尽', '能量弧回退', '技能冷却指示器'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration,
  extent: 1.65,
  extentMax: 2.18,
  kind: 'sweep',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.12, min: 0.8, max: 1.48, about: 'Distance from the icon center to the luminous band.' },
    sweep: { default: 274, min: 150, max: 328, about: 'Angle in degrees covered by a full gauge.' },
    width: { default: 0.19, min: 0.12, max: 0.28, about: 'Thickness of the charged band.' },
    hold: { default: 0.08, min: 0.02, max: 0.32, about: 'Fraction of the play held at full charge before rewinding.' },
    ticks: { default: 13, min: 5, max: 21, about: 'Number of calibration marks along the outside edge.' },
    tip: { default: 0.18, min: 0.11, max: 0.26, about: 'Half length of the bright needle crossing the draining edge.' },
  },
  variants: {
    lastBreath: { about: 'A heavy red half dial empties quickly for a low stamina warning.', colors: ['#ff482e', '#8b2348', '#ffba38'], speed: 1.45, params: { sweep: 180, width: 0.26, ticks: 7 } },
    precision: { about: 'A fine blue instrument dial counts down a long ability window.', colors: ['#47d6fb', '#4956bc', '#5fffd1'], speed: 0.72, params: { sweep: 322, ticks: 21, width: 0.13, radius: 1.35 } },
    minimal: { about: 'A compact unmarked arc fits around a small inventory icon.', parts: { marks: { off: true }, sparks: { off: true } }, params: { radius: 0.82, sweep: 224, tip: 0.12, hold: 0.22 } },
  },
  build(fx) {
    const { radius, sweep, width, hold, ticks, tip } = fx.p as Record<'radius' | 'sweep' | 'width' | 'hold' | 'ticks' | 'tip', number>;
    const arc = sweep * Math.PI / 180;
    const k = Math.sqrt(fx.intensity);
    const band = width * k;
    const head = (u: number) => remaining(u, hold);
    const release = (u: number) => Math.max(0, Math.min(1, (0.91 - u) / 0.16));
    const path = (s: number) => point(radius, arc, s);
    fx.ribbon({ name: 'track', dur: duration, path: (s: number) => point(radius, arc, s, -0.08), segments: 72, taper: () => 1,
      head: u => release(u) ** 2, width: u => band * 0.38 * Math.sqrt(release(u)), color: 'secondary' });
    const n = Math.round(ticks);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const major = i % 4 === 0 || i === n - 1;
      const length = major ? 0.15 : 0.08;
      const lit = (u: number) => release(u) * Math.max(0, Math.min(1, 1 + (head(u) - f) * 14));
      fx.ribbon({ name: 'marks', dur: duration, segments: 2, taper: () => 1, head: lit,
        path: s => point(radius + band * 0.78 + 0.05 + length * s, arc, f, 0.05 + 0.1 * s),
        width: u => k * (major ? 0.076 : 0.05) * lit(u),
        color: major ? 'accent' : 'primary', glow: 0.35 });
    }
    const endWidth = (u: number) => band * Math.min(1, head(u) * 28);
    fx.ribbon({ name: 'charge', dur: duration, path, segments: 72, taper: () => 1, head, width: endWidth,
      color: ['accent', 'primary', 'primary', 'accent'], glow: 0.55 });
    // The hot filament flickers as it drains, from a different moment each play.
    const flicker = fx.rand.range(0, Math.PI * 2);
    fx.ribbon({ name: 'filament', dur: duration, segments: 72, taper: () => 1, head,
      path: s => point(radius - band * 0.22, arc, s, 0.07), width: u => endWidth(u) * 0.24 * (1 + 0.22 * Math.sin(flicker + u * 44)), color: 'core', glow: 0.85 });
    const needle = (s: number, u: number): [number, number, number] => {
      const f = head(u);
      const [x, y, z] = point(radius + (2 * s - 1) * tip * k * release(u), arc, f);
      return [x, y, z + (0.11 + 0.1 * s) * release(u)];
    };
    fx.ribbon({ name: 'needle', dur: duration, path: needle, segments: 8,
      width: u => tip * k * release(u), taper: s => 1 - Math.abs(2 * s - 1), color: 'accent', glow: 0.6 });
    fx.ribbon({ name: 'needle', dur: duration, path: needle, segments: 8,
      width: u => tip * k * 0.5 * release(u), taper: s => 1 - Math.abs(2 * s - 1), color: 'core', glow: 1 });
    const [x, y, z] = path(0);
    // The last charge breaks off differently each time: the seed turns the six sparks and sets how far each flies.
    const turn = fx.rand.range(0, Math.PI / 3);
    for (let i = 0; i < 6; i++) {
      const angle = arc / 2 + turn + i * Math.PI / 3;
      const reach = fx.rand.range(0.8, 1.2);
      const fan = (i - 2.5) / 2.5;
      fx.ribbon({ name: 'sparks', at: duration * 0.8, dur: 0.15, segments: 4,
        path: (s, u) => {
          const d = tip * k * reach * (0.25 + 1.15 * u + s * (1 - u));
          return [x + d * Math.cos(angle), y + d * Math.sin(angle), z + 0.03 + d * 0.6 * fan];
        },
        width: u => tip * k * 0.45 * (1 - u), color: ['accent', 'core'], glow: 0.75 });
    }
    fx.sound('hit', { at: duration * 0.8, volume: 0.18 });
  },
  reduced(fx) {
    const { radius, sweep, width, hold } = fx.p as Record<'radius' | 'sweep' | 'width' | 'hold', number>;
    const arc = sweep * Math.PI / 180;
    const band = width * Math.sqrt(fx.intensity);
    const path = (s: number) => point(radius, arc, s);
    fx.ribbon({ name: 'track', dur: duration, path: (s: number) => point(radius, arc, s, -0.08), segments: 72, taper: () => 1, width: u => band * 0.38 * Math.max(0, Math.min(1, (0.91 - u) / 0.25)), color: 'secondary' });
    fx.ribbon({ name: 'charge', dur: duration, path, segments: 72, taper: () => 1, width: u => band * remaining(u, hold), color: ['accent', 'primary', 'accent'], glow: 0.3 });
    fx.sound('hit', { at: duration * 0.8, volume: 0.18 });
  },
});
