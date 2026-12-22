import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { wallEnamel } from '../../shapes/wall-paint-gloss.ts';

const duration = 3.2;

export default defineEffect({
  id: 'ambient.wall-paint-gloss',
  title: 'Wall paint dries glossy',
  category: 'ambient',
  use: 'Centre on a freshly rolled section of wall as the paint sets and begins to reflect the light from a window.',
  find: {
    en: ['drying wall paint turns glossy', 'matte paint dries to a gloss', 'enamel curing on a wall', 'roller marks smooth into a shiny finish', 'window reflected in fresh paint'],
    zh: ['墙漆干后变亮', '油漆干燥后出现光泽', '墙面滚涂', '亮光漆固化', '漆面映出窗光'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 1.8, extentMax: 2.4,
  kind: 'creep', objects: [],
  params: {
    radius: { default: 1.8, min: 1.1, max: 2.4, about: 'Half-size of the painted area including the bottom runs.' },
    breadth: { default: 0.8, min: 0.48, max: 0.91, about: 'Width of the swatch relative to the brush height.' },
    passes: { default: 4, min: 2, max: 7, about: 'Number of overlapping vertical roller strokes.' },
    nap: { default: 1, min: 0.25, max: 1.6, about: 'Texture left by the roller before the paint levels out.' },
    runs: { default: 0.22, min: 0.08, max: 0.32, about: 'Length of the beads of paint hanging from the lower edge.' },
    drying: { default: 1.65, min: 0.85, max: 2.12, about: 'Seconds for the gloss to reach the lower right corner.' },
    shine: { default: 1, min: 0.45, max: 1.45, about: 'Width of the slanting bands of reflected light.' },
    tilt: { default: 0.31, min: -0.44, max: 0.62, about: 'Slant of the window reflection across the finished paint.' },
  },
  variants: {
    lacquer: { about: 'A deep red lacquer sets quickly with a wide gleam across the smooth coat.',
      colors: ['#c53037', '#571329', '#ff8262', '#fff3d7'], params: { nap: 0.36, drying: 1, shine: 1.4, tilt: -0.37 } },
    sample: { about: 'Two short narrow passes leave a small blue colour sample with little runoff.',
      colors: ['#4273c5', '#143464', '#78cdeb', '#eaffff'], params: { radius: 1.32, breadth: 0.51, passes: 2, runs: 0.09 } },
    heavyCoat: { about: 'A loaded roller leaves long runs and coarse tracks that take time to level.',
      params: { breadth: 0.91, passes: 6, runs: 0.32, nap: 1.57, drying: 2.1, tilt: 0.56, shine: 0.68 } },
    varnish: { about: 'A warm amber varnish cures quickly, its fine layers leveling into a narrow, mirror-sharp window reflection.',
      colors: ['#c98a2e', '#5a3210', '#ffe0a0', '#fffdf2'],
      params: { nap: 0.6, runs: 0.08, drying: 0.9, shine: 0.45, passes: 7, tilt: 0.23 },
      parts: { window: { brightness: 1.2, saturation: 1.15 } } },
    deepVarnish: { about: 'Successive coats of dark amber varnish build into a broad, deep lacquered-tray reflection.',
      colors: ['#834417', '#241004', '#ffcf7c', '#fff6e2'],
      params: { radius: 2.1, breadth: 0.91, passes: 7, nap: 0.25, runs: 0.08, drying: 1.85, shine: 0.64, tilt: 0.34 },
      parts: { sheen: { brightness: 1.25, saturation: 1.15 }, window: { brightness: 1.5, saturation: 1.4 } } },
  },
  build(fx) {
    const { radius, breadth, passes, nap, runs, drying, shine, tilt } = fx.p as Record<
      'radius' | 'breadth' | 'passes' | 'nap' | 'runs' | 'drying' | 'shine' | 'tilt', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * (1 - ease.smooth(clamp01((u - 0.81) / 0.18)));
    const cure = (u: number) => clamp01((u * duration - 0.24) / drying);
    const face = { breadth, passes: Math.round(passes), nap, runs, shine, tilt, cure, offset: fx.rand.next() * 12 };
    const common = { dur: duration, size, glow: 0, facing: 'upright' as const };
    // Layered upright enamel coat for solid paint slab depth, with raised sheen and window reflection parallax.
    for (const z of [-0.105, -0.07, -0.035, 0]) {
      fx.shape(wallEnamel, { ...common, name: 'paint', pos: [0, 0, z],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...face, layer: 0 } });
    }
    fx.shape(wallEnamel, { ...common, name: 'sheen', pos: [0, 0, 0.04],
      color: 'accent', color2: 'primary', color3: 'core',
      p: { ...face, layer: 1 } });
    fx.shape(wallEnamel, { ...common, name: 'window', pos: [0, 0, 0.11],
      color: 'core', color2: 'accent', color3: 'primary',
      glow: fx.look.solid > 0 ? 0 : 0.62, p: { ...face, layer: 2 } });
    fx.sound('hit', { at: 0.24 + drying, volume: 0.06 });
  },
});
