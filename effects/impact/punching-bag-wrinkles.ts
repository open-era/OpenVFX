import { defineEffect, ease } from '../../core/index.ts';
import { bagLeather } from '../../shapes/bag-leather.ts';

export default defineEffect({
  id: 'impact.punching-bag-wrinkles',
  title: 'Wrinkles spreading across a punching bag',
  category: 'impact',
  use: 'Place at glove contact on a heavy bag to send a fan of leather creases around its sides as the straps take the blow.',
  find: {
    en: ['wrinkles spreading across punching bag', 'heavy bag leather rippling on impact', 'boxing bag dent and recoil', 'creases radiating from a punch'],
    zh: ['拳击沙袋表面扩散的褶皱', '重拳击中沙袋', '沙袋皮革凹陷回弹', '拳击袋起皱'],
  },
  events: ['hit.heavy', 'hit.light'],
  timing: 'once', duration: 1.25, extent: 1.9, extentMax: 2.35,
  kind: 'deform', objects: ['bag', 'straps'],
  params: {
    height: { default: 1.9, min: 1.5, max: 2.35, about: 'Half-height of the bag including its suspension loop.' },
    radius: { default: 0.38, min: 0.3, max: 0.47, about: 'Radius of the cylinder as a fraction of the half-height.' },
    folds: { default: 6, min: 3, max: 10, about: 'Number of creases drawn around the glove impression.' },
    curl: { default: 0.42, min: 0.05, max: 0.92, about: 'How strongly the ridges bend as the leather twists.' },
    depth: { default: 0.86, min: 0.4, max: 1.2, about: 'Depth of the dent and strength of the raised folds.' },
    spread: { default: 0.43, min: 0.25, max: 0.64, about: 'Share of the play taken by the wrinkle front to cross the bag.' },
    swing: { default: 0.14, min: 0.04, max: 0.26, about: 'Sideways deflection from the hanging point after the punch.' },
    chalk: { default: 13, min: 0, max: 30, about: 'Grains of chalk shaken free at contact, 0 for none.' },
  },
  variants: {
    bodyHook: { about: 'A heavy sideways hook buckles broad folds into a wide oxblood bag.',
      colors: ['#d83d30', '#421329', '#ffb456'], params: { folds: 4, radius: 0.46, depth: 1.18, swing: 0.25, curl: 0.74 } },
    jab: { about: 'A quick jab leaves a shallow star of tight folds on a slim training bag.',
      speed: 1.42, params: { height: 1.55, radius: 0.31, folds: 9, swing: 0.05, spread: 0.26, chalk: 5, curl: 0.12 } },
    slowMotion: { about: 'Slow waves climb worn tan leather as a cloud of chalk drifts from the strike.',
      speed: 0.66, colors: ['#bd7137', '#462333', '#ffe2a1'], params: { spread: 0.61, chalk: 29, folds: 7, depth: 1.12, curl: 0.84 } },
  },
  build(fx) {
    const { height, radius, folds, curl, depth, spread, swing, chalk } = fx.p as Record<
      'height' | 'radius' | 'folds' | 'curl' | 'depth' | 'spread' | 'swing' | 'chalk', number>;
    const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));
    const force = Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    // Pad the quad beyond the curved base and suspension loop for soft edges.
    const size = (u: number) => 1.15 * height * smooth((0.975 - u) / 0.245);
    const dent = (u: number) => depth * force * smooth(u / 0.095) * smooth((0.62 - u) / 0.5);
    const pressure = (u: number) => depth * force * smooth(u / 0.16) * smooth((0.81 - u) / 0.45);
    const front = (u: number) => {
      const travel = Math.min(1, u / spread);
      return fx.reduced ? 0.6 * smooth(u / 0.26) : 0.69 * (0.72 * travel + 0.28 * ease.out(travel));
    };
    const sway = (u: number) => swing * (fx.reduced ? 0.12 : 1) * Math.sin(u * 7.7) * Math.exp(-2.2 * u) * smooth(u / 0.16);
    const p = { radius, swing: sway, dent, front, pressure, folds: Math.round(folds), curl, seed };
    fx.shape(bagLeather, { name: 'bag', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p });
    fx.shape(bagLeather, { name: 'straps', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 1 } });
    fx.shape(bagLeather, { name: 'wrinkles', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 2 } });
    // Chalk leaves the contact patch outward from the cylinder, independent of the recoil.
    fx.field({ name: 'chalk', sprite: 'mote', count: Math.round(chalk * fx.intensity), at: 0.035, life: [0.21, 0.52],
      from3d: { shape: 'sphere', at: [-0.11 * radius * height, 0, radius * height], r: 0.09 },
      speed: [2.4, 5.4], drag: 3.3, gravity: 3.8, size: [0.024, 0.052], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.12 });
    fx.feel({ shake: 0.09 * force });
    fx.sound('hit', { volume: 0.8, pitch: 0.7 });
  },
});
