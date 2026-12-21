import { clamp01, defineEffect, ease, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { candyShell, candyTwists } from '../../shapes/wobbling-candy-row.ts';

type Param = 'count' | 'size' | 'spacing' | 'wobble' | 'tempo' | 'lift' | 'fan' | 'bands' | 'sugar';
const flavours = ['primary', 'accent', 'secondary'] as const;

function build(fx: Fx<Param>) {
  const { count, size, spacing, wobble, tempo, lift, fan, bands, sugar } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const k = size * Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.22 : 1;
  const offset = Math.floor(fx.rand.range(0, 3));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing * k;
    const body = flavours[(i + offset) % 3]!;
    const trim = flavours[(i + offset + 1) % 3]!;
    const lag = 0.24 * i / (n - 1);
    const turn = fx.rand.range(-0.22, 0.22);
    const rest = fx.rand.range(-0.12, 0.12);
    const radius = k * fx.rand.range(0.95, 1.02);
    const phase = (u: number) => (u * fx.duration - lag) * TAU * tempo + turn;
    const settle = (u: number) => 1 - 0.84 * ease.smooth(clamp01((u - 0.52) / 0.36));
    const roll = (u: number) => motion * wobble * Math.sin(phase(u)) * settle(u);
    const bob = (u: number) => motion * lift * (1 - Math.cos(phase(u))) * 0.5 * settle(u);
    const grow = (u: number) => {
      const enter = clamp01((u * fx.duration - 0.45 * lag) / 0.26);
      const exit = clamp01((0.95 - u - lag * 0.21) / 0.19);
      return radius * (fx.reduced ? ease.smooth(enter) : ease.outBack(enter)) * ease.smooth(exit);
    };
    // The rolling contact compresses the shadow as the sweet rocks clear of the floor.
    const foot = (u: number) => grow(u) * (0.96 - bob(u) * 0.7);
    fx.shape(disc, {
      name: 'shadows', space: 'ground', pos: [x, 0], size: [foot, u => 0.22 * foot(u)],
      color: 'secondary', color2: body, p: { hole: -0.1, bloom: 0, radius: 0.6 }, alpha: 0.48, glow: 0,
    });
    const rot = (u: number) => rest + roll(u);
    const pos = (u: number): [number, number] => {
      const angle = Math.abs(rot(u));
      const clearance = 0.88 * Math.sin(angle) + fan * Math.cos(angle);
      const height = Math.max(0.54, clearance) + bob(u);
      return [x - 0.1 * roll(u) * radius, height * grow(u)];
    };
    fx.shape(candyTwists, {
      name: 'wrappers', pos, rot, size: grow, color: body, color2: trim, color3: 'core',
      p: { fan, roll }, glow: 0,
    });
    fx.shape(candyShell, {
      name: 'sweets', pos, rot, size: grow, color: body, color2: trim, color3: 'core',
      p: { bands, roll: u => turn + 0.42 * roll(u) }, glow: 0,
    });
  }
  // One shallow cloud follows the first wave, spread across the row and free to drift in depth.
  fx.field({
    name: 'sugar', at: 0.5 / tempo, emit: 0.24, sprite: 'flare', count: Math.round(n * sugar * fx.intensity),
    from3d: { shape: 'box', at: [0, (1 + lift * motion) * k, 0],
      w: ((n - 1) * spacing + 0.2) * k, h: 0.32 * k, d: 0.7 * k },
    dir: Math.PI / 2, spread: 2.3, tilt: 0.28, speed: [0.7 * motion * k, 2.4 * motion * k],
    gravity: 3.2 * motion * k, drag: 1.6, dragZ: 0.9, life: [0.32, 0.58],
    size: [0.105 * k, 0.19 * k], sizeOver: u => Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary'], glow: 0.45,
  });
  fx.sound('sparkle', { at: 0.5 / tempo, volume: 0.36 });
}

export default defineEffect({
  id: 'ambient.wobbling-candy-row',
  title: 'Wobbling colorful candy row',
  category: 'ambient',
  use: 'Play at the foot of a puzzle row to hint at a match with a travelling wobble of twist-wrapped sweets.',
  find: {
    en: ['wobbling colorful candy row', 'jiggling striped sweets', 'wrapped bonbons', 'candy match hint', 'rocking candy line'],
    zh: ['摇晃的彩色糖果排', '条纹糖果', '一排糖果晃动', '消除提示', '扭结糖纸'],
  },
  events: ['combo', 'pickup.gem'],
  timing: 'once', duration: 1.9, center: [0, 0.68], extent: 3.5, extentMax: 6,
  kind: 'jolt', objects: ['sweets', 'wrappers'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of sweets in the row, rounded to a whole piece.' },
    size: { default: 0.8, min: 0.62, max: 1, about: 'Half span of one wrapped candy in effect units.' },
    spacing: { default: 2.08, min: 1.97, max: 2.4, about: 'Distance between centers in candy half spans.' },
    wobble: { default: 0.56, min: 0.18, max: 0.83, about: 'Rocking angle on either side in radians.' },
    tempo: { default: 1.85, min: 1.2, max: 2.65, about: 'Full swings per second before the row settles.' },
    lift: { default: 0.41, min: 0.12, max: 0.68, about: 'Height of the bob above the resting position in half spans.' },
    fan: { default: 0.41, min: 0.29, max: 0.51, about: 'Width of each fluted paper end relative to the wrap.' },
    bands: { default: 2.2, min: 1.2, max: 3.6, about: 'Number of colored stripes across each curved shell.' },
    sugar: { default: 5, min: 2, max: 10, about: 'Sugar glints released by each candy on its first bounce.' },
  },
  variants: {
    peppermint: { about: 'Three plump peppermint twists rock gently in broad stripes.', colors: ['#f32554', '#fff1d1', '#35be9e'], params: { size: 0.97, count: 3, bands: 1.4, tempo: 1.3, wobble: 0.32 } },
    sour: { about: 'Five small sour chews shake briskly and scatter extra sugar.', colors: ['#abe136', '#fd547a', '#ffbd25'], params: { count: 5, size: 0.68, tempo: 2.48, sugar: 9, wobble: 0.8 } },
    taffy: { about: 'A slow wave lifts pastels with wide paper fans and narrow stripes.', colors: ['#fa7dba', '#8095ef', '#54e2de'], params: { lift: 0.64, fan: 0.48, bands: 3.3, spacing: 2.32, tempo: 1.25 }, speed: 0.84 },
  },
  build, reduced: build,
});
