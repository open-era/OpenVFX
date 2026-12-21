import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { windowSky } from '../../shapes/window-sky-clearing.ts';

export default defineEffect({
  id: 'ambient.window-sky-clearing',
  title: 'Blue sky filling a window',
  category: 'ambient',
  use: 'Center on a window as the weather clears and blue sky spreads from the middle of the glass to its edges.',
  find: {
    en: ['blue sky overtaking window edges', 'clouds part outside window', 'sunshine through arched panes', 'clear sky spreading to the frame'],
    zh: ['蓝天铺满窗户', '窗外云开见日', '晴空蔓延到窗边', '拱窗透出阳光'],
  },
  events: ['scene.change'], timing: 'once', duration: 3.6,
  kind: 'sky', objects: [], extent: 2,
  params: {
    span: { default: 0.76, min: 0.53, max: 0.94, about: 'Half-width of the opening relative to the sky.' },
    arch: { default: 0.51, min: 0.22, max: 0.78, about: 'Rise of the arch above the transom.' },
    gap: { default: 0.023, min: 0.009, max: 0.06, about: 'Space left clear for the window dividers.' },
    lobes: { default: 5, min: 3, max: 9, about: 'Number of rounded crests across each bank.' },
    billow: { default: 0.21, min: 0.12, max: 0.32, about: 'Height of the cloud crests.' },
    clearTime: { default: 0.64, min: 0.4, max: 0.79, about: 'Fraction of the play before the last cloud reaches the edge.' },
    radius: { default: 0.13, min: 0.065, max: 0.19, about: 'Radius of the sun behind the clouds.' },
    drift: { default: 0.22, min: 0.04, max: 0.46, about: 'Sideways travel of the opposing cloud banks.' },
  },
  variants: {
    blueNoon: { about: 'A broad, brilliant blue window clears quickly in the midday sun.', colors: ['#48bfff', '#155ad4', '#ffcc70', '#fffbee'], params: { span: 0.94, arch: 0.28, clearTime: 0.44, radius: 0.17 } },
    dawn: { about: 'A rosy light breaks through tall panes under slow rolling clouds.', colors: ['#f99179', '#614099', '#ffc75c', '#fff4cd'], params: { span: 0.58, arch: 0.68, lobes: 3, billow: 0.3, clearTime: 0.76 } },
    overcast: { about: 'Cool silver clouds retreat in small ripples without direct sunlight.', parts: { sun: { off: true } }, params: { lobes: 9, billow: 0.14, drift: 0.4, gap: 0.046 }, saturation: 0.4 },
  },
  build(fx) {
    const { span, arch, gap, lobes, billow, clearTime, radius, drift } = fx.p as Record<
      'span' | 'arch' | 'gap' | 'lobes' | 'billow' | 'clearTime' | 'radius' | 'drift', number>;
    const phase = fx.rand.range(0, 6);
    const margin = (radius + gap) / span;
    const sunX = fx.rand.range(Math.max(0.38, margin), Math.min(0.62, 1 - radius / span));
    const sunY = 0.92 - arch - fx.rand.range(Math.max(radius + gap, 0.22), 0.34);
    const progress = (u: number) => ease.smooth(clamp01((u - 0.035) / (clearTime - 0.035)));
    const calm = fx.reduced;
    const clear = (u: number) => calm ? 0.48 + 0.52 * progress(u) : progress(u);
    const size = (u: number) => 2 * Math.sqrt(fx.intensity) * (1 - ease.smooth(clamp01((u - 0.77) / 0.21)));
    const pane = { span, arch, gap };
    const sheet = { size, dur: fx.duration, glow: 0 };
    // Flat palettes put the cool daylight in the accent; explicit palettes always keep their order.
    const coolSky = fx.look.solid > 0 && !fx.recoloured('sky');
    const coolClouds = fx.look.solid > 0 && !fx.recoloured('clouds');
    fx.shape(windowSky, { ...sheet, name: 'sky', color: coolSky ? 'accent' : 'primary',
      color2: coolSky ? 'accent' : 'secondary', color3: 'core', p: pane });
    fx.shape(windowSky, { ...sheet, name: 'sun', color: 'core', color2: 'accent',
      p: { ...pane, layer: 1, sunX, sunY, radius } });
    fx.shape(windowSky, { ...sheet, name: 'clouds', color: 'core', color2: coolClouds ? 'primary' : 'accent', color3: 'secondary',
      p: { ...pane, layer: 2, lobes, billow, phase, clear, drift: u => calm ? 0 : drift * u } });
    fx.sound('whoosh', { at: 0.32 * clearTime * fx.duration, pitch: 0.74, volume: 0.12 });
  },
});
