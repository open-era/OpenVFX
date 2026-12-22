import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { streetDistance, streetFixtures, streetGlass, streetHalo, streetPan, streetPools } from '../../shapes/streetlamp-pan.ts';

type Controls = 'count' | 'travel' | 'radius' | 'height' | 'reach' | 'spread' | 'parallax';

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function shot(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, travel, radius, height, reach, spread, parallax } = fx.p as Record<Controls, number>;
    const seed = fx.rand.range(1, 40);
    const start = fx.rand.range(-0.22, 0.22);
    const k = Math.sqrt(fx.intensity);
    const open = (u: number) => smooth(u / 0.14) * smooth((0.973 - u) / 0.16);
    const side = (u: number) => 2 * smooth((u - 0.06) / 0.84) - 1;
    const truck = (u: number) => calm ? 0 : travel * side(u) * 0.5;
    const width = (u: number) => 3.7 * k * open(u);
    const depth = (u: number) => 2.55 * k * open(u);
    const size = [width, depth] as const;
    const row = {
      count: Math.round(count), travel: (u: number) => start + truck(u), seed, radius, height,
      shine: (u: number) => 0.66 + 0.34 * smooth(u / 0.23) * smooth((0.95 - u) / 0.19),
      focus: (u: number) => (calm ? 0.72 : 0.18) * side(u),
    };
    if (!calm) {
      fx.post(streetPan, { name: 'backdrop', fallback: 'none',
        p: { inset: u => 0.047 * travel * open(u), side: u => 0.86 * side(u) } });
    }
    fx.shape(streetDistance, { name: 'backdrop', size, color: 'secondary', color2: 'accent',
      p: { seed, travel: u => start + parallax * truck(u) }, glow: 0.38 });
    fx.shape(streetPools, { name: 'reflections', size, color: 'accent', color2: 'secondary',
      p: { ...row, spread }, glow: 0.44 });
    fx.shape(streetHalo, { name: 'halos', size, color: 'primary', color2: 'accent',
      p: { ...row, reach }, glow: 0.82 });
    fx.shape(streetFixtures, { name: 'lamps', size, color: 'secondary', color2: 'primary', color3: 'accent', p: row });
    fx.shape(streetGlass, { name: 'panes', size, color: 'primary', color2: 'accent', color3: 'core',
      p: row, glow: 0.54 });
    fx.sound('whoosh', { at: 0.24, pitch: 0.68, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'light.streetlamp-pan', title: 'Streetlamp pan', category: 'light',
  use: 'Centre on a night street for a tracking shot past glowing lamps and their reflections on wet paving.',
  find: {
    en: ['camera pan across glowing lamps', 'pan past a row of streetlights', 'tracking shot along illuminated lanterns', 'night promenade parallax', 'street lamps scrolling sideways'],
    zh: ['镜头横移掠过一排发光的路灯', '夜景路灯平移', '沿街灯光跟拍', '湿地灯影', '街灯视差滚动'],
  },
  events: ['level.start'], timing: 'once', duration: 3.2, extent: 3.7,
  kind: 'glow', objects: ['backdrop', 'lamps', 'panes'], needs: ['scene-image'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of lamp bays across the shot, rounded to whole bays.' },
    travel: { default: 1.28, min: 0.55, max: 1.8, about: 'Distance travelled in half-frame widths during the pan.' },
    radius: { default: 1, min: 0.76, max: 1.22, about: 'Scale of the lantern heads, ironwork and light around the glass.' },
    height: { default: 0.31, min: 0.1, max: 0.45, about: 'Height of the glass above the centre of the shot.' },
    reach: { default: 1.18, min: 0.72, max: 1.62, about: 'Radius of the haze surrounding each lantern.' },
    spread: { default: 1, min: 0.55, max: 1.36, about: 'Length of the broken reflections towards the viewer.' },
    parallax: { default: 0.32, min: 0.1, max: 0.68, about: 'Fraction of foreground speed taken by the distant lights.' },
  },
  variants: {
    gaslight: { about: 'Three large amber gas lamps pass slowly on a foggy quay.', speed: 0.76,
      colors: ['#ffa83e', '#87433a', '#ffe486'], params: { count: 3, radius: 1.2, reach: 1.56, travel: 0.84 } },
    express: { about: 'A fast train window view rushes past a dense row of blue platform lamps.', speed: 1.38,
      colors: ['#42ccff', '#4342bf', '#aafffc'], params: { count: 5, radius: 0.82, travel: 1.8, spread: 0.6 } },
    afterRain: { about: 'Low pink lights cast long reflections across a rain-soaked street.',
      colors: ['#ff4687', '#6741ba', '#ffac75'], params: { height: 0.13, spread: 1.36, reach: 0.94, parallax: 0.58 } },
    bookStacks: { about: 'An upward camera drift past warm amber tiers, with near and far rows sliding downward at different speeds.',
      speed: 0.88, colors: ['#ffb85c', '#5c3822', '#ffe7b5'],
      params: { count: 5, radius: 1.04, height: 0.24, travel: 1.55, spread: 0.82, parallax: 0.68 },
      parts: {
        backdrop: { rotation: Math.PI / 2, glow: 1.5 }, reflections: { rotation: Math.PI / 2 },
        halos: { rotation: Math.PI / 2 }, lamps: { rotation: Math.PI / 2 }, panes: { rotation: Math.PI / 2 },
      } },
  },
  build: shot(false), reduced: shot(true),
});
