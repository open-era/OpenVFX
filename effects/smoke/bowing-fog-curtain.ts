import { defineEffect, ease, fade } from '../../core/index.ts';
import { fogFold } from '../../shapes/bowing-fog-fold.ts';

export default defineEffect({
  id: 'smoke.bowing-fog-curtain',
  title: 'Bowing fog curtain',
  category: 'smoke',
  use: 'Centre on a doorway when a pressure pulse bows its wall of mist outward and the fog settles flat again.',
  find: {
    en: ['fog curtain bulging then flattening', 'mist wall bows out and settles', 'pressure wave in a vertical sheet of fog'],
    zh: ['雾幕鼓起后恢复平整', '向外弯曲的雾墙', '气流吹动竖直雾帘'],
  },
  events: ['spell.cast'], elemental: true,
  timing: 'once', duration: 2.8, extent: 2.6, extentMax: 3.6,
  kind: 'fog', objects: [],
  params: {
    width: { default: 1.16, min: 0.86, max: 1.42, about: 'Width scale of the unbent mist and its pressure front.' },
    height: { default: 2.18, min: 1.68, max: 2.6, about: 'Height from the centre to the outer wisps.' },
    bulge: { default: 0.98, min: 0.48, max: 1.3, about: 'How far the centre bows in curtain widths.' },
    crest: { default: 0.37, min: 0.26, max: 0.49, about: 'Fraction of the play when the pressure peaks.' },
    turbulence: { default: 0.62, min: 0.24, max: 0.92, about: 'Distortion of vertical filaments by eddies.' },
    drift: { default: 0.85, min: 0.25, max: 1.6, about: 'Travel of the vapour texture while the curtain flexes.' },
  },
  variants: {
    doorway: { about: 'A narrow high veil yields gently to a passing figure.', params: { width: 0.88, height: 2.56, turbulence: 0.34, bulge: 0.58 }, speed: 0.82 },
    gust: { about: 'A sudden gust drives a deep curl through a ragged wall.', speed: 1.4, params: { crest: 0.27, drift: 1.5, bulge: 1.28, turbulence: 0.9 } },
    seaMist: { about: 'A broad cool bank of sea mist slowly bows and straightens.', colors: ['#7dcad5', '#456781', '#e1fff3'], params: { width: 1.4, height: 1.74, crest: 0.48, drift: 0.4 }, speed: 0.7 },
    weatherMap: { about: 'A wide low forecast chart bows as one smooth sheet and flattens again.', colors: ['#2f8a63', '#1f4f8f', '#f5ead0'], speed: 0.9, params: { width: 1.42, height: 1.68, bulge: 0.86, crest: 0.44, turbulence: 0.24, drift: 0.3 } },
  },
  build(fx) {
    const { width, height, bulge, crest, turbulence, drift } = fx.p as Record<
      'width' | 'height' | 'bulge' | 'crest' | 'turbulence' | 'drift', number>;
    const phase = fx.rand.range(1, 16);
    const motion = fx.reduced ? 0.32 : 1;
    const w = width * Math.sqrt(fx.intensity);
    const h = height * Math.sqrt(fx.intensity);
    const veil = fade(0.11, 0.19);
    const bow = (u: number) => bulge * motion * ease.inOut(Math.max(0, u < crest
      ? (u - 0.12) / (crest - 0.12) : (0.74 - u) / (0.74 - crest)));
    // Angle the impulse across the picture as well as into depth so its profile survives a front view.
    for (const [name, band] of [['crown', 0.57], ['hem', -0.57], ['belly', 0]] as const) {
      const weight = band === 0 ? 0.8 : 0.36;
      const shift = (u: number) => weight * bow(u);
      const span = (u: number) => 1.04 + (band === 0 ? 0.36 : 0.56) * bow(u);
      fx.volume({
        name, material: 'steam', fallback: fogFold, dur: fx.duration,
        pos: u => [w * (shift(u) - 0.26), h * band], size: [u => w * span(u), h * 0.56],
        thickness: u => (0.17 + weight * 0.64 * bow(u)) / span(u),
        density: u => 1.3 + 0.6 * shift(u), turbulence, flow: drift * motion,
        color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: u => ease.out(veil(u)),
        p: { band, shift, span, bow, phase, noise: turbulence, drift: drift * motion, veil: u => ease.out(veil(u)) },
      });
    }
    fx.sound('whoosh', { at: 0.12 * fx.duration, volume: 0.24, pitch: 0.72 });
  },
});
