import { defineEffect } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

const duration = 1.8;

function smooth(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'cosmic.stellar-bow-shock',
  title: 'Stellar bow shock',
  category: 'cosmic',
  use: 'Place at a fast star as its wind hits dense gas and the open bow ahead of it brightens toward both wings.',
  find: {
    en: ['stellar bow shock glows brighter', 'runaway star bow shock', 'stellar wind shock front', 'brightening interstellar plasma arc'],
    zh: ['恒星弓形激波变亮', '逃逸恒星弓激波', '恒星风冲击波', '星际等离子体弧光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.12, extentMax: 2.85,
  kind: 'glow', objects: ['star'], elemental: true,
  params: {
    standoff: { default: 1.14, min: 0.86, max: 1.52, about: 'Distance from the star to the nose of the bow.' },
    span: { default: 1.82, min: 1.35, max: 2.28, about: 'Half-span of the open wings.' },
    bend: { default: 2.58, min: 1.88, max: 3.04, about: 'How far the wing tips sweep back from the nose.' },
    width: { default: 0.26, min: 0.15, max: 0.38, about: 'Thickness of the compressed gas at the apex.' },
    radius: { default: 0.18, min: 0.12, max: 0.26, about: 'Radius of the star inside the bow.' },
    rise: { default: 0.82, min: 0.42, max: 1.08, about: 'Seconds for the nose to reach peak light.' },
    count: { default: 56, min: 16, max: 112, about: 'Number of glowing grains deflected along the shock.' },
  },
  variants: {
    runaway: { about: 'A fast star cuts a narrow, sharply swept bow through dense dust.', params: { standoff: 0.92, span: 1.42, bend: 2.96, rise: 0.46, count: 104 }, speed: 1.25 },
    redGiant: { about: 'A large star lights a broad, slow front in warm colours.', params: { radius: 0.26, standoff: 1.47, span: 2.2, width: 0.36, rise: 1.06 }, colors: ['#ff813d', '#ad3158', '#ffcd62', '#fff4cd'] },
    iceFilament: { about: 'A fine blue rim traces a shallow shock around a compact star.', params: { radius: 0.13, width: 0.16, bend: 1.93, count: 24 }, colors: ['#61caff', '#3759c4', '#80ffdf'] },
  },
  build(fx) {
    const { standoff, span, bend, width, radius, rise, count } = fx.p as Record<
      'standoff' | 'span' | 'bend' | 'width' | 'radius' | 'rise' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const rays = fx.rand.range(-0.25, 0.25);
    const heat = (u: number) => smooth(0.04, rise, u * duration);
    const life = (u: number) => smooth(0, 0.13, u) * (1 - smooth(0.68, 0.96, u));
    const length = (u: number) => (0.67 + 0.33 * smooth(0, rise + 0.24, u * duration)) * (1 - smooth(0.7, 0.965, u));
    const fadeOut = (u: number) => 1 - smooth(0.79, 0.95, u);
    const pressure = (u: number) => k * width * life(u) * (0.4 + 0.6 * heat(u));

    // Radial coordinate q sweeps a paraboloid about +x. Its limb is the z = 0 section.
    const front = (q: number, u: number) => standoff - bend * q * q + width * (
      0.24 * heat(u) + 0.055 * Math.sin(16 * q + phase - 4 * u) + 0.028 * Math.sin(29 * q + phase + 6 * u));
    const limb = (s: number, u: number, offset: number, reach: number): [number, number] => {
      const q = (2 * s - 1) * length(u) * reach;
      return [k * front(q, u) + pressure(u) * offset * (1 - q * q), k * span * q];
    };
    const feather = (s: number) => Math.sin(Math.PI * s) ** 0.85;
    if (!flat) {
      fx.ribbon({ name: 'sheath', segments: 56, path: (s, u) => limb(s, u, -0.42, 1),
        width: u => 2.25 * pressure(u), taper: feather, color: ['secondary', 'primary', 'secondary'],
        alpha: u => life(u) * (0.08 + 0.23 * heat(u)), glow: 0.84 });
      fx.shape(glow, { name: 'crest', pos: u => limb(0.5, u, -0.1, 1), size: u => 3.8 * pressure(u),
        color: 'accent', alpha: u => 0.53 * life(u) * heat(u), glow: 1 });
    }
    fx.ribbon({ name: 'sheath', segments: 56, path: (s, u) => limb(s, u, -0.29, 1),
      alpha: fadeOut, width: u => 1.28 * pressure(u), taper: s => feather(s) * (1 + 0.12 * Math.sin(34 * s + phase)),
      color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'], glow: 0.26 });
    fx.ribbon({ name: 'front', segments: 56, path: (s, u) => limb(s, u, 0.06, 1),
      alpha: fadeOut, width: u => 0.68 * pressure(u), taper: feather, color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.68 });
    fx.ribbon({ name: 'crest', segments: 44, path: (s, u) => limb(s, u, 0.18, 0.14 + 0.69 * smooth(0.14, rise + 0.35, u * duration)),
      alpha: fadeOut, width: u => 0.25 * pressure(u) * heat(u), taper: feather, color: ['accent', 'core', 'core', 'accent'], glow: 0.95 });

    // Grains leave tangent to the surface in meridians on both sides of the sky plane.
    for (let i = 0; i < 8; i++) {
      const q = 0.1 + 0.16 * Math.floor(i / 2) + fx.rand.range(-0.05, 0.05);
      const angle = (i % 2 ? Math.PI : 0) + fx.rand.sign() * fx.rand.range(0.36, 0.94);
      const y = Math.cos(angle) * span;
      const z = Math.sin(angle) * span;
      const dx = -2 * bend * q;
      fx.field({ name: 'grains', sprite: 'mote', count: Math.round(count * fx.intensity / 8),
        at: rise * (0.24 + 0.52 * q), emit: 0.54, life: [0.21, 0.5],
        from3d: { shape: 'sphere', at: [k * (front(q, rise / duration) - width * 0.46), k * y * q, k * z * q], r: width * 0.67 * k },
        dir: Math.atan2(y, dx), tilt: Math.atan2(z, Math.hypot(dx, y)), spread: 0.43,
        speed: [0.84 * k, 2.06 * k], drag: 1.4, size: [0.046 * k, 0.092 * k],
        sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent', 'primary'], glow: 0.85 });
    }

    const sun = (u: number) => radius * k * smooth(0, 0.075, u) * (1 - smooth(0.76, 0.975, u)) * (1 + 0.13 * heat(u));
    if (!flat) fx.shape(glow, { name: 'star', size: u => 4.6 * sun(u), color: 'primary', glow: 0.96 });
    fx.shape(burst, { name: 'star', size: u => sun(u) * 2.8, rot: rays, color: 'accent', glow: 0.72,
      p: { spikes: 4, inner: 0.24, sharp: 5, jitter: 0.06 } });
    fx.shape(disc, { name: 'star', size: sun, color: 'core', color2: 'primary', glow: 0.75, p: { radius: 0.86, hole: -0.1 } });
    fx.sound('hit', { at: rise * 0.82, pitch: 0.62, volume: 0.22 });
  },
});
