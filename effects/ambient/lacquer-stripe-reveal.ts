import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { lacquer, scrapedBands } from '../../shapes/lacquer-stripe-reveal.ts';

const duration = 2.5;
const start = 0.22;

export default defineEffect({
  id: 'ambient.lacquer-stripe-reveal',
  title: 'Scratched lacquer reveals stripes',
  category: 'ambient',
  use: 'Center on a coated floor inlay when scraping away its finish reveals a hidden color pattern.',
  find: {
    en: ['scratching lacquer exposes colored stripes', 'scratch away varnish', 'scrape off coating', 'hidden striped inlay', 'scratch art reveal'],
    zh: ['刮开漆层露出彩色条纹', '刮掉清漆', '刮画显色', '刮开涂层', '彩条显现'],
  },
  events: ['achievement'], timing: 'once', duration, extent: 2.05, extentMax: 2.55,
  kind: 'peel', objects: [],
  params: {
    radius: { default: 1.78, min: 1.2, max: 2.18, about: 'Half span of the coated area in world units.' },
    bands: { default: 8, min: 4, max: 13, about: 'Number of stripes across the exposed center.' },
    lean: { default: 0.32, min: -0.6, max: 0.65, about: 'Sideways slope of the colored bands.' },
    bite: { default: 0.245, min: 0.14, max: 0.285, about: 'Half width of each scraping pass relative to the patch.' },
    grain: { default: 1, min: 0.3, max: 1.45, about: 'Irregularity of the broken edges and individual teeth.' },
    gloss: { default: 0.85, min: 0.32, max: 1.4, about: 'Strength of the reflection in the unbroken lacquer.' },
    passTime: { default: 0.46, min: 0.3, max: 0.55, about: 'Seconds for a scratch to cross the finish.' },
    chips: { default: 4, min: 2, max: 8, about: 'Flakes lifted together by a tooth of the scraper.' },
  },
  variants: {
    pinstripe: { about: 'Fine parallel scratches uncover narrow upright enamel stripes.',
      params: { bands: 13, lean: 0, bite: 0.15, grain: 0.4, chips: 2 } },
    carnival: { about: 'A quick broad scrape exposes bold slanted candy colors.',
      colors: ['#ff4773', '#19beba', '#ffcd38', '#fff8df'], params: { bands: 5, lean: -0.55, passTime: 0.31, bite: 0.28 } },
    brittle: { about: 'A slow heavy scrape sheds clusters of chips from a rough, dull finish.',
      params: { grain: 1.45, gloss: 0.36, passTime: 0.55, chips: 8, bite: 0.19, radius: 2.08 } },
  },
  build(fx) {
    const { radius, bands, lean, bite, grain, gloss, passTime, chips } = fx.p as Record<
      'radius' | 'bands' | 'lean' | 'bite' | 'grain' | 'gloss' | 'passTime' | 'chips', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(1, 24);
    const pass = fx.reduced ? 0.55 : passTime;
    const size = (u: number) => r * ease.outCubic(clamp01(0.28 + u * 10)) * ease.smooth(clamp01((0.976 - u) / 0.18));
    const stage = (u: number) => clamp01((u * duration - start) / (3 * pass)) * 3;
    fx.shape(lacquer, {
      name: 'lacquer', space: 'ground', size, color: 'secondary', color2: 'primary', color3: 'core',
      p: { gloss, drift: u => fx.reduced ? 0 : 0.6 * ease.smooth(u) },
    });
    fx.shape(scrapedBands, {
      name: 'stripes', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { stage, bands: Math.round(bands), lean, bite, grain, salt },
    });

    // Sample the same easing as the cutting edge, reversing the return stroke.
    for (let row = 0; row < 3; row++) {
      const sign = row === 1 ? -1 : 1;
      const at = start + row * pass;
      fx.sound('hit', { at: at + 0.2 * pass, volume: 0.16, pitch: 1.28 + row * 0.1 });
      for (let j = 0; j < 5; j++) {
        const t = 0.3 + j * 0.13;
        const x = sign * (-0.99 + 1.78 * ease.smooth(t / 0.93) - 0.05 * grain);
        const y = (1 - row) * 0.435 + 0.09 * x + fx.rand.range(-0.6, 0.6) * bite;
        const birth = at + t * pass;
        const speed = r * (fx.reduced ? 0.28 : 0.74);
        fx.sprites({
          name: 'flakes', sprite: 'shard', space: 'ground', at: birth, count: chips * fx.intensity,
          from: { shape: 'disc', at: [r * x, r * y], r: 0.052 * r },
          flight: { from3d: { shape: 'sphere', at: [r * x, r * y, 0.05 * r], r: 0.048 * r }, tilt: 0.86, dragZ: 1.4 },
          dir: sign > 0 ? 0 : Math.PI, spread: 2.6, speed: [0.4 * speed, speed], drag: 2.2, gravity: 2 * r,
          spin: [-11, 11], life: [0.13, 0.31], size: [0.022 * r, 0.047 * r], aspect: [1.1, 1.9],
          sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'],
        });
        if (j % 2 === 1) {
          fx.mesh({
            name: 'curl', geometry: 'shards', pos: [r * x, r * y, 0.022 * r], at: birth, dur: 0.34,
            count: 3, size: u => 0.114 * r * (1 - u * u), variation: 0.36,
            speed: speed * 0.55, lift: speed * 2.15, gravity: 8.4 * r, spin: 9,
            color: 'secondary', color2: 'primary', color3: 'core', rim: 0.6, fallback: 'none',
          });
        }
      }
    }
  },
});
