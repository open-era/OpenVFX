import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { emberSnow } from '../../shapes/ember-snow.ts';
import { glow } from '../../shapes/basic.ts';

type Param = 'width' | 'bank' | 'count' | 'rise' | 'sway' | 'emberSize' | 'snowfall' | 'flakeSize';

export default defineEffect({
  id: 'ambient.embers-over-snow',
  title: 'Embers floating upward over snow',
  category: 'ambient',
  use: 'Place at ground level in a winter camp to lift hot cinders past falling flakes above a drift of snow.',
  find: {
    en: ['embers floating upward over snow', 'rising sparks above a snowbank', 'winter campfire cinders', 'embers in falling snow'],
    zh: ['雪地上升起的火星', '积雪上方飘起的余烬', '雪中篝火', '火星与落雪'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 4, release: 0.8,
  kind: 'motes', objects: ['snowbank'],
  center: [0, 1.18], extent: 2.05, extentMax: 2.85,
  params: {
    width: { default: 1.85, min: 1.15, max: 2.5, about: 'Half span of the snowy clearing and the air above it.' },
    bank: { default: 0.69, min: 0.38, max: 0.96, about: 'Depth of the drift from its back ridge to the front lip.' },
    count: { default: 19, min: 8, max: 36, about: 'Burning fragments lifted per second, each shedding finer sparks.' },
    rise: { default: 2.7, min: 1.75, max: 3.45, about: 'Buoyancy of the hot cinders in units per second squared.' },
    sway: { default: 0.19, min: 0.04, max: 0.34, about: 'Strength of the crossing eddies in the updraft.' },
    emberSize: { default: 0.073, min: 0.05, max: 0.105, about: 'Half width of the largest tumbling embers.' },
    snowfall: { default: 13, min: 4, max: 26, about: 'Number of cool flakes falling through the updraft per second.' },
    flakeSize: { default: 0.057, min: 0.035, max: 0.085, about: 'Radius of the closest snowflakes.' },
  },
  variants: {
    lastCoals: { about: 'A few broad coals drift lazily above a narrow patch of snow.',
      params: { width: 1.22, count: 8, rise: 1.78, emberSize: 0.1, snowfall: 6 }, speed: 0.75 },
    squall: { about: 'Thick flurries swirl through a wide bank of windblown powder.',
      params: { snowfall: 26, flakeSize: 0.083, sway: 0.34, width: 2.36, bank: 0.91, count: 13 } },
    firestorm: { about: 'A dense shower of copper sparks rises high out of a shallow drift.',
      params: { rise: 3.35, count: 35, bank: 0.44, snowfall: 5, emberSize: 0.061 },
      parts: { embers: { colors: ['#ff742b', '#cb3616', '#ffcd65'] }, sparks: { colors: '#ffad36' } } },
  },
  build(fx) {
    const { width, bank, count, rise, sway, emberSize, snowfall, flakeSize } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.next() * TAU;
    const offset = (fx.rand.next() - 0.5) * width * 0.28;
    const pace = calm ? 0.5 : 1;
    const curl = sway * (calm ? 0.28 : 1);
    const close = { size: keys([0, 1], [0.21, 0.63], [0.46, 0]) };
    fx.shape(emberSnow, {
      name: 'snowbank', space: 'ground', size: [width, bank], color: 'core', color2: 'accent', color3: 'secondary',
      p: { ripple: 0.86 + 0.26 * fx.rand.next(), glint: calm ? 0.45 : 1 },
      close: { size: keys([0, 1], [0.2, 0.93], [0.79, 0]) },
    });
    if (!flat) {
      fx.shape(glow, {
        name: 'embers', space: 'ground', pos: [offset, 0], size: [width * 0.58, bank * 0.57],
        color: 'gold', color2: 'accent', glow: 0.48,
        alpha: u => 0.38 + (calm ? 0.02 : 0.09) * Math.sin(phase + TAU * 3 * u), close,
      });
    }
    // Stagger the sources in depth, so the two outer pockets pass behind the nearer pair on a turn.
    for (let i = 0; i < 4; i++) {
      const lane = (i - 1.5) / 2;
      const x = lane * width * 0.77 + offset;
      const z = bank * (i % 2 === 0 ? -0.41 : 0.41);
      fx.sprites({
        name: 'snowfall', sprite: 'mote', rate: snowfall * fx.intensity * pace / 4, life: [1.68 / pace, 2 / pace],
        from: { shape: 'box', w: width * 0.41, h: 0.43, at: [lane * width * 0.82, 2.7] },
        flight: { from3d: { shape: 'sphere', r: width * 0.2, at: [lane * width * 0.82, 2.7, -z] }, flowZ: curl },
        speed: [0.02, 0.14 * pace], gravity: 2.6 * pace * pace, drag: 1.36 * pace,
        wobble: { amp: curl * 0.54, freq: 0.69 * pace },
        size: [flakeSize * 0.52, flakeSize * (flat ? 0.9 : 1.53)], color: ['core', 'core', 'primary'],
        alphaOver: fade(0.16, 0.19), glow: 0.12, close,
      });
      const flight = {
        from: { shape: 'box' as const, at: [x, 0.13] as const, w: width * 0.36, h: 0.18 },
        flight: { from3d: { shape: 'sphere' as const, at: [x, 0.18, z] as const, r: width * 0.15 }, flowZ: curl },
        speed: [0.05 * pace, 0.19 * pace] as const, gravity: -rise * pace * pace, drag: 1.4 * pace,
        wobble: { amp: curl, freq: (0.73 + fx.rand.next() * 0.37) * pace }, close,
      };
      const r = emberSize * (fx.look.theme.pixel > 0 ? 0.88 : flat ? 1.32 : 1.57);
      fx.sprites({
        ...flight, name: 'embers', sprite: 'shard', rate: count * fx.intensity * pace / 4, life: [1.55 / pace, 2 / pace],
        size: [r * 0.56, r], aspect: [1.15, 1.95], rot: [0, TAU], spin: [-3.4 * pace, 3.4 * pace],
        sizeOver: keys([0, 0.22], [0.19, 1], [0.44, 0.84], [0.6, 1], [0.87, 0.66], [1, 0]),
        alphaOver: fade(0.09, 0.2), color: ['gold', 'gold', 'primary', 'secondary'], glow: 0.54,
      });
      fx.sprites({
        ...flight, name: 'sparks', sprite: 'mote', rate: count * fx.intensity * pace * 1.55 / 4, life: [1.27 / pace, 2 / pace],
        size: [r * 0.39, r * (flat ? 0.68 : 1.46)], sizeOver: keys([0, 0.4], [0.23, 1], [0.76, 0.8], [1, 0]),
        alphaOver: fade(0.1, 0.22), color: ['accent', 'gold', 'primary'], glow: 0.95,
      });
    }
    fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.08 + 0.004 * snowfall });
  },
});
