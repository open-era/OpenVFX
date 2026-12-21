import { defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Point = [number, number, number];

// Walk by stitch length so a long skirt panel catches as many glints per inch as a cuff.
function seam(points: Point[], scale: number) {
  const lengths = [0];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, y, z] = points[i]!;
    const [a, b, c] = points[i - 1]!;
    length += Math.hypot(x - a, y - b, z - c);
    lengths.push(length);
  }
  return (s: number): Point => {
    const d = Math.min(1, Math.max(0, s)) * length;
    let i = 1;
    while (i < points.length - 1 && lengths[i]! < d) i++;
    const f = (d - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!);
    const [a, b, c] = points[i - 1]!;
    const [x, y, z] = points[i]!;
    return [(a + (x - a) * f) * scale, (b + (y - b) * f) * scale, (c + (z - c) * f) * scale];
  };
}

export default defineEffect({
  id: 'light.costume-sparkle',
  title: 'Sparkling costume outline',
  category: 'light',
  use: 'Center on a dress in a wardrobe preview to light up the neckline, puff sleeves and flared hem when the outfit unlocks.',
  find: {
    en: ['sparkling outline on costume', 'glittering dress outline', 'outfit unlock shimmer', 'twinkling gown hem', 'wardrobe selection glow'],
    zh: ['服装闪光描边', '裙装轮廓闪烁', '礼服裙摆星光', '换装解锁特效'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 2, extent: 1.34, extentMax: 1.83,
  kind: 'rim', objects: [], elemental: true,
  params: {
    height: { default: 1, min: 0.76, max: 1.25, about: 'Scale of the entire dress and its decorative trim.' },
    flare: { default: 0.91, min: 0.65, max: 1.12, about: 'Half-width of the skirt at the hem before scaling.' },
    sleeve: { default: 0.65, min: 0.53, max: 0.81, about: 'Reach of each puff sleeve from the middle of the dress.' },
    width: { default: 0.055, min: 0.038, max: 0.085, about: 'Thickness of the luminous piping around the garment.' },
    count: { default: 12, min: 6, max: 14, about: 'Number of twinkling sequins distributed around the outline.' },
    starSize: { default: 0.21, min: 0.11, max: 0.25, about: 'Radius of the largest four-point reflections.' },
    travel: { default: 0.53, min: 0.3, max: 0.68, about: 'Fraction of the play spent sweeping light from collar to hem.' },
  },
  variants: {
    ballet: {
      about: 'Pink tulle with a broad skirt, short sleeves and delicate pinpoints of light.',
      colors: ['#ff91c2', '#a94398', '#ffd7aa'], params: { flare: 1.12, sleeve: 0.54, width: 0.04, starSize: 0.12, count: 14 },
    },
    royal: {
      about: 'A slow golden shimmer down a narrow gown with prominent jeweled shoulders.',
      colors: ['#ffc345', '#bb591e', '#fff2ba'], params: { flare: 0.69, sleeve: 0.8, count: 8, starSize: 0.235, travel: 0.66 }, speed: 0.81,
    },
    quickEquip: {
      about: 'A quick icy outline with wide piping and no sash for an equipped item.',
      colors: ['#6fffe5', '#4169ef', '#c9fffe'], params: { width: 0.081, travel: 0.31, count: 12 }, speed: 1.45, parts: { sash: { off: true } },
    },
    luminousThreads: {
      about: 'Violet glowing filaments run around the dress and brighten together while only tiny stars twinkle.',
      colors: ['#b84dff', '#4b1fb6', '#e3b5ff'],
      params: { width: 0.085, count: 6, starSize: 0.11, travel: 0.6 },
      speed: 0.72, glow: 1.25,
      parts: {
        outline: { size: 1.05, glow: 1.3, brightness: 0.95 },
        piping: { size: 1.85, glow: 1.35 },
        gleam: { size: 1.0, glow: 1.05 },
        sash: { size: 1.15, glow: 1.1 },
        sequins: { size: 0.5, glow: 0.85 },
      },
    },
  },
  build(fx) {
    const { height, flare, sleeve, width, count, starSize, travel } = fx.p as Record<'height' | 'flare' | 'sleeve' | 'width' | 'count' | 'starSize' | 'travel', number>;
    const k = height * Math.sqrt(fx.intensity);
    const w = width * k;
    // Smooth bell-skirt depth contour gives the neckline, puff sleeves, waist sash and hem real 3D gown curvature.
    const edge = seam([
      [0, 0.76, 0.24], [0.11, 0.84, 0.14], [0.18, 1, -0.02], [0.39, 0.95, -0.06], [sleeve - 0.05, 0.83, 0.14],
      [sleeve, 0.66, 0.24], [sleeve - 0.04, 0.56, 0.12], [0.41, 0.48, -0.06], [0.34, 0.58, 0.06], [0.27, 0.15, 0.10],
      [0.35, 0.03, 0.16], [flare * 0.76, -0.39, 0.18], [flare, -0.88, 0.04], [flare * 0.75, -0.95, 0.22],
      [flare * 0.48, -0.92, 0.3], [flare * 0.24, -0.99, 0.36], [0, -1, 0.38],
    ], k);
    const sash = seam([[-0.29, 0.21, 0.06], [0, 0.125, 0.28], [0.29, 0.21, 0.06]], k);
    const body = keys([0, 0], [0.095, 1], [0.64, 1], [0.79, 0.85], [0.92, 0]);
    const finish = keys([0, 1], [0.71, 1], [0.925, 0]);
    const front = (u: number) => Math.min(1, u / travel);
    for (const side of [-1, 1]) {
      const path = (s: number): Point => {
        const [x, y, z] = edge(s);
        return [side * x, y, z];
      };
      fx.ribbon({
        name: 'outline', path, segments: 100, taper: () => 1, width: u => w * 1.65 * body(u),
        head: u => Math.min(1, u * 3.7 / travel), tail: u => 1 - finish(u),
        color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'], glow: 0.16,
      });
      fx.ribbon({
        name: 'piping', path, segments: 100, taper: () => 1, width: u => w * 0.73 * body(u),
        head: u => Math.min(1, u * 2.6 / travel), tail: u => 1 - finish(u),
        color: ['accent', 'core', 'primary', 'accent', 'core'], glow: 0.65,
      });
      fx.ribbon({
        name: 'gleam', path, segments: 40, head: front, tail: u => Math.max(0, Math.min(1, u / travel - 0.24)),
        width: u => w * 1.95 * body(u), taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'accent'], glow: 0.85,
      });
    }
    fx.ribbon({ name: 'sash', path: sash, segments: 12, color: ['accent', 'primary', 'accent'],
      width: u => w * 1.7 * body(u) * Math.min(1, Math.max(0, (0.79 - u) / 0.1)), head: u => Math.min(1, u * 4.8), taper: s => 1 - 0.42 * Math.sin(s * Math.PI), glow: 0.3 });
    const n = Math.max(4, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.12 + fx.rand.next() * 0.76) / n;
      const [x, y, z] = edge(t);
      const radius = k * starSize * (i % 4 < 2 ? 0.84 + fx.rand.next() * 0.29 : 0.43 + fx.rand.next() * 0.23);
      const peak = 0.06 + t * travel + fx.rand.next() * 0.07;
      const echo = 0.42 + t * 0.2 + fx.rand.next() * 0.19;
      const angle = (fx.rand.next() - 0.5) * 0.6;
      const pulse = (d: number) => Math.max(0, 1 - d * d) ** 3;
      fx.shape(burst, {
        name: 'sequins', pos: [i % 2 ? x : -x, y, z], facing: 'camera', rot: u => angle + 0.42 * (u - peak),
        size: u => radius * 1.24 * Math.max(pulse((u - peak) / 0.14), 0.88 * pulse((u - echo) / 0.125)) * body(u),
        color: i % 3 === 0 ? 'accent' : 'core', glow: 0.83,
        p: { spikes: 4, inner: 0.29, sharp: 1.65, jitter: 0, radius: 0.76 },
      });
    }
    fx.sound('sparkle', { at: 0.08, volume: 0.32, pitch: 1.08 });
  },
});
