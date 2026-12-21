import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';

const tau = 2 * Math.PI;
const smooth = (v: number) => {
  const x = Math.max(0, Math.min(1, v));
  return x * x * (3 - 2 * x);
};

function build(fx: Fx) {
  const { radius, length, turns, pleats, trim, count, glint, ripple } = fx.p as
    Record<'radius' | 'length' | 'turns' | 'pleats' | 'trim' | 'count' | 'glint' | 'ripple', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const folds = Math.round(pleats);
  const turn = (u: number) => phase + tau * turns * (calm ? 0.085 : 1) * smooth(u / 0.95);
  const open = (u: number) => smooth(u / 0.15) * smooth((0.96 - u) / 0.23);
  const flare = (u: number) => calm ? 0.86 : 0.5 + 0.5 * Math.sin(Math.PI * smooth(u));

  // A pleated cone spinning about the waist. The waist leads the hem; the far
  // side rides higher in the projection. Keep depth for the stitched stones.
  function silk(a: number, drop: number, u: number): Vec3 {
    const spin = turn(u);
    const azimuth = a - spin + 0.62 * drop;
    const scale = k * open(u);
    const wave = Math.sin(azimuth * folds);
    const billow = 0.16 * Math.sin(azimuth * 2 + 0.5) + 0.07 * wave;
    const r = 0.27 + (radius * flare(u) - 0.27) * drop ** 1.35 * (1 + ripple * billow);
    const z = r * Math.cos(a);
    const lift = ripple * drop * drop * (0.18 * Math.sin(azimuth + 1) + 0.085 * wave);
    const y = length * (0.58 - drop) + lift - 0.24 * z;
    return [scale * r * Math.sin(a), scale * y, scale * z];
  }
  const face = (s: number, d: number, u: number): Vec2 => {
    const [x, y] = silk((s - 0.5) * Math.PI, d, u);
    return [x, y];
  };
  const band = (s: number) => 0.73 + 0.27 * Math.sin(Math.PI * s);
  const span = (u: number) => k * open(u);

  // Weft follows each fold rather than cutting a straight line across it.
  const rows = 8;
  for (let i = 0; i <= rows; i++) {
    const d = (i + 0.4) / (rows + 0.9);
    fx.ribbon({ alpha: open, name: 'silk', path: (s, u) => face(s, d, u), segments: 18,
      width: u => span(u) * (length + 0.68) * 1.4 / rows, taper: () => 1,
      color: ['secondary', 'primary', 'secondary', 'accent', 'primary', 'secondary'], glow: 0 });
  }
  for (const edge of [0, 1]) {
    fx.ribbon({ alpha: open, name: 'silk', segments: 8, path: (s, u) => face(edge, s, u),
      width: u => span(u) * 0.077, taper: band, color: ['secondary', 'primary', 'secondary'] });
  }
  for (let i = 0; i < folds; i++) {
    const a = i * tau / folds;
    fx.ribbon({ alpha: open, name: 'pleats', segments: 6,
      path: (s, u) => {
        const [x, y] = silk(a + turn(u) - 0.62 * s, 0.08 + 0.84 * s, u);
        return [x, y];
      },
      width: u => span(u) * 0.15 * smooth(2.5 * Math.cos(a + turn(u) - 0.32)),
      taper: s => (0.22 + s) * Math.sin(Math.PI * s) ** 0.55,
      color: ['secondary', 'accent', 'primary'], glow: 0.06 });
  }
  // The outer selvedge and its narrow second line sit on the same surface.
  for (const d of [0.88, 1]) {
    fx.ribbon({ alpha: open, name: 'border', segments: 26, path: (s, u) => face(s, d, u),
      width: u => span(u) * trim * (d === 1 ? 1 : 0.35), taper: band,
      color: 'gold', glow: 0.12 });
  }
  fx.ribbon({ alpha: open, name: 'border', segments: 26, path: (s, u) => face(s, 0.95, u),
    width: u => span(u) * trim * 0.29, taper: band, color: 'accent', glow: 0.1 });

  // Each stone has a material longitude, not a screen position. As one turns
  // through the light its two rays peak together, then retract into the braid.
  const stones = Array.from({ length: Math.round(count * k) }, (_, i) => ({
    angle: (i + fx.rand.range(-0.14, 0.14)) * tau / Math.round(count * k),
    size: fx.rand.range(0.65, 1.22), tilt: fx.rand.range(-0.35, 0.35),
    offset: fx.rand.angle(),
  }));
  fx.sim({ name: 'glints', init: () => 0, step() {},
    draw(_, pen, t, io) {
      const u = t / fx.duration;
      const scale = span(u);
      if (scale <= 0) return;
      const n = Math.round(stones.length * io.density);
      for (let i = 0; i < n; i++) {
        const stone = stones[Math.floor(i * stones.length / n)]!;
        const a = stone.angle + turn(u) - 0.62;
        const visible = smooth(Math.cos(a) * 4);
        if (visible) {
          const [x, y, z] = silk(a, 1, u);
          const flash = (0.5 + 0.5 * Math.sin(stone.offset + u * tau * (calm ? 0.8 : 3))) ** 5;
          const size = scale * visible * stone.size * glint * (0.16 + 0.84 * flash);
          const rot = stone.tilt + 0.28 * Math.sin(a);
          pen.mark({ x, y, z, size: size * 1.14, sprite: 'star', color: 'gold', rot, glow: 0.6 });
          pen.mark({ x, y, z, size: size * 0.81, sprite: 'star', color: 'core', aspect: 1.5, rot, glow: 0.62 });
        }
      }
    },
  });
  // A few large specular crosses peak in sequence as the fold faces the key.
  for (let i = 0; i < 7; i++) {
    const peak = 0.155 + 0.108 * i;
    const angle = ((i * 3) % 7 - 3) * 0.34 - turn(peak);
    const tilt = fx.rand.range(-0.42, 0.42);
    const shine = (u: number) => span(u) * smooth(1 - Math.abs(u - peak) / (calm ? 0.15 : 0.106))
      * smooth(3 * Math.cos(angle + turn(u))) * (calm ? 0.65 : 1);
    for (const axis of [0, 1]) {
      const rot = tilt + axis * Math.PI / 2;
      fx.ribbon({ alpha: open, name: 'shine', segments: 4, path: (s, u) => {
        const [x, y] = silk(angle + turn(u), 1, u);
        const reach = (2 * s - 1) * glint * shine(u) * (axis ? 1.65 : 1);
        return [x + reach * Math.cos(rot), y + reach * Math.sin(rot)];
      }, width: u => glint * 0.56 * shine(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
      color: ['gold', 'core', 'gold'], glow: 0.66 });
    }
  }
  for (let i = 0; i < 3; i++) {
    const u = 0.23 + i * 0.2;
    const [x, y, z] = silk(i === 1 ? -1.12 : 1.12, 1, u);
    fx.sprites({ name: 'flecks', sprite: 'spark', at: u * fx.duration, count: 4 * fx.intensity,
      from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.055 } },
      speed: calm ? 0.26 : [0.42, 1.35], gravity: 2.2, drag: 2, life: [0.22, 0.39],
      size: [0.044 * k, 0.082 * k], sizeOver: v => (1 - v) ** 1.4,
      color: ['core', 'gold', 'accent'], glow: 0.65 });
  }
  fx.sound('shimmer', { at: 0.16, volume: 0.48 });
}

