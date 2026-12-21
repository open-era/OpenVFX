import { defineEffect } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { buntingFlag } from '../../shapes/bunting-flag.ts';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'celebration.bunting-pull',
  title: 'Bunting pulled taut',
  category: 'celebration',
  use: 'Play at the midpoint between two tie points when a festival street or finish line is dressed with flags.',
  find: {
    en: ['sagging bunting pulled taut', 'tighten a string of pennants', 'triangular flags snapping into line', 'festival flag garland'],
    zh: ['拉紧下垂的彩旗串', '三角旗拉直', '节庆挂旗', '彩旗绳绷紧'],
  },
  events: ['victory', 'level.complete'],
  timing: 'once', duration: 1.6,
  extent: 2.8, extentMax: 3.55, center: [0, -0.78],
  kind: 'cord', objects: [],
  params: {
    span: { default: 5.1, min: 4.1, max: 6.5, about: 'Distance between the knots after the pull.' },
    count: { default: 7, min: 5, max: 10, about: 'Number of triangular flags on the cord.' },
    sag: { default: 1.32, min: 0.65, max: 1.72, about: 'Initial drop of the centre below the knots.' },
    length: { default: 0.94, min: 0.57, max: 1.25, about: 'Distance from each sewn hem to its point.' },
    cord: { default: 0.062, min: 0.042, max: 0.105, about: 'Thickness of the twisted cord.' },
    pull: { default: 0.46, min: 0.29, max: 0.68, about: 'Seconds spent drawing the two ends apart.' },
    flutter: { default: 0.52, min: 0.15, max: 0.83, about: 'Sideways flick of each free tip as the cord stops.' },
    stripe: { default: 0.09, min: 0.035, max: 0.19, about: 'Width of the woven stripe as a fraction of flag length.' },
  },
  variants: {
    fairground: { about: 'A long run of small striped flags for a crowded midway.', params: { count: 10, span: 6.4, length: 0.64, stripe: 0.16 }, colors: ['#ff5062', '#148fbb', '#ffc945'] },
    pageant: { about: 'Five deep ceremonial pennants rise slowly from a low drape.', params: { count: 5, length: 1.24, sag: 1.68, pull: 0.67 }, speed: 0.82 },
    finishLine: { about: 'A short, brisk tug sets the race flags shaking.', params: { span: 4.2, sag: 0.72, pull: 0.3, flutter: 0.81, cord: 0.09 }, speed: 1.2 },
  },
  build(fx) {
    const { span, count, sag, length, cord, pull, flutter, stripe } = fx.p as Record<
      'span' | 'count' | 'sag' | 'length' | 'cord' | 'pull' | 'flutter' | 'stripe', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const start = 0.22;
    const snap = start + pull;
    const k = Math.sqrt(fx.intensity);
    const sagDepth = sag * (calm ? 0.48 : 1);
    const phase = fx.rand.range(0, Math.PI * 2);
    const tension = (u: number) => smooth((1.6 * u - start) / pull);
    const show = (u: number) => smooth(u / 0.072) * (1 - smooth((u - 0.75) / 0.18));
    const thread = (u: number) => smooth(u / 0.05) * (1 - smooth((u - 0.8) / 0.125));
    const retract = (u: number) => 1 - smooth((u - 0.83) / 0.095);
    const reach = (u: number) => (span * 0.5 - 0.23 * sagDepth * (1 - tension(u))) * retract(u);
    const bow = (u: number) => {
      const t = Math.max(0, u * 1.6 - snap);
      const bounce = calm ? 0 : 0.14 * Math.sin(24 * t) * Math.exp(-7 * t);
      return sagDepth * (1 - tension(u) - bounce);
    };
    // The tie points travel outwards; the cord and every hem use the same parabola.
    const line = (x: number, u: number): Vec2 => [x * reach(u), -bow(u) * (1 - x * x)];
    const roles = ['primary', 'accent', 'secondary'] as const;
    for (let i = 0; i < n; i++) {
      const x = (2 * i + 1 - n) * 0.95 / n;
      const drop = length * fx.rand.range(0.92, 1.06);
      const lean = fx.rand.range(-0.17, 0.17);
      const wind = phase + 0.84 * i + fx.rand.range(-0.25, 0.25);
      const halfWidth = (u: number) => reach(u) * 0.96 / n;
      const tilt = (u: number) => 2 * x * bow(u) * 0.96 / n;
      const height = (u: number) => 0.57 * drop + Math.abs(tilt(u));
      const swing = (u: number) => {
        const t = 1.6 * u - snap - 0.045 * Math.abs(x);
        const flick = Math.sin(18 * t + wind) * Math.exp(-4.8 * Math.abs(t));
        return lean + (calm ? 0 : flutter * (0.82 * flick + 0.18 * Math.sin(7 * u + wind)));
      };
      fx.shape(buntingFlag, {
        name: i % 2 ? 'streamers' : 'pennants',
        pos: u => {
          const [px, py] = line(x, u);
          return [px, py - 0.5 * drop * show(u)];
        },
        size: [u => halfWidth(u) * show(u), u => height(u) * show(u)],
        color: roles[i % 3]!, color2: roles[(i + 2) % 3]!, color3: 'core', glow: 0,
        p: {
          top: u => 0.5 * drop / height(u), slope: u => tilt(u) / height(u),
          swing, curl: u => 0.12 * Math.sin(wind + (calm ? 0 : u * 11)), stripe,
        },
      });
    }
    fx.ribbon({
      name: 'cord', segments: 40, path: (s, u) => line(2 * s - 1, u),
      width: u => cord * k * thread(u) * (fx.look.theme.pixel > 0 ? 1.55 : 1.16),
      taper: () => 1, head: 1, tail: 0, alpha: thread, color: ['primary', 'core', 'primary'], glow: 0,
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'ties', segments: 8, width: u => cord * k * 1.85 * thread(u),
        path: (s, u) => [side * (reach(u) + (0.19 * s - 0.03) * thread(u)), -s * s * (0.25 - 0.09 * tension(u)) * thread(u)],
        taper: s => 1 - 0.58 * s, alpha: thread, color: ['accent', 'primary'], glow: 0,
      });
    }
    fx.sound('rise', { at: start, volume: 0.22, pitch: 1.15 });
    fx.sound('pop', { at: snap, volume: 0.38, pitch: 0.82 });
    fx.signal('taut', snap);
  },
});
