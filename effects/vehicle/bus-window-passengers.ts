import { defineEffect } from '../../core/index.ts';
import { coachWindows } from '../../shapes/bus-window-passengers.ts';

export default defineEffect({
  id: 'vehicle.bus-window-passengers',
  title: 'Riders in flickering bus windows',
  category: 'vehicle',
  use: 'Center on the side of a night bus to reveal seated riders as pools of streetlight pass from window to window.',
  find: {
    en: ['passenger silhouettes flickering bus windows', 'backlit commuters on a night bus', 'seated figures behind coach glass', 'flickering transit cabin lights'],
    zh: ['公交车窗里闪烁的乘客剪影', '夜班巴士乘客侧影', '车厢灯光忽明忽暗', '客车窗后坐着的人影'],
  },
  events: ['objective'],
  timing: 'loop', duration: 4, release: 0.45,
  extent: 3.6, extentMax: 4.6,
  kind: 'lamprow', objects: ['bodywork'],
  params: {
    span: { default: 3.6, min: 2.6, max: 4.6, about: 'Half length of the row of windows in world units.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of passenger windows across the bus.' },
    height: { default: 1, min: 0.8, max: 1.23, about: 'Height of the cabin relative to the width of each bay.' },
    stature: { default: 1, min: 0.76, max: 1.12, about: 'Seated height of the riders above the sill.' },
    sway: { default: 0.11, min: 0.02, max: 0.23, about: 'Distance the riders lean with the suspension in pane half-widths.' },
    passes: { default: 3, min: 1, max: 5, about: 'Number of pools of streetlight crossing the bus per loop.' },
    flicker: { default: 0.87, min: 0.25, max: 1, about: 'Depth of the dips in cabin light between street lamps.' },
    glint: { default: 0.12, min: 0.045, max: 0.26, about: 'Width of the passing reflections on the glass.' },
  },
  variants: {
    lastBus: { about: 'Three tall amber panes with a slow roll under widely spaced lamps.', colors: ['#ffa33d', '#643666', '#ff734e', '#fff5bd'], params: { count: 3, passes: 1, height: 1.14, sway: 0.19 } },
    express: { about: 'A long commuter coach with six low windows and brisk streaks of light.', params: { count: 6, span: 4.5, height: 0.88, passes: 5, glint: 0.2 } },
    dusk: { about: 'Soft lilac cabin lights barely dip as smaller riders sway in their seats.', colors: ['#ad86ff', '#402967', '#f67497', '#ffd9b0'], params: { stature: 0.79, flicker: 0.35, sway: 0.21, glint: 0.06 } },
  },
  build(fx) {
    const { span, count, height, stature, sway, passes, flicker, glint } = fx.p as Record<
      'span' | 'count' | 'height' | 'stature' | 'sway' | 'passes' | 'flicker' | 'glint', number>;
    const bays = Math.round(count);
    const radius = 1.12 * span * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1);
    const calm = fx.reduced;
    const frame = {
      size: [radius, radius * height * 1.24 / bays] as const, dur: fx.duration, glow: 0,
      close: { size: (u: number) => Math.max(0, 1 - 1.22 * u) ** 2 },
    };
    const p = {
      bays, stature, glint, seed: fx.rand.range(0, 9),
      sway: sway * (calm ? 0.12 : 1), flicker: flicker * (calm ? 0.16 : 1),
      travel: (u: number) => phase + (calm ? 0.04 * Math.sin(2 * Math.PI * u) : Math.round(passes) * u),
      roll: (u: number) => 2 * Math.PI * (phase + u * (calm ? 1 : 2)),
    };
    fx.shape(coachWindows, { ...frame, name: 'bodywork', color: 'secondary', color2: 'accent', color3: 'primary', p: { ...p, layer: 0 } });
    fx.shape(coachWindows, { ...frame, name: 'cabin', color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(coachWindows, { ...frame, name: 'passengers', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, layer: 2, tone: fx.recoloured('passengers', true) ? 0.8 : 0.09 } });
    fx.shape(coachWindows, { ...frame, name: 'reflections', color: 'core', color2: 'primary', color3: 'accent', glow: 0.08, p: { ...p, layer: 3 } });
    fx.sound('sweep', { volume: 0.12, pitch: 0.68 });
  },
});
