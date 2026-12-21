import { defineEffect, ease, keys } from '../../core/index.ts';
import { snowAngelThaw } from '../../shapes/snow-angel-thaw.ts';

type Control = 'radius' | 'span' | 'sweep' | 'skirt' | 'rim' | 'hold' | 'count' | 'bead';

export default defineEffect({
  id: 'ice.snow-angel-thaw',
  title: 'Snow angel melting inward',
  category: 'ice',
  use: 'Place at the waist of a snow angel as its wings and skirt thaw from the edges in.',
  find: {
    en: ['snow angel edges melt inward', 'melting snow angel', 'wing and skirt tracks thaw', 'snow angel imprint disappearing', 'meltwater around a snow angel'],
    zh: ['雪天使边缘向内融化', '雪地天使印痕消融', '雪天使翅膀和裙摆融化', '雪地人形痕迹消失'],
  },
  events: ['spell.cast', 'achievement'], elemental: true,
  timing: 'once', duration: 3.2, extent: 2.45, extentMax: 3.2,
  kind: 'rim', objects: [],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.15, about: 'Half-size of the snow angel in world units.' },
    span: { default: 0.72, min: 0.56, max: 0.79, about: 'Reach of each arm sweep as a fraction of the radius.' },
    sweep: { default: 0.82, min: 0.59, max: 0.99, about: 'Angle each arm travels above and below the shoulders in radians.' },
    skirt: { default: 0.56, min: 0.37, max: 0.72, about: 'Half-angle of the fan swept out by the legs in radians.' },
    rim: { default: 0.052, min: 0.03, max: 0.078, about: 'Width of the packed lip and wet border relative to the radius.' },
    hold: { default: 0.14, min: 0.04, max: 0.35, about: 'Fraction of the play before the edges begin to melt.' },
    count: { default: 24, min: 8, max: 45, about: 'Number of water beads released from the moving edge.' },
    bead: { default: 0.033, min: 0.021, max: 0.055, about: 'Size of a meltwater bead relative to the print.' },
  },
  variants: {
    mittenPrint: { about: 'A small narrow print left by a child in fine powder.', scale: 0.78, params: { span: 0.57, skirt: 0.39, sweep: 0.65, count: 12, rim: 0.037 } },
    springSlush: { about: 'Broad wet tracks break into large drops under a warm sun.', speed: 1.28, colors: ['#95d9de', '#3875a3', '#62b9ce', '#fff8dc'], params: { rim: 0.077, hold: 0.05, count: 39, bead: 0.049, skirt: 0.69 } },
    moonSnow: { about: 'A silver and blue angel spreads wide wings and lingers in the cold.', speed: 0.8, colors: ['#8dbbfa', '#304b94', '#6493e8', '#f4fcff'], params: { hold: 0.34, span: 0.79, sweep: 0.98, rim: 0.042 } },
  },
  build(fx) {
    const { radius, span, sweep, skirt, rim, hold, count, bead } = fx.p as Record<Control, number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const melt = (u: number) => ease.smooth(Math.max(0, Math.min(1, (u - hold) / (0.93 - hold))));
    const size = (u: number) => scale * (1 - ease.smooth(Math.max(0, Math.min(1, (u - 0.7) / 0.25))));
    const profile = { span, skirt, sweep, rim, phase, melt };
    fx.shape(snowAngelThaw, {
      name: 'meltwater', space: 'ground', dur: fx.duration, size, glow: 0,
      color: 'secondary', color2: 'accent', color3: 'core', p: { ...profile, water: 1 },
    });
    fx.shape(snowAngelThaw, {
      name: 'powder', space: 'ground', dur: fx.duration, size, glow: 0,
      color: 'core', color2: 'primary', color3: 'secondary', p: { ...profile, water: 0 },
    });

    // Release a bead at the current hand or heel track, just above the ground plane.
    const swell = keys([0, 0], [0.24, 1], [0.58, 0.84], [1, 0]);
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const u = hold + (0.74 - hold) * (i + fx.rand.range(0, 0.96)) / n;
      const m = melt(u);
      const side = i % 2 ? 1 : -1;
      const arm = i % 4 < 2;
      const a = fx.rand.range(-0.69, 0.69) * (arm ? sweep : skirt);
      const r = arm ? span * (1 - 0.67 * m - 0.29 * m ** 3) : 0.89 - 0.65 * m;
      const x = side * (arm ? 0.083 + r * Math.cos(a) : r * Math.sin(Math.abs(a)));
      const y = arm ? 0.215 - 0.13 * m + r * Math.sin(a) : 0.055 - r * Math.cos(a);
      const s = size(u);
      fx.field({
        name: 'beads', space: 'ground', sprite: 'mote', at: u * fx.duration, count: fx.intensity,
        from3d: { shape: 'sphere', at: [x * s, y * s, 0.02 * s], r: 0.009 * s },
        dir: Math.atan2(y, x), tilt: 0.24, spread: 0.5, speed: 0.23 * s, drag: 2.4,
        life: [0.33, 0.51], size: bead * s * fx.rand.range(0.78, 1.28), sizeOver: swell,
        color: ['core', 'accent', 'primary'], glow: 0.16,
      });
    }
    fx.sound('chime', { at: hold * fx.duration, pitch: 1.14, volume: 0.16 });
  },
});