export default defineEffect({
  id: 'light.sari-hem-glints', title: 'Twirling sari gold trim glints', category: 'light',
  use: 'Place at the middle of a dancer’s skirt for a victory twirl with flashes running along the flaring gold hem.',
  find: {
    en: ['twirling sari gold trim glints', 'spinning saree border shimmer', 'dancer skirt hem sparkles', 'gold zari pleats'],
    zh: ['旋转的纱丽金边闪光', '舞裙下摆闪烁', '金线刺绣流光'],
  },
  events: ['victory'], timing: 'once', duration: 1.65, extent: 1.92, extentMax: 2.6,
  kind: 'glow', objects: ['silk', 'pleats', 'border'],
  params: {
    radius: { default: 1.42, min: 0.95, max: 1.84, about: 'Radius of the hem at full flare.' },
    length: { default: 1.56, min: 1.2, max: 1.95, about: 'Drop of the fabric from the waist.' },
    turns: { default: 1, min: 0.5, max: 1.55, about: 'Number of revolutions in the dance step.' },
    pleats: { default: 9, min: 6, max: 12, about: 'Number of folds around the skirt.' },
    trim: { default: 0.137, min: 0.08, max: 0.19, about: 'Width of the outer gold braid.' },
    count: { default: 26, min: 14, max: 38, about: 'Number of reflective stones around the hem.' },
    glint: { default: 0.21, min: 0.13, max: 0.29, about: 'Reach of the star points on a lit stone.' },
    ripple: { default: 0.85, min: 0.35, max: 1.15, about: 'Depth of the waves lifted by the turn.' },
  },
  variants: {
    bridal: { about: 'A broad crimson silk sweep with a heavy gold border for an entrance.',
      params: { trim: 0.18, turns: 0.65, radius: 1.65 }, speed: 0.8,
      colors: { primary: '#de2851', secondary: '#790f44', accent: '#ff9873', gold: '#ffca43' } },
    silver: { about: 'A quick midnight blue turn with fine silver thread for a moonlit dance.',
      params: { turns: 1.35, pleats: 12, trim: 0.09, count: 36 },
      colors: { primary: '#336ac1', secondary: '#212359', accent: '#79dbee', gold: '#d6eaff' } },
    delicate: { about: 'A close, lightly rippled turn with sparse glints for a small step.',
      params: { radius: 0.99, ripple: 0.45, count: 16, glint: 0.16 }, parts: { flecks: { off: true } } },
  },
  build, reduced: build,
});
