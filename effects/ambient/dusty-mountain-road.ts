import { defineEffect, ease } from '../../core/index.ts';
import { crag, dirtTrack } from '../../shapes/dusty-mountain-road.ts';

export default defineEffect({
  id: 'ambient.dusty-mountain-road',
  title: 'Dusty mountain road',
  category: 'ambient',
  use: 'Centre on a travel map as a rutted dirt road unfurls from the foreground to a high mountain pass.',
  find: {
    en: ['dusty road unrolling toward peaks', 'winding dirt road reveal', 'mountain pass journey', 'dust rising from wheel tracks'],
    zh: ['通往山峰的尘土小路', '蜿蜒山路展开', '山口旅途', '车辙扬尘'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once', duration: 3.4, extent: 2.65, extentMax: 3.1,
  kind: 'trace', objects: ['peaks'],
  params: {
    width: { default: 0.43, min: 0.29, max: 0.55, about: 'Half-width of the near end as a fraction of the valley.' },
    bend: { default: 0.32, min: 0.12, max: 0.44, about: 'Sideways sweep of the bends in the track.' },
    height: { default: 1.95, min: 1.25, max: 2.45, about: 'Height of the tallest summit above the pass.' },
    snow: { default: 0.34, min: 0.18, max: 0.54, about: 'Share of each mountain face covered by snow.' },
    travel: { default: 1.78, min: 1.1, max: 2.15, about: 'Seconds for the rolling front to reach the pass.' },
    dust: { default: 9, min: 4, max: 16, about: 'Number of dust puffs kicked up at each bend.' },
    billow: { default: 0.17, min: 0.1, max: 0.25, about: 'Radius of the largest foreground dust clouds.' },
  },
  variants: {
    switchback: { about: 'A narrow icy track winds between tall, snowbound peaks.', colors: ['#85cce0', '#274274', '#c29880', '#fff7e4'], params: { height: 2.4, snow: 0.52, bend: 0.43, width: 0.31, dust: 5 } },
    badlands: { about: 'A broad ochre trail drives heavy dust up to low red mesas.', colors: ['#ecae60', '#883932', '#db7137', '#fff3bd'], params: { height: 1.35, snow: 0.18, width: 0.54, bend: 0.16, billow: 0.24, dust: 15 } },
    shortcut: { about: 'A quick, nearly straight cut through sparse foothills for a short journey.', speed: 1.25, params: { travel: 1.12, bend: 0.12, dust: 4, billow: 0.11, height: 1.5 }, parts: { peaks: { hue: 85 } } },
  },
  build(fx) {
    const { width, bend, height, snow, travel, dust, billow } = fx.p as Record<'width' | 'bend' | 'height' | 'snow' | 'travel' | 'dust' | 'billow', number>;
    const { duration, intensity, rand } = fx;
    const calm = fx.reduced;
    const turn = bend * rand.sign();
    const grain = rand.range(1, 28);
    const reach = 2.38;
    const horizon = 0.32;
    const close = (u: number) => ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / 0.21)));
    const ridges = [[0.57, 1.24, 1], [-0.73, 1.16, 0.78], [1.51, 0.97, 0.52], [-1.58, 0.91, 0.44]] as const;
    for (const [x, radius, ratio] of ridges) {
      const lean = rand.range(-0.22, 0.22);
      const rise = (u: number) => ease.outCubic(Math.min(1, u / 0.19)) * close(u);
      const half = (u: number) => height * ratio * rise(u) / 1.73;
      fx.shape(crag, {
        name: 'peaks', dur: duration, space: 'ground', facing: 'upright',
        pos: u => [x * close(u), horizon + 0.88 * half(u), 0.88 * half(u)],
        size: [u => radius * close(u), half], color: ratio < 0.6 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { lean, snow, grain: grain + x }, glow: 0,
      });
    }

    // The front eases into the distance; the puffs below sample the same curve in seconds.
    const progress = (t: number) => ease.out(Math.min(1, Math.max(0, (t - 0.08) / travel)));
    const run = (u: number) => 1.38 * close(u);
    fx.shape(dirtTrack, {
      name: 'road', dur: duration, space: 'ground',
      pos: u => [0, horizon - 0.86 * run(u), 0.01],
      size: [u => reach * close(u), run], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { head: u => progress(u * duration), span: width, bend: turn, grain },
    });
    for (let i = 0; i < 8; i++) {
      const at = 0.08 + travel * (1 - Math.sqrt(1 - (i + 0.55) / 8));
      const s = progress(at);
      const depth = 1 - s;
      const x = reach * turn * Math.sin(8.9 * s - 1.38) * (0.22 + 0.78 * depth);
      const y = horizon + (1.84 * s - 1.78) * 1.38;
      const r = billow * (0.65 + depth * 0.85) / Math.sqrt(fx.look.chunk);
      const edge = reach * width * (0.075 + 0.925 * depth * depth);
      for (const side of [-1, 1]) {
        fx.sprites({
          name: 'dust', sprite: 'puff', space: 'ground', at, emit: 0.11, count: dust * intensity * 0.5,
          from: { shape: 'disc', at: [x + side * edge * 0.85, y], r: r * 0.6 },
          depthOffset: p => (0.12 + p.u * (calm ? 0.55 : 1.15)) * r * 2.2 + (p.r[3] - 0.5) * 0.4 * r,
          dir: side < 0 ? Math.PI : 0, spread: 0.62, speed: [r, (calm ? 2 : 5) * r], drag: 1.7,
          gravity: -r * (calm ? 1 : 4), life: [0.48, 0.89], size: [r * 0.65, r],
          sizeOver: u => 0.38 + (0.92 + fx.look.edge * 0.85) * ease.out(u), alphaOver: u => 1 - u * u,
          color: ['core', 'primary', 'accent'], glow: 0.04,
        });
      }
    }
    fx.sound('rise', { at: 0.08, pitch: 0.68, volume: 0.26 });
  },
});
