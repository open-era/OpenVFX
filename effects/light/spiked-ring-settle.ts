import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'light.spiked-ring-settle',
  title: 'Spiked light ring smoothing out',
  category: 'light',
  use: 'Place at the feet of a struck character as a surge of light steadies after impact.',
  find: {
    en: ['spiked light ring smoothing out', 'jagged halo becomes a circle', 'glowing ring with retracting points', 'starburst rim settling'],
    zh: ['尖刺光环逐渐变圆', '锯齿光圈平滑收拢', '星芒缩回光环', '护盾光圈稳定'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.25, elemental: true,
  extent: 2.05, extentMax: 3.05,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.2, min: 0.8, max: 1.6, about: 'Radius of the settled circle in units.' },
    points: { default: 12, min: 6, max: 18, about: 'Number of sharp points on the opening rim.' },
    height: { default: 0.58, min: 0.28, max: 0.8, about: 'Length of a point as a fraction of the final radius.' },
    width: { default: 0.145, min: 0.09, max: 0.21, about: 'Thickness of the luminous band relative to its radius.' },
    settle: { default: 0.59, min: 0.38, max: 0.73, about: 'Fraction of the play before the last point is smooth.' },
    turn: { default: 0.28, min: -0.6, max: 0.6, about: 'Signed twist in radians as the ring settles; 0 keeps the points still.' },
    spray: { default: 3, min: 1, max: 6, about: 'Light flecks released from every other tip.' },
  },
  variants: {
    sunburst: { about: 'A wide gold corona with long, closely spaced rays for a radiant ward.', colors: ['#ffb324', '#cc480c', '#fff291'], params: { points: 17, height: 0.74, radius: 1.4, settle: 0.7 } },
    frost: { about: 'Six heavy blue points fold back like the arms of a snowflake.', colors: ['#62d5ff', '#3357c9', '#b8fff3'], params: { points: 6, width: 0.2, turn: -0.48, spray: 5 }, speed: 0.85 },
    quiet: { about: 'A small fine halo that rounds off quickly with only a few flecks.', params: { radius: 0.84, points: 9, height: 0.34, width: 0.1, turn: 0, settle: 0.4, spray: 1 }, speed: 1.2 },
  },
  build(fx) {
    const { radius, points, height, width, settle, turn, spray } = fx.p as Record<'radius' | 'points' | 'height' | 'width' | 'settle' | 'turn' | 'spray', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.round(points);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const twist = calm ? 0 : turn;
    const teeth = Array.from({ length: n }, () => fx.rand.range(0.78, 1.06));
    const smooth = (u: number) => ease.inOut(Math.max(0, Math.min(1, (u - 0.09) / (settle - 0.09))));
    // The valleys swell as the peaks fold into them. Keep the same vertices through the morph.
    const rim = (s: number, u: number): [number, number] => {
      const q = s * n;
      const index = Math.round(q);
      const t = smooth(u);
      const a = phase + TAU * s + twist * t;
      const x = 1 - 2 * Math.abs(q - index);
      const point = teeth[index % n]! * x * x * height * (calm ? 0.66 : 1);
      const d = r * (1 + (point - 0.15) * (1 - t) + (calm ? 0 : 0.035 * Math.sin(Math.PI * t)));
      return [d * Math.cos(a), d * Math.sin(a)];
    };
    const band = keys([0, 0.3], [0.085, 1], [settle * 0.74, 0.84], [settle, 1.16], [0.78, 0.98], [0.9, 0.38], [0.945, 0]);
    // At high point counts leave space between neighbouring folds, then recover the full width.
    const openingWidth = Math.min(width, 2.35 / n);
    const thickness = (u: number) => r * (openingWidth + (width - openingWidth) * smooth(u)) * band(u);
    // Pull the ends together while the band is still thick enough to read on an art pixel.
    const close = (u: number) => calm ? 0 : 0.5 * ease.out(Math.min(1, Math.max(0, (u - 0.79) / 0.16)));
    const loop = { space: 'ground' as const, path: rim, head: (u: number) => 1 - close(u), tail: close, taper: () => 1, segments: n * (n <= 10 ? 10 : n <= 14 ? 8 : 6) };
    fx.ribbon({ ...loop, name: 'corona', color: 'secondary', width: u => thickness(u) * 1.35, glow: 0.48 });
    fx.ribbon({ ...loop, name: 'rim', color: 'primary', width: u => thickness(u) * 0.91, glow: 0.65 });
    fx.ribbon({ ...loop, name: 'filament', color: ['accent', 'accent', 'core', 'accent', 'accent', 'accent', 'core', 'accent', 'accent'], width: u => thickness(u) * 0.49, glow: 0.75 });

    // Each little spray starts exactly on a moving tip, then lifts clear of the ground plane.
    for (let i = 0; i < n; i += 2) {
      const u = fx.rand.range(0.1, 0.28) * settle + 0.07;
      const [x, y] = rim(i / n, u);
      const a = phase + TAU * i / n + twist * smooth(u);
      fx.sprites({
        name: 'flecks', space: 'ground', at: u * fx.duration, count: spray * fx.intensity,
        from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, 0.02 * r], r: 0.025 * r }, tilt: 0.65 },
        sprite: 'spark', dir: a, spread: 1.1, speed: calm ? 0 : [0.35 * r, 0.85 * r], drag: 3,
        life: [0.2, 0.42], size: [0.035 * r, 0.066 * r], aspect: [1.2, 2.1], sizeOver: fall(0.1),
        color: ['core', 'accent', 'primary'], glow: 0.82,
      });
    }
    fx.sound('hit', { volume: 0.32, pitch: 1.45 });
    fx.signal('settled', settle * fx.duration);
  },
});
