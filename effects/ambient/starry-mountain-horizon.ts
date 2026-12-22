import { defineEffect } from '../../core/index.ts';
import { alpineDusk, alpineStars, alpineRange, alpineSpurs } from '../../shapes/starry-mountain-horizon.ts';

export default defineEffect({
  id: 'ambient.starry-mountain-horizon',
  title: 'Quiet starry mountain horizon',
  category: 'ambient',
  use: 'Centre this looping night panorama behind a mountain camp or a quiet overlook while the party rests.',
  find: {
    en: ['quiet starry mountain horizon', 'night sky over peaks', 'twinkling stars above alpine ridges', 'mountain silhouette at night', 'starlit valley', 'pine forest skyline'],
    zh: ['宁静的山间星空', '星光下的群山', '山脉地平线', '山谷夜景', '繁星闪烁', '松林剪影'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'loop', duration: 6, release: 0.95,
  kind: 'glints', objects: ['sky', 'peaks', 'foothills'],
  extent: 5, extentMax: 7,
  params: {
    span: { default: 5, min: 3.5, max: 7, about: 'Half-width of the mountain panorama in world units.' },
    stars: { default: 17, min: 10, max: 25, about: 'Number of star patches across the sky.' },
    brilliance: { default: 1, min: 0.65, max: 1.55, about: 'Size of the points of light and their rays.' },
    twinkle: { default: 0.68, min: 0.15, max: 1, about: 'Depth of the slow, out-of-phase stellar pulses.' },
    afterglow: { default: 0.55, min: 0.18, max: 0.95, about: 'How high the last light spreads above the pass.' },
    relief: { default: 1, min: 0.65, max: 1.34, about: 'Height of the summits above the valley.' },
    timber: { default: 0.12, min: 0.05, max: 0.22, about: 'Height of the firs along the two nearest slopes.' },
  },
  variants: {
    blueHour: { about: 'A sparse early sky with a peach glow behind low blue ridges.', colors: ['#69b8ef', '#394698', '#ffac72', '#fff5da'], params: { stars: 10, afterglow: 0.93, relief: 0.71, timber: 0.06 } },
    highPass: { about: 'Steep icy spires under a dense field of tiny stars for high altitude camps.', colors: ['#6ce6f0', '#365db9', '#b4d2ff', '#f4ffff'], params: { relief: 1.33, stars: 24, brilliance: 0.72, afterglow: 0.27 }, parts: { foothills: { off: true } } },
    forestNight: { about: 'Tall firs frame a low violet saddle beneath a few large, slowly pulsing stars.', colors: ['#9e93fa', '#5b3c96', '#ef80af', '#fff3ce'], speed: 0.62, params: { stars: 11, brilliance: 1.47, timber: 0.22, relief: 0.8, twinkle: 0.96 } },
  },
  build(fx) {
    const { span, stars, brilliance, twinkle, afterglow, relief, timber } = fx.p as Record<'span' | 'stars' | 'brilliance' | 'twinkle' | 'afterglow' | 'relief' | 'timber', number>;
    const size = [span, span * 0.68] as const;
    const close = { size: (t: number) => Math.pow(Math.max(0, 1 - t * t * 1.65), 2) };
    const phase = fx.rand.next();
    const cycle = (u: number) => Math.cos(2 * Math.PI * (u + phase));
    fx.shape(alpineDusk, { name: 'sky', pos: [0, 0, -0.7], facing: 'upright', size, close, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { afterglow, breath: cycle, palette: fx.recoloured('sky') ? 1 : 0 } });
    fx.shape(alpineStars, { name: 'stars', pos: [0, 0, -0.44], facing: 'upright', size, close, glow: 0.25, color: 'core', color2: 'primary', color3: 'accent',
      p: { stars: stars * Math.sqrt(fx.intensity), brilliance, twinkle, phase } });
    fx.shape(alpineRange, { name: 'peaks', pos: [0, 0, 0], facing: 'upright', size, close, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { relief, sheen: cycle, palette: fx.recoloured('peaks') ? 1 : 0 } });
    fx.shape(alpineSpurs, { name: 'foothills', pos: [0, 0, 0.44], facing: 'upright', size, close, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { timber, palette: fx.recoloured('foothills') ? 1 : 0 } });
    fx.sound('rise', { volume: 0.09, pitch: 0.56 });
  },
});
