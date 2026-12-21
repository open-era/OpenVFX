import { defineEffect, keys } from '../../core/index.ts';
import { hilltopDusk } from '../../shapes/hilltop-tower-sunset.ts';

type Param = 'span' | 'radius' | 'slope' | 'height' | 'rim' | 'descent' | 'motes';

export default defineEffect({
  id: 'ambient.hilltop-tower-sunset',
  title: 'Hilltop tower sunset',
  category: 'ambient',
  use: 'Place on the crest of a distant hill as evening falls to light the edges of three watchtowers against the sinking sun.',
  find: {
    en: ['sunset outlines hilltop towers', 'last light on ridge watchtowers', 'hilltop castle silhouette at dusk', 'setting sun behind battlements', 'backlit towers on a hill'],
    zh: ['落日勾勒山顶塔楼', '黄昏山脊上的瞭望塔', '夕阳下的城堡剪影', '山丘塔楼逆光', '晚霞映照城垛'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 4.8,
  extent: 3.4, extentMax: 4.4,
  kind: 'sky', objects: ['ridge'],
  params: {
    span: { default: 3.2, min: 2.5, max: 4.2, about: 'Half-span of the evening vista in units.' },
    radius: { default: 0.35, min: 0.22, max: 0.45, about: 'Sun radius as a fraction of the half-span.' },
    slope: { default: 0.56, min: 0.32, max: 0.83, about: 'Drop of the hillside away from the watchtowers.' },
    height: { default: 1, min: 0.76, max: 1.26, about: 'Height of the towers relative to their usual height.' },
    rim: { default: 0.016, min: 0.009, max: 0.027, about: 'Thickness of the last light tracing the skyline.' },
    descent: { default: 0.79, min: 0.55, max: 0.95, about: 'Fraction of the evening before the sun reaches its lowest point.' },
    motes: { default: 22, min: 7, max: 46, about: 'Number of glinting dust grains in the air above the ridge.' },
  },
  variants: {
    emberSky: { about: 'A huge copper sun sinks quickly into a steep hill under a crimson sky.',
      colors: ['#ef5042', '#48205c', '#ffab37', '#fff4b0'], params: { radius: 0.44, slope: 0.8, descent: 0.61, rim: 0.027 } },
    winter: { about: 'A pale winter sun hangs low between tall towers in a quiet blue valley.',
      colors: ['#8469ba', '#15224e', '#75d5ef', '#ffedce'], params: { height: 1.23, radius: 0.23, motes: 8, descent: 0.93 }, speed: 0.82 },
    outpost: { about: 'Small squat keeps crown a broad plateau with a thread of light along its rim.',
      params: { height: 0.77, slope: 0.34, rim: 0.011, span: 4, motes: 34 }, stretch: [1.22, 0.86] },
  },
  build(fx) {
    const { span, radius, slope, height, rim, descent, motes } = fx.p as Record<Param, number>;
    const phase = fx.rand.next() * 6.28;
    const offset = 0.11 + fx.rand.next() * 0.1;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const t = (u: number) => Math.min(1, u / descent);
    const open = keys([0, 0], [0.06, 0.76], [0.15, 1], [0.78, 1], [0.87, 0.85], [0.97, 0]);
    const size = (u: number) => span * open(u);
    const p = { phase, radius, slope, height, rim,
      sunX: (u: number) => offset + (calm ? 0 : 0.1 * t(u)),
      sunY: (u: number) => calm ? 0.18 - 0.25 * t(u) : 0.43 - 0.72 * t(u),
      drift: (u: number) => phase + (calm ? 0.3 : 2.4) * u,
      light: (u: number) => (1 - 0.36 * t(u) ** 2) * Math.min(1.22, k) };
    const sunset = fx.recoloured('sky') ? 'accent' : 'gold';
    fx.shape(hilltopDusk, { name: 'sky', size, color: 'secondary', color2: 'primary', color3: sunset,
      p: { ...p, layer: 0 } });
    fx.shape(hilltopDusk, { name: 'sun', size, color: fx.recoloured('sun') ? 'accent' : 'gold',
      color2: fx.recoloured('sun') ? 'core' : 'gold', color3: 'primary', glow: 0, p: { ...p, layer: 1 } });
    fx.shape(hilltopDusk, { name: 'ridge', size, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...p, layer: 2 } });
    fx.shape(hilltopDusk, { name: 'rim', size, color: 'primary', color2: 'accent', color3: fx.recoloured('rim') ? 'core' : 'gold',
      glow: 0.24, p: { ...p, layer: 3 } });
    fx.field({ name: 'dust', sprite: 'mote', count: motes * fx.intensity, at: 0.68, emit: 2.25, life: [0.65, 1.08],
      from3d: { shape: 'box', at: [0, span * 0.05, 0], w: span * 1.3, h: span * 0.66, d: span * 0.7 },
      speed: [0.06, 0.22], gravity: -0.32, drag: 1, dragZ: 0.7, size: [0.024, 0.052],
      sizeOver: u => Math.sin(Math.PI * u), color: ['primary', 'core', 'accent'], glow: 0.55 });
    fx.sound('sparkle', { at: 0.72, volume: 0.14 });
  },
});
