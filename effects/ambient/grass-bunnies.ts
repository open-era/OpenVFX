import { defineEffect, keys } from '../../core/index.ts';
import { grassFold, grassKit } from '../../shapes/grass-bunnies.ts';

export default defineEffect({
  id: 'ambient.grass-bunnies',
  title: 'Fluffy rabbits nestled in grass',
  category: 'ambient',
  use: 'Place at the centre of a meadow hollow for two small rabbits that take turns peeking through folded grass.',
  find: {
    en: ['fluffy animals in grass creases', 'bunnies peeking out of grass', 'baby rabbits hiding in meadow', 'furry critters nestled in grass folds', 'twitching rabbit ears'],
    zh: ['草丛里毛茸茸的小动物', '草窝里的小兔子', '草丛中探头的兔子', '兔耳朵抖动'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.75, extentMax: 3.25,
  kind: 'figure', objects: ['rabbit', 'kit'],
  params: {
    radius: { default: 2.75, min: 1.9, max: 3.25, about: 'Half width of the entire grassy hollow in units.' },
    count: { default: 10, min: 6, max: 14, about: 'Number of tufts across the front bank.' },
    height: { default: 1, min: 0.72, max: 1.2, about: 'Height of the grass around the rabbits.' },
    ears: { default: 1, min: 0.65, max: 1.22, about: 'Length of the upright ears.' },
    fluff: { default: 1, min: 0.35, max: 1.75, about: 'Depth of the tufts around the cheeks and crown.' },
    dip: { default: 0.24, min: 0.08, max: 0.38, about: 'How far the rabbits duck into the hollow.' },
    pause: { default: 0.22, min: 0.12, max: 0.34, about: 'Share of a cycle spent tucked down in the grass.' },
    breeze: { default: 0.12, min: 0.025, max: 0.2, about: 'Sideways travel of the tips as a fraction of blade height.' },
  },
  variants: {
    clover: { about: 'Cream rabbits peer over short clover in a sunny clearing.', colors: ['#85c947', '#236340', '#ffa3a0', '#ffefd1'], params: { height: 0.76, count: 14, ears: 1.16 } },
    shy: { about: 'Small shy kits keep low under tall blue grass.', scale: 0.8, speed: 0.76, colors: ['#51cacf', '#35548e', '#ed88bd', '#edf9ff'], params: { dip: 0.38, height: 1.2, pause: 0.33, ears: 0.84 } },
    cotton: { about: 'Short ears and tousled fur bob together in a sparse windswept nest.', params: { ears: 0.68, fluff: 1.75, breeze: 0.2, count: 6, dip: 0.1 }, speed: 1.24 },
  },
  build(fx) {
    const { radius, count, height, ears, fluff, dip, pause, breeze } = fx.p as Record<
      'radius' | 'count' | 'height' | 'ears' | 'fluff' | 'dip' | 'pause' | 'breeze', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.2, 0.93], [0.82, 0]) };
    const motion = fx.reduced ? 0.18 : 1;
    const tau = Math.PI * 2;
    const drift = fx.rand.next() * tau;
    for (let row = 0; row < 2; row++) {
      const name = row ? 'grass' : 'bank';
      // The back bank sits deeper in the meadow, the front blades stand in front of the pair.
      fx.shape(grassFold, {
        name, size, close, glow: 0,
        pos: [0, 0, row ? 0.44 : -0.52], facing: 'upright',
        color: fx.recoloured(name) ? 'primary' : 'good', color2: 'secondary', color3: row ? 'accent' : 'primary',
        p: {
          seed: fx.rand.next(), front: row, count: Math.round(count) - (row ? 0 : 1), height,
          sway: u => motion * breeze * Math.sin(tau * u + drift + row * 0.55),
        },
      });
      // Place the pair between the back bank and the foreground blades.
      for (let i = 0; row === 0 && i < 2; i++) {
        const side = i ? 1 : -1;
        const offset = 0.44 * i + 0.07 * fx.rand.next();
        const angle = (u: number) => tau * (u + offset);
        const duck = (u: number) => {
          const t = Math.max(0, Math.min(1, (Math.cos(angle(u) - 2.35) - Math.cos(Math.PI * pause)) / 0.38 + 0.5));
          return t * t * (3 - 2 * t);
        };
        // Each rabbit stands upright in the hollow at its own depth, the kit a little nearer than its mother.
        fx.shape(grassKit, {
          name: i ? 'kit' : 'rabbit', size, close, glow: 0,
          pos: [0, 0, i ? 0.10 : -0.16], facing: 'upright',
          color: i ? 'accent' : 'primary', color2: i ? 'primary' : 'accent', color3: 'core',
          p: {
            x: side * (0.273 + fx.rand.next() * 0.015), radius: i ? 0.233 : 0.287, ears, fluff,
            y: u => (i ? -0.119 : -0.033) + motion * (0.022 * Math.sin(angle(u)*2) - dip * (i ? 0.64 : 0.86) * duck(u)),
            tilt: u => side * 0.09 + motion * 0.085 * Math.sin(angle(u)),
            cock: u => side * 0.085 + motion * 0.17 * Math.sin(4 * angle(u)) * Math.pow(0.5 + 0.5 * Math.cos(angle(u)), 5),
            blink: u => 1 - Math.pow(0.5 + 0.5 * Math.cos(angle(u) - 0.86), 195),
            sniff: u => motion * 0.025 * Math.sin(angle(u) * 9),
          },
        });
      }
    }
    fx.sound('whoosh', { volume: 0.09 });
  },
});
