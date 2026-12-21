import { defineEffect, ease, fade, keys } from '../../core/index.ts';

const tau = Math.PI * 2;
const duration = 1.65;

export default defineEffect({
  id: 'aura.tilting-dust-halo',
  title: 'Brightening dust halo',
  category: 'aura',
  use: 'Centre on a charging relic or character as a suspended ring of dust tilts into the light.',
  find: {
    en: ['tilting dust halo brightening', 'dust ring tipping into the light', 'inclined halo of glowing motes', 'brightening orbital dust'],
    zh: ['倾斜变亮的尘埃光环', '逐渐发光的浮尘环', '翻转的微粒光晕'],
  },
  kind: 'rings', objects: [], elemental: true,
  events: ['charge.release', 'spell.cast'],
  timing: 'once', duration, extent: 1.96, extentMax: 2.72,
  params: {
    radius: { default: 1.32, min: 0.8, max: 1.85, about: 'Radius of the suspended dust orbit.' },
    tilt: { default: 1.2, min: 0.77, max: 1.38, about: 'Final inclination away from the viewer in radians.' },
    bank: { default: 0.63, min: -0.96, max: 1.05, about: 'Final angle of the long axis in radians.' },
    charge: { default: 0.68, min: 0.46, max: 0.76, about: 'Fraction of the play before the rim reaches full light.' },
    width: { default: 0.105, min: 0.055, max: 0.17, about: 'Thickness of the lit dust band.' },
    count: { default: 470, min: 150, max: 720, about: 'Number of loose grains shed over the play.' },
    spread: { default: 0.21, min: 0.06, max: 0.32, about: 'Radius of the dust pockets around the band.' },
    grain: { default: 0.081, min: 0.042, max: 0.105, about: 'Size of the largest individual grains.' },
  },
  variants: {
    edgeOn: { about: 'A slender orbit tips almost edge-on for a precise cast.', params: { tilt: 1.38, width: 0.065, spread: 0.08, bank: -0.68 } },
    pollen: { about: 'A broad golden wreath hangs in the air and sheds coarse pollen.', colors: ['#ffc346', '#de7421', '#fff79a'], speed: 0.8, params: { tilt: 0.8, spread: 0.31, grain: 0.093, count: 510 } },
    quickSpark: { about: 'A compact ring catches the light early for a quick pickup.', speed: 1.4, params: { radius: 0.86, charge: 0.46, count: 185, bank: 0.96 } },
  },
  build(fx) {
    const { radius, tilt, bank, charge, width, count, spread, grain } = fx.p as Record<
      'radius' | 'tilt' | 'bank' | 'charge' | 'width' | 'count' | 'spread' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const light = (u: number) => ease.inOut(Math.min(1, u / charge));
    const envelope = keys([0, 0], [0.1, 1], [charge + 0.045, 1], [0.9, 0], [1, 0]);
    // Tilt a circular orbit about its diameter, then bank that diameter in the image plane.
    const point = (a: number, u: number, offset: number): [number, number, number] => {
      const t = calm ? 0.56 + light(u) * 0.14 : light(u);
      const pitch = 0.36 + (tilt - 0.36) * t;
      const roll = -0.18 + (bank + 0.18) * t;
      const r = k * (radius + offset);
      const x = r * Math.cos(a), y = r * Math.sin(a) * Math.cos(pitch);
      return [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll), r * Math.sin(a) * Math.sin(pitch)];
    };
    const weight = (u: number) => k * width * envelope(u) * (0.38 + 0.76 * light(u));
    const circle = (s: number, u: number): [number, number] => {
      const [x, y] = point(s * tau, u, 0);
      return [x, y];
    };
    fx.ribbon({ name: 'halo', path: circle, segments: 72, taper: () => 1,
      color: ['primary', 'secondary', 'primary', 'accent', 'primary'], glow: 0.68,
      width: u => weight(u) * (flat ? 1.22 : 2.2), alpha: u => envelope(u) * (flat ? 1 : 0.21 + 0.32 * light(u)) });
    fx.ribbon({ name: 'halo', path: circle, segments: 72, taper: () => 1,
      color: ['accent', 'primary', 'accent', 'core', 'accent'], glow: 1,
      width: u => weight(u) * (0.29 + 0.37 * light(u)), alpha: envelope });

    // Discontinuous lit ridges curl against the denser front lip of the orbit.
    for (let i = 0; i < 7; i++) {
      const a = phase + tau * i / 7;
      const length = 0.42 + 0.62 * fx.rand.next();
      const gap = (i % 2 ? 1 : -1) * (0.5 + fx.rand.next() * 0.45);
      fx.ribbon({ name: 'filaments', segments: 14, color: ['secondary', 'accent', 'core', 'primary'], glow: 0.85,
        width: u => weight(u) * 0.52, alpha: envelope, taper: s => Math.sin(Math.PI * s),
        path: (s, u) => {
          const angle = a + s * length + (calm ? 0 : 0.48 * u);
          const [x, y] = point(angle, u, gap * spread * (0.6 + 0.31 * Math.sin(Math.PI * s)));
          return [x, y];
        } });
    }
    // Short-lived grains are released at successive points on the moving plane, not pinned to it.
    const pockets = 56;
    for (let i = 0; i < pockets; i++) {
      const u = 0.78 * (i + fx.rand.next()) / pockets;
      const a = phase + i * 2.39996 + fx.rand.next() * 0.22;
      const at = point(a, u, (fx.rand.next() - 0.5) * spread);
      const dust = k * spread;
      const size = k * grain * (flat ? 0.7 : 1.52) * (0.9 + 0.32 * light(u));
      const life = Math.min(0.47, duration * (0.98 - u));
      fx.sprites({ name: 'dust', sprite: 'mote', at: u * duration, count: count * fx.intensity / pockets,
        from: { shape: 'disc', at: [at[0], at[1]], r: dust }, flight: { from3d: { shape: 'sphere', at, r: dust } },
        life: [life * 0.56, life], speed: [0.08 * k, (calm ? 0.24 : 0.76) * k], drag: 1.5,
        size: [size * 0.4, size], sizeOver: keys([0, 0.4], [0.22, 1], [0.62, 0.88], [1, 0]),
        color: i % 3 ? ['primary', 'accent', 'secondary'] : ['secondary', 'core', 'primary'],
        alphaOver: fade(0.16, 0.42), glow: 0.8 });
    }
    fx.sound('shield', { at: duration * charge, pitch: 1.22, volume: 0.36 });
  },
});
