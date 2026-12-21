import { defineEffect, ease } from '../../core/index.ts';
import { stairSpill } from '../../shapes/stair-spill.ts';

export default defineEffect({
  id: 'light.stair-spill', title: 'Light spilling down stairs', category: 'light',
  use: 'Place at the middle of a stairway when a door opens above it and light pours down to the landing.',
  find: {
    en: ['green light spilling down stairs', 'light pouring down a staircase', 'doorway light washing over steps', 'descending stairwell glow'],
    zh: ['绿光沿楼梯倾泻而下', '门缝透光照亮台阶', '楼梯间流动的光带'],
  },
  events: ['scene.change', 'checkpoint'], timing: 'once', duration: 2.6,
  extent: 2.5, extentMax: 2.5, elemental: true, kind: 'glow', objects: ['stairs'],
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Number of steps between the doorway and landing.' },
    run: { default: 0.68, min: 0.32, max: 0.8, about: 'Horizontal run of the flight in scene radii.' },
    tread: { default: 0.46, min: 0.32, max: 0.64, about: 'Share of each step seen from above rather than in front.' },
    gap: { default: 0.11, min: 0.05, max: 0.19, about: 'Half-width of the opening at the head of the stairs.' },
    spread: { default: 0.37, min: 0.16, max: 0.46, about: 'Extra half-width of the beam as it reaches the bottom.' },
    travel: { default: 0.44, min: 0.23, max: 0.56, about: 'Fraction of the play taken to flood the flight.' },
    feather: { default: 0.1, min: 0.035, max: 0.17, about: 'Width of the penumbra on either side of the light.' },
  },
  variants: {
    green: { about: 'A wide green wash pours from a cellar door and spreads across the landing.', colors: ['#31e672', '#0c6550', '#a1ff72', '#eaffd2'], params: { spread: 0.45, gap: 0.15, travel: 0.49 } },
    moonbeam: { about: 'A narrow blue shaft crosses a steep flight of shallow treads.', colors: ['#69bfff', '#373687', '#92ebff'], params: { count: 9, tread: 0.34, run: 0.4, spread: 0.18, gap: 0.06 } },
    sunrise: { about: 'A warm fan of light quickly fills four broad steps.', colors: ['#ffad43', '#992f37', '#ffe486'], params: { count: 4, travel: 0.25, tread: 0.61, run: 0.78, feather: 0.16 } },
  },
  build(fx) {
    const { count, run, tread, gap, spread, travel, feather } = fx.p as Record<'count' | 'run' | 'tread' | 'gap' | 'spread' | 'travel' | 'feather', number>;
    const phase = fx.rand.angle();
    const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));
    const size = (u: number) => 2.5 * Math.sqrt(fx.intensity) * smooth(Math.min(u / 0.11, (0.935 - u) / 0.16));
    const p = {
      count: Math.round(count), run, tread, gap, spread, feather,
      phase: (u: number) => phase + (fx.reduced ? 0 : 5 * u),
      reach: (u: number) => fx.reduced ? 1.15 : 0.035 + 1.17 * smooth((u - 0.05) / travel),
      opening: (u: number) => smooth(Math.min(u / 0.21, (0.9 - u) / 0.26)),
    };
    fx.shape(stairSpill, { name: 'stairs', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, part: 0 } });
    fx.shape(stairSpill, { name: 'spill', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.34, p: { ...p, part: 1 } });
    fx.shape(stairSpill, { name: 'bounce', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22, p: { ...p, part: 1.75 } });
    fx.shape(stairSpill, { name: 'reflections', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.64, p: { ...p, part: 2 } });
    fx.shape(stairSpill, { name: 'doorlight', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.58, p: { ...p, part: 3 } });
    fx.sound('chime', { at: 0.12, pitch: 0.8, volume: 0.22 });
  },
});
