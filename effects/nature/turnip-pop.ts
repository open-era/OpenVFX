import { defineEffect, ease, keys } from '../../core/index.ts';
import { turnipFurrow, turnipRoot, turnipTops } from '../../shapes/turnip-pop.ts';

export default defineEffect({
  id: 'nature.turnip-pop', category: 'nature', title: 'Turnips popping through dusty soil',
  use: 'Play at the middle of a garden row when ripe root vegetables break through the dirt for harvest.',
  find: {
    en: ['turnips popping through dusty soil', 'turnip harvest', 'pull root vegetables out of dirt', 'radishes bursting from the ground', 'uproot crops with dust'],
    zh: ['芜菁破土而出', '拔萝卜扬起尘土', '收获根茎蔬菜', '萝卜从土里蹦出来'],
  },
  events: ['pickup.item'], kind: 'growth', objects: ['bulbs', 'leaves'],
  timing: 'once', duration: 1.5, extent: 2.15, extentMax: 2.9, center: [0, 0.95],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of roots pulled from the row.' },
    spacing: { default: 1.23, min: 1.04, max: 1.6, about: 'Distance between planting holes.' },
    radius: { default: 0.49, min: 0.35, max: 0.61, about: 'Half width of a ripe bulb.' },
    height: { default: 1.5, min: 1.12, max: 2.04, about: 'Height of the first pull above the soil.' },
    fan: { default: 0.95, min: 0.56, max: 1.27, about: 'Angle in radians that the outer leaves open.' },
    stagger: { default: 0.13, min: 0.04, max: 0.2, about: 'Seconds between neighbouring pops.' },
    dust: { default: 16, min: 6, max: 30, about: 'Dust puffs pushed out of each hole.' },
    throw: { default: 1.45, min: 0.7, max: 2.2, about: 'Outward speed of the soil clods.' },
  },
  variants: {
    prize: { about: 'One oversized turnip pulls free with a slow plume of dust.', speed: 0.84, params: { count: 1, radius: 0.61, height: 1.9, dust: 26 } },
    radishes: { about: 'Two little red radishes snap up together.', speed: 1.3, params: { count: 2, radius: 0.36, stagger: 0.05, fan: 0.61 }, parts: { bulbs: { colors: ['#ed3858', '#ae214a', '#fff5da'] }, leaves: { colors: '#72bb36' } } },
    farmRow: { about: 'Purple shoulders and leafy green crowns rise in sequence from dry brown soil.', params: { stagger: 0.2, fan: 1.08, height: 1.28 }, parts: { bulbs: { colors: { primary: '#b469a8', core: '#fff4d6', secondary: '#714275' } }, leaves: { colors: '#76b948' }, soil: { colors: '#92502d' }, dust: { colors: '#dca76f' }, clods: { colors: '#95522e' } } },
  },
  build(fx) {
    const { count, spacing, radius, height, fan, stagger, dust, throw: toss } = fx.p as Record<'count' | 'spacing' | 'radius' | 'height' | 'fan' | 'stagger' | 'dust' | 'throw', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const vigor = Math.sqrt(fx.intensity);
    const fluff = vigor * (1 - fx.look.solid * 0.24);
    const push = calm ? 0.52 : 1;
    for (let i = 0; i < n; i++) {
      const slot = i - (n - 1) / 2;
      const x = slot * spacing;
      const at = i * stagger;
      const dur = 1.02;
      const size = radius * 2 * (1 - 0.12 * Math.abs(slot)) * (0.97 + 0.06 * fx.rand.next());
      const peak = height * (1 - 0.2 * Math.abs(slot)) * (calm ? 0.68 : 1);
      const lean = -0.19 * slot + 0.16 * (fx.rand.next() - 0.5);
      const grow = keys([0, 0.68], [0.12, 0.88], [0.31, 1.04], [0.48, 1], [0.72, 1], [0.96, 0], [1, 0]);
      const lift = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u - 0.075) / (calm ? 0.48 : 0.32))));
      const y = (u: number) => -0.46 * size + (peak + 0.46 * size) * lift(u)
        - push * peak * 0.32 * ease.outCubic(Math.max(0, (u - 0.42) / 0.58));
      const pos = (u: number) => [x + slot * 0.09 * lift(u), y(u)] as const;
      const cut = (u: number) => -y(u) / Math.max(0.01, grow(u) * size);
      const rot = (u: number) => push * (lean * lift(u) + 0.11 * Math.sin(u * 14) * (1 - u));
      const mound = keys([0, 0], [0.11, 0.9], [0.21, 1], [0.51, 0.87], [0.88, 0], [1, 0]);
      fx.shape(turnipFurrow, {
        name: 'soil', at, dur, space: 'ground', pos: [x, 0],
        size: [u => 0.76 * size * mound(u), u => 0.36 * size * mound(u)],
        color: 'secondary', color2: 'accent', color3: 'dark', p: { split: lift },
      });
      fx.field({
        name: 'dust', at: at + 0.085, count: dust * fx.intensity, sprite: 'puff',
        from3d: { shape: 'box', at: [x, 0.07, 0], w: 0.87 * size, h: 0.12, d: 0.48 * size },
        emit: 0.12, life: [0.4, 0.82], dir: Math.PI / 2, spread: 3, tilt: 0.35 * Math.sin(i * 4 + 1),
        speed: [0.85 * push, 2.55 * push], gravity: -0.36, drag: 2.65, flow: { strength: 0.18, z: 0.42 },
        size: [0.12 * fluff, 0.29 * fluff], sizeOver: keys([0, 0.32], [0.28, 1], [0.58, 0.83], [1, 0]),
        color: ['secondary', 'accent', 'core'], alphaOver: u => 0.78 * (1 - u * u), glow: 0,
      });
      fx.shape(turnipTops, {
        name: 'leaves', at, dur, pos, rot, size: u => size * grow(u),
        color: 'accent', color2: 'secondary', color3: 'core',
        p: { cut, fan: u => fan * (0.5 + 0.5 * lift(u) + 0.17 * Math.sin(15 * u) * (1 - u) * push) },
      });
      fx.shape(turnipRoot, {
        name: 'bulbs', at, dur, pos, rot, size: u => size * grow(u),
        color: 'core', color2: 'primary', color3: 'secondary', p: { cut, bend: fx.rand.next() * 0.22 - 0.11 },
      });
      fx.mesh({
        name: 'clods', at: at + 0.12, dur: 0.56, geometry: 'chunks', count: Math.round(7 * fx.intensity),
        pos: [x, 0, 0.07], radius: 0.32 * size, size: u => 0.096 * vigor * (1 - u ** 3),
        speed: toss * push, lift: 2.2 * push, gravity: 9 * push, drag: 0.6, spin: 8 * push, variation: 0.34,
        color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
      });
      fx.sound('pop', { at: at + 0.115, volume: 0.53, pitch: 0.88 + i * 0.11 });
    }
    fx.feel({ shake: 0.06 });
  },
});
