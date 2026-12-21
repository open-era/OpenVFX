import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { frostLantern, rimeStar, winterWick } from '../../shapes/ice-lantern-snow-burst.ts';

export default defineEffect({
  id: 'ice.lantern-snow-burst',
  title: 'Lantern snow burst',
  category: 'ice',
  use: 'Place at the wick of a flickering lantern when a cold flash sends a single burst of snow out around it.',
  find: {
    en: ['snow burst around flickering lantern', 'snowflakes exploding from a lamp', 'winter lantern flare', 'frost puff around a sputtering flame'],
    zh: ['闪烁的提灯周围雪花迸发', '灯笼冷光爆雪', '提灯火光摇曳', '雪晶四散'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.45,
  extent: 2.12, extentMax: 2.82,
  kind: 'spray', objects: ['lantern'],
  params: {
    lamp: { default: 1.04, min: 0.75, max: 1.28, about: 'Size of the lantern and its flame.' },
    pane: { default: 0.37, min: 0.31, max: 0.46, about: 'Width of the tapered glass housing relative to the lamp.' },
    flicker: { default: 0.76, min: 0.18, max: 1, about: 'Depth of the uneven dips in the wick and window light.' },
    count: { default: 54, min: 20, max: 92, about: 'Number of flecks of loose powder in the burst.' },
    reach: { default: 1.65, min: 1.19, max: 2.23, about: 'Distance the outer frost crystals travel from the glass.' },
    flake: { default: 0.284, min: 0.2, max: 0.36, about: 'Half-width of the largest branching snowflakes.' },
    speed: { default: 1, min: 0.77, max: 1.4, about: 'Speed of the outward rush before the snow hangs in the air.' },
    fall: { default: 2.25, min: 0.55, max: 3.4, about: 'Downward acceleration of the loose powder.' },
  },
  variants: {
    candle: { about: 'A large, warm lamp sheds a few fine flakes close to the glass.', params: { lamp: 1.24, reach: 1.22, count: 23, flake: 0.2 }, parts: { wick: { colors: '#ffb034' }, lantern: { colors: ['#ff9344', '#653355', '#ffe3ae'] } } },
    whiteout: { about: 'A fast blast of heavy snow sweeps past a small lantern.', params: { lamp: 0.79, reach: 2.15, speed: 1.34, count: 90, flake: 0.29 }, colors: ['#8ce5ff', '#354894', '#c1f5ff'] },
    hush: { about: 'Violet crystals open slowly around a nearly steady flame without loose powder.', params: { speed: 0.78, flicker: 0.2, flake: 0.28 }, parts: { powder: { off: true } }, colors: ['#ceb1ff', '#6854b6', '#ffadc2'] },
  },
  build(fx) {
    const { lamp, pane, flicker, count, reach, flake, speed, fall } = fx.p as Record<
      'lamp' | 'pane' | 'flicker' | 'count' | 'reach' | 'flake' | 'speed' | 'fall', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const calm = fx.reduced;
    const flame = keys([0, 0.87], [0.065, 0.24], [0.143, 1.25], [0.22, 0.62], [0.32, 1.02],
      [0.465, 0.48], [0.515, 0.94], [0.66, 0.72], [0.75, 1], [1, 0.48]);
    const fire = (u: number) => 0.91 + (flame(u) - 0.91) * flicker * (calm ? 0.28 : 1);
    const open = keys([0, 0.72], [0.09, 1], [0.68, 1], [0.78, 0.89], [0.89, 0.42], [0.963, 0], [1, 0]);
    const size = (u: number) => lamp * k * open(u);
    const launch = 0.16;
    const radius = reach * k * (calm ? 0.73 : 1);
    const grain = flake * k / Math.sqrt(fx.look.chunk);
    const rate = speed * (calm ? 0.68 : 1);
    const from = { shape: 'ring' as const, r: lamp * k * 0.27 };

    fx.sprites({
      name: 'powder', sprite: 'mote', at: launch, emit: 0.085, from, count: count * fx.intensity,
      life: [0.58, 1.05], speed: [radius * rate * 1.5, radius * rate * 3.52], drag: 4 * rate, gravity: fall * k,
      size: [grain * 0.135, grain * 0.286], color: ['core', 'core', 'primary', 'accent'], glow: 0.34,
      sizeOver: keys([0, 0.32], [0.12, 1], [0.63, 0.87], [1, 0]),
    });
    // The six-pointed facets form the expanding edge of the flash. Loose snow drifts independently.
    for (let i = 0; i < 9; i++) {
      const angle = phase + (i + fx.rand.range(-0.19, 0.19)) * TAU / 9;
      const reachAt = radius * fx.rand.range(0.68, 1.02);
      const turn = fx.rand.range(-0.28, 0.28) * (calm ? 0.15 : 1);
      const outer = flake * k * fx.rand.range(0.68, 1.16);
      const bloom = keys([0, 0], [0.14, 1], [0.58, 0.9], [0.77, 0.64], [1, 0]);
      fx.shape(rimeStar, {
        name: 'crystals', at: launch + fx.rand.range(0, 0.065), dur: fx.rand.range(0.73, 1.12),
        pos: u => {
          const r = reachAt * (0.19 + 0.81 * ease.outCubic(Math.min(1, u * rate * 1.65)));
          const a = angle + turn * u;
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        size: u => outer * bloom(u), rot: u => angle + turn * u * 5,
        color: i % 3 === 0 ? 'accent' : 'primary', color2: 'core', glow: 0.33,
      });
    }
    fx.shape(frostLantern, {
      name: 'lantern', dur: 1.33, size, color: 'secondary', color2: 'primary', color3: 'core',
      p: { pane, fire }, glow: 0.04,
    });
    fx.shape(winterWick, {
      name: 'wick', dur: 1.33, size, color: 'accent', color2: 'core', glow: 0.55,
      p: { fire, lean: u => (calm ? 0.08 : 0.36) * Math.sin(phase + 19 * u) },
    });
    const flare = keys([0, 0], [0.22, 1], [0.53, 0.54], [1, 0]);
    const flash = (u: number) => lamp * k * flare(u) * (calm ? 0.36 : 1);
    fx.shape(glow, {
      name: 'coldFlash', at: launch - 0.04, dur: 0.23, size: u => 1.24 * flash(u),
      color: 'primary', color2: 'core', alpha: fx.look.edge > 0.2 ? 0.62 : 0.16, glow: 0.82,
    });
    fx.shape(burst, {
      name: 'coldFlash', at: launch - 0.04, dur: 0.2, size: flash, rot: phase,
      color: 'primary', color2: 'core', glow: 0.78, p: { spikes: 6, inner: 0.18, sharp: 3, jitter: 0.12 },
    });
    fx.sound('hit', { at: launch, volume: 0.32 });
  },
});
