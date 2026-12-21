import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { porterCast, porterLips, porterSetts } from '../../shapes/porter-crossing.ts';

export default defineEffect({
  id: 'shadow.porter-crossing',
  title: 'Porter shadow crossing cobblestones',
  category: 'shadow',
  use: 'Place at the centre of a lit patch of street to suggest a laden porter walking past out of view.',
  find: {
    en: ['porter shadow moving across cobblestones', 'walking luggage carrier shadow', 'passing silhouette on cobbled street', 'pack and suitcase shadow'],
    zh: ['挑夫的影子走过石板路', '搬运工投影', '提着行李的过客剪影', '鹅卵石街道上的人影'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.8, extent: 2.4, extentMax: 3.2,
  kind: 'shadow', objects: ['cobbles', 'glints'],
  params: {
    radius: { default: 2.4, min: 1.75, max: 3.2, about: 'Radius of the illuminated street in ground units.' },
    rows: { default: 5.25, min: 3.6, max: 7.8, about: 'Courses of paving stones per radius.' },
    joint: { default: 0.015, min: 0.005, max: 0.085, about: 'Mortar gap as a fraction of the course height.' },
    polish: { default: 0.92, min: 0.45, max: 1.65, about: 'Breadth of reflections on the stone lips.' },
    steps: { default: 5, min: 4, max: 7, about: 'Footfalls during the crossing.' },
    stride: { default: 1, min: 0.65, max: 1.24, about: 'Separation of the boots in mid-stride.' },
    reach: { default: 1, min: 0.8, max: 1.14, about: 'Ground projection length from boots to cap.' },
    slant: { default: -0.13, min: -0.36, max: 0.16, about: 'Sideways displacement per unit of height cast by the lamp.' },
    load: { default: 1, min: 0.75, max: 1.28, about: 'Size of the pack, bedroll and hand case.' },
  },
  variants: {
    nightWatch: { about: 'Cool rain makes the crowded paving shine under a high lamp.', colors: ['#79bacd', '#4a628d', '#cdefff'], params: { rows: 7, polish: 1.6, reach: 0.84 } },
    heavyLuggage: { about: 'A slow trudge with a tall load and short, frequent steps.', speed: 0.76, params: { load: 1.27, steps: 7, stride: 0.75, slant: -0.24 } },
    sundown: { about: 'A low sun casts a long diagonal shadow over broad, warm setts.', colors: ['#edab60', '#ac5d45', '#ffe39a'], params: { rows: 3.8, slant: -0.35, reach: 1.12, polish: 0.55 } },
  },
  build(fx) {
    const { radius, rows, joint, polish, steps, stride, reach, slant, load } = fx.p as Record<
      'radius' | 'rows' | 'joint' | 'polish' | 'steps' | 'stride' | 'reach' | 'slant' | 'load', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0.1, 12);
    const calm = fx.reduced;
    const open = (u: number) => ease.outCubic(clamp01(Math.min(u / 0.18, (0.955 - u) / 0.22)));
    const pavement = { rows, joint, seed, open };
    const ground = { space: 'ground' as const, dur: fx.duration, size, glow: 0,
      alpha: (u: number) => clamp01(Math.min(u / 0.06, (0.96 - u) / 0.08)) };
    fx.shape(porterSetts, {
      ...ground, name: 'cobbles', color: 'primary', color2: 'secondary', color3: 'accent', p: pavement,
    });
    fx.shape(porterLips, {
      ...ground, name: 'glints', color: 'accent', color2: 'core', color3: 'primary', p: { ...pavement, polish },
    });
    const count = Math.round(steps);
    const pass = (u: number) => (u - 0.49) * (calm ? 0.45 : 2.38) - 0.065;
    const phase = (u: number) => Math.PI * (calm ? 0.35 + u * 0.23 : u * count);
    fx.shape(porterCast, {
      ...ground, name: 'shadow', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...pavement, pass, phase, stride, reach, slant, load, softness: 1 },
    });
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      fx.sound('hit', { at: u * fx.duration, volume: 0.055 + 0.06 * Math.sin(Math.PI * u), pitch: i % 2 ? 0.62 : 0.54 });
    }
  },
});
