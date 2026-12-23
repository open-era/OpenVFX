import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { milkSpiral } from '../../shapes/milk-spiral.ts';

function build(fx: Fx) {
  const { radius, turns, channel, rim, stir, bubbles, rotation } = fx.p as Record<
    'radius' | 'turns' | 'channel' | 'rim' | 'stir' | 'bubbles' | 'rotation', number>;
  const phase = TAU * fx.rand.next();
  const angle = TAU * fx.rand.next();
  const size = radius * Math.sqrt(fx.intensity);
  const smooth = (v: number) => ease.smooth(clamp01(v));
  const pool = (u: number) => size * ease.outCubic(clamp01(u / 0.23)) * (1 - smooth((u - 0.71) / 0.26));
  const turn = (u: number) => angle + rotation * (fx.reduced ? 0.08 : 1) * ease.out(u);
  const shape = {
    space: 'ground', size: pool, glow: 0,
    p: {
      phase, angle: turn, bank: rim, sweep: TAU * turns,
      head: (u: number) => smooth((u * fx.duration - 0.21) / stir),
      gap: (u: number) => (channel + 0.06) * smooth((u - 0.07) / 0.25) - 0.06,
    },
  } as const;
  fx.shape(milkSpiral, { ...shape, name: 'milk', color: 'core', color2: 'primary', color3: 'secondary' });
  fx.shape(milkSpiral, { ...shape, name: 'meniscus', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...shape.p, lip: 1 } });

  // Air collects in little groups on the outer shoulder of the moving pool.
  const count = Math.min(14, Math.max(2, Math.round(bubbles * Math.sqrt(fx.intensity))));
  for (let i = 0; i < count; i++) {
    const a = phase + Math.floor(i / 3) * 2.4 + (i % 3) * 0.108 + 0.04 * fx.rand.next();
    const d = 0.825 + 0.037 * fx.rand.next();
    const bead = (i % 3 === 0 ? 0.067 : 0.033) * (0.78 + 0.5 * fx.rand.next());
    const born = 0.08 + 0.24 * fx.rand.next();
    const burst = 0.56 + 0.29 * fx.rand.next();
    fx.shape(ring, {
      name: 'froth', space: 'ground', color: 'secondary', color2: 'core', glow: 0,
      pos: u => {
        const az = a + turn(u) + (fx.reduced ? 0 : u * 0.38);
        return [pool(u) * d * Math.cos(az), pool(u) * d * Math.sin(az)];
      },
      size: u => 1.36 * bead * pool(u) * smooth((u - born) / 0.12) * (1 - smooth((u - burst) / 0.11)),
      p: { radius: 0.46, width: 0.28, bloom: 0 },
    });
  }
  fx.sound('whoosh', { at: 0.18, pitch: 0.75, volume: 0.24 });
  fx.sound('pop', { at: 0.21 + stir, pitch: 1.43, volume: 0.19 });
}

export default defineEffect({
  id: 'liquid.clear-milk-swirl', title: 'Clear swirl in milk', category: 'liquid',
  use: 'Place on a milky pool to reveal the surface below through a widening spiral of clear liquid.',
  find: {
    en: ['clear swirl in milk', 'transparent spiral in opaque milk', 'stir a clear path through cream', 'milky vortex reveal'],
    zh: ['牛奶中的透明漩涡', '搅开奶液露出底部', '乳白液体中的清澈螺旋', '奶油旋涡'],
  },
  events: ['water.splash'], kind: 'vortex', objects: [],
  timing: 'once', duration: 2.15, extent: 1.8, extentMax: 2.5,
  params: {
    radius: { default: 1.7, min: 1, max: 2.35, about: 'Half-size of the milk patch in world units.' },
    turns: { default: 1.36, min: 0.95, max: 1.77, about: 'Number of windings in the transparent track.' },
    channel: { default: 0.105, min: 0.057, max: 0.15, about: 'Half-width of the clear channel relative to the pool radius.' },
    rim: { default: 0.052, min: 0.029, max: 0.082, about: 'Thickness of the raised liquid banks.' },
    stir: { default: 1, min: 0.65, max: 1.32, about: 'Seconds for the clear tip to reach the outer turn.' },
    bubbles: { default: 9, min: 3, max: 14, about: 'Number of air bubbles riding the edge of the milk.' },
    rotation: { default: 1.32, min: 0.28, max: 2.6, about: 'Angle in radians the whole pool turns as it opens.' },
  },
  variants: {
    fineStir: { about: 'A thin, tightly wound trail in a small cup of milk.', params: { radius: 1.18, turns: 1.73, channel: 0.065, rim: 0.034, bubbles: 5 } },
    whisked: { about: 'A brisk whisk opens a wide curl surrounded by froth.', speed: 1.25, params: { channel: 0.148, turns: 1.08, rotation: 2.5, stir: 0.7, bubbles: 14 } },
    oatCream: { about: 'A slow stir in warm oat cream with a thick caramel lip.', colors: ['#e3b881', '#925234', '#fff3d9'], speed: 0.83, params: { radius: 2, rotation: 0.45, rim: 0.075, stir: 1.28 } },
    slowBeige: { about: 'A slow, plain beige liquid swirl that turns gently with slim soft banks.', colors: ['#b59468', '#f2e6cf', '#dcc49a'], speed: 0.5, params: { radius: 2.15, turns: 0.95, channel: 0.057, rim: 0.045, stir: 1.32, bubbles: 4, rotation: 0.3 } },
    butterClumps: {
      about: 'Golden butter clumps surfacing in a slow, creamy swirl of milk.',
      speed: 0.88,
      params: { radius: 1.9, turns: 1.18, channel: 0.12, rim: 0.064, stir: 1.18, bubbles: 14, rotation: 0.85 },
      parts: {
        milk: { colors: ['#fffaf0', '#f4e6cc', '#ffffff'] },
        meniscus: { colors: ['#fff2d2', '#e8c98f', '#fffdf6'] },
        froth: { colors: ['#ffc22e', '#d98712', '#fff0a8'], size: 2.5, sprite: 'disc' },
      },
    },
    moltenGlass: {
      about: 'Creamy pale veins turn slowly through glowing amber molten glass.',
      speed: 0.72,
      params: { radius: 2, turns: 1.26, channel: 0.128, rim: 0.078, stir: 1.24, bubbles: 8, rotation: 0.7 },
      parts: {
        milk: { colors: ['#b63f05', '#fff3d6', '#ffb532'] },
        meniscus: { colors: ['#fff6dc', '#ffb848', '#ffffff'] },
        froth: { colors: ['#ffd98a', '#fff9ea'], size: 1.7 },
      },
    },
  },
  build, reduced: build,
});
