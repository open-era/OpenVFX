import { clamp01, defineEffect } from '../../core/index.ts';
import { corolla, drift, runoff, shoot } from '../../shapes/flower-thaw.ts';

function smooth(a: number, b: number, u: number) {
  const t = clamp01((u - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.flower-thaw', title: 'Snow melting around flowers', category: 'nature',
  use: 'Place at the roots of a spring flower patch as the snow melts away from each stem.',
  find: {
    en: ['snow melting around flowers', 'spring thaw', 'meltwater around stems', 'flowers blooming through snow', 'snow receding from blossoms'],
    zh: ['花朵周围的积雪融化', '春雪消融', '雪中开花', '花茎周围的融雪水'],
  },
  events: ['spell.cast'], kind: 'creep', objects: ['stems', 'flowers'],
  timing: 'once', duration: 3.6, extent: 2.35, center: [0, 0.58], extentMax: 3.05,
  params: {
    radius: { default: 2.2, min: 1.85, max: 2.85, about: 'Half width of the snow bed.' },
    spacing: { default: 0.48, min: 0.4, max: 0.57, about: 'Distance between roots as a fraction of the bed radius.' },
    thaw: { default: 0.56, min: 0.37, max: 0.68, about: 'Time for a melt pocket to spread across the bank, in fractions of the play.' },
    height: { default: 1.55, min: 1.18, max: 2.05, about: 'Height of the tallest flower above the snow.' },
    bloom: { default: 0.48, min: 0.32, max: 0.57, about: 'Radius of an open blossom.' },
    petals: { default: 6, min: 4, max: 8, about: 'Petals around each flower centre.' },
    leaves: { default: 0.68, min: 0.42, max: 0.81, about: 'Reach of the folded leaves on each side of a stem.' },
    beads: { default: 12, min: 5, max: 22, about: 'Droplets released as the three pools meet.' },
  },
  variants: {
    alpine: { about: 'Short four-petalled flowers open quickly on a compact drift.', params: { height: 1.19, petals: 4, radius: 1.87, thaw: 0.39 }, speed: 1.24 },
    meadow: { about: 'Tall, broad-leaved flowers stand far apart on a slow melting snowbank.', params: { radius: 2.78, spacing: 0.55, height: 2, leaves: 0.8, thaw: 0.68 }, speed: 0.85 },
    primrose: { about: 'Golden flowers spread over turquoise meltwater in a spring garden.', params: { petals: 5, bloom: 0.56, beads: 19 }, colors: ['#4acdc1', '#235e92', '#ffbe33', '#fffced'] },
    metalPost: {
      about: 'Snow melts back around tall bare steel marker posts with no blossoms.',
      colors: ['#9db4c8', '#3f556b', '#8298ac', '#f9fcff'], speed: 1.06,
      params: { height: 2.02, leaves: 0.42, radius: 2.35, thaw: 0.62, beads: 10 },
      parts: { flowers: { off: true }, stems: { size: 1.1, stretch: [1.08, 1.3] } },
    },
  },
  build(fx) {
    const { radius, spacing, thaw, height, bloom, petals, leaves, beads } = fx.p as Record<
      'radius' | 'spacing' | 'thaw' | 'height' | 'bloom' | 'petals' | 'leaves' | 'beads', number>;
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const bed = (u: number) => k * radius * (0.68 + 0.32 * smooth(0, 0.11, u)) * (1 - smooth(0.76, 0.965, u));
    const pocket = (start: number, drain = false) => (u: number) => {
      const spread = smooth(start, start + thaw, u);
      const retreat = drain ? 0.44 * smooth(start + thaw * 0.57, 0.89, u) : 0;
      return 0.022 + 0.53 * spread - retreat;
    };
    const shore = (drain: boolean) => ({ gap: spacing, phase, middle: pocket(0.06, drain), left: pocket(0.13, drain), right: pocket(0.19, drain) });
    fx.shape(runoff, {
      name: 'water', dur, size: [bed, u => bed(u) * 0.59], color: 'secondary', color2: 'primary', color3: 'core',
      p: { ...shore(true), ripple: u => phase + (fx.reduced ? 0 : 10 * u) },
    });
    fx.shape(drift, {
      name: 'snow', dur, size: [bed, u => bed(u) * 0.59], color: 'core', color2: 'primary', color3: 'secondary', p: shore(false),
    });

    // The outer roots sit slightly behind and ahead of the centre root, respectively.
    for (const side of [-1, 0, 1]) {
      const start = side === 0 ? 0.06 : side < 0 ? 0.13 : 0.19;
      const depth = side < 0 ? 0.13 : side > 0 ? -0.09 : 0;
      const tilt = fx.rand.angle();
      const lean = side * 0.25 + 0.075 * Math.sin(tilt);
      const h = height * (side === 0 ? 1 : side < 0 ? 0.7 : 0.8);
      const grow = (u: number) => smooth(start, start + thaw * 0.67, u);
      const close = (u: number) => 1 - smooth(0.75 + start * 0.22, 0.96, u);
      const length = (u: number) => k * h * (0.67 + 0.33 * grow(u)) * close(u);
      const rootX = (u: number) => side * spacing * bed(u);
      const rootY = (u: number) => depth * bed(u) * 0.59;
      const width = (u: number) => k * 0.55 * (0.56 + 0.44 * grow(u)) * close(u);
      fx.shape(shoot, {
        name: 'stems', dur, color: 'accent', color2: 'secondary', color3: 'primary',
        pos: u => [rootX(u), rootY(u) + length(u) * 0.5], size: [u => 1.26 * width(u), u => 1.26 * length(u) / 1.8],
        p: { lean, reach: leaves },
      });
      const open = (u: number) => smooth(start + 0.06, start + 0.06 + thaw * 0.66, u);
      fx.shape(corolla, {
        name: 'flowers', dur, color: 'accent', color2: 'core', color3: 'secondary',
        pos: u => [rootX(u) + lean * width(u), rootY(u) + length(u)],
        size: u => k * bloom * (side === 0 ? 1 : 0.83) * (0.45 + 0.55 * open(u)) * close(u),
        rot: u => tilt + (fx.reduced ? 0 : 0.24 * open(u)), p: { petals: Math.round(petals), open },
      });
      fx.sprites({
        name: 'droplets', sprite: 'mote', count: beads * fx.intensity / 3, at: dur * (start + thaw * 0.31), emit: 0.64,
        from: { shape: 'line', from: [k * radius * (side * spacing - 0.15), -0.18 * k], to: [k * radius * (side * spacing + 0.15), -0.24 * k] },
        life: [0.34, 0.55], dir: Math.PI / 2, spread: 1.6, speed: [0.72, 1.65], gravity: 5.4,
        color: ['core', 'primary', 'secondary'], size: [0.047, 0.082], sizeOver: u => Math.sin(Math.PI * u), glow: 0.24,
      });
    }
    fx.sound('rain', { at: dur * (0.12 + 0.31 * thaw), volume: 0.18, pitch: 1.4 });
  },
});
