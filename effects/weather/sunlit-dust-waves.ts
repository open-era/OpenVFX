import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunGlow, sunWash, sunlitDustWave } from '../../shapes/sunlit-dust-wave.ts';

type Params = 'waves' | 'width' | 'height' | 'travel' | 'billow' | 'tumble' | 'motes' | 'moteSize';

const PERIOD = 6;
const RELEASE = 0.8;

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

const wrap = (x: number): number => ((x % 1) + 1) % 1;

/** Shared builder: `calm` keeps the billows in place with a slow swell for reduced motion. */
function dustWaves(fx: Fx<Params>, calm: boolean): void {
  const { waves, width, height, travel, billow, tumble, motes, moteSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const n = Math.max(2, Math.round(waves));
  const W = width * k;
  const H = height * k;
  const T = travel * k;
  const sunAngle = 0.62;
  const shut = keys([0, 1], [0.42, 0], [1, 0]);
  const close = { size: shut, alpha: shut };

  // 0. Sunlight wash across the sky, behind the dust.
  fx.post(sunWash, {
    name: 'sunGlow', color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: 0.85, p: { reach: 1, power: 1.4, gain: 0.4 }, close: { alpha: shut },
  });

  // 1. Low sun behind the dust, and in lit styles a broad warm haze around it.
  // On a light backdrop the hot core would read as a dark dot, so the sun takes the warmer roles instead.
  const sunX = T * 0.36;
  const sunY = H * 1.25;
  const sunSize = Math.max(0.64, Math.min(1.25, 0.68 + 0.28 * H));
  const lit = fx.look.backdrop === 'light';
  const sunC0 = lit ? 'accent' as const : 'core' as const;
  const sunC1 = lit ? 'primary' as const : 'accent' as const;
  const sunC2 = lit ? 'secondary' as const : 'primary' as const;
  if (soft) {
    fx.shape(sunGlow, {
      name: 'sunGlow', pos: [sunX * 0.9, sunY * 0.9], size: sunSize * 2.2,
      color: sunC0, color2: sunC1, color3: sunC2, alpha: 0.38, glow: 0.05,
      p: { core: 0.06, halo: 1 }, close,
    });
  }
  if (!flat || !lit) {
    fx.shape(sunGlow, {
      name: 'sunGlow', pos: [sunX, sunY], size: sunSize,
      color: sunC0, color2: sunC1, color3: sunC2, alpha: flat ? 1 : 0.72, glow: 0.08,
      p: { core: 0.32, halo: 0.7 }, close,
    });
  }

  // 2. Successive billows of dust: a farther row and a nearer row, each wave rolling
  // from left to right. Phases live in the curves so the loop is seamless from the start.
  const rows = [
    { name: 'backWaves', y: 0.68, scale: 0.68, reach: 0.8, alpha: soft ? 0.78 : 1, shift: 0.5 / n, color: 'core', color2: 'primary', color3: 'secondary' },
    { name: 'frontWaves', y: -0.3, scale: 1, reach: 1, alpha: soft ? 0.9 : 1, shift: 0, color: 'core', color2: 'primary', color3: 'secondary' },
  ] as const;

  for (const row of rows) {
    for (let i = 0; i < n; i++) {
      const jitter = fx.rand.range(-0.028, 0.028);
      const offset = wrap((i + row.shift) / n + jitter);
      const phase = fx.rand.next() * TAU;
      const sw = fx.rand.range(0.86, 1.14);
      const rw = W * row.scale * sw;
      const rh = H * row.scale * sw;
      const span = T * row.reach;
      const baseY = row.y * k;
      const home = ((i + 0.5 + row.shift) / n) * 2 - 1;
      const homeX = home * span * 0.72;

      if (calm) {
        fx.shape(sunlitDustWave, {
          name: row.name,
          pos: (u) => {
            const w = wrap(u + offset);
            return [
              homeX + 0.1 * span * Math.sin(TAU * w + phase),
              baseY + 0.045 * rh * Math.sin(TAU * w + phase * 1.3),
            ];
          },
          size: [
            (u) => rw * (0.94 + 0.06 * Math.sin(TAU * wrap(u + offset) + phase)),
            (u) => rh * (0.94 + 0.06 * Math.sin(TAU * wrap(u + offset) + phase)),
          ],
          rot: (u) => 0.018 * Math.sin(TAU * wrap(u + offset) + phase),
          color: row.color, color2: row.color2, color3: row.color3, alpha: row.alpha, glow: 0.12,
          p: {
            scroll: (u) => tumble * (0.45 + 0.35 * Math.sin(TAU * wrap(u + offset) + phase)),
            billow, sun: sunAngle,
            glint: (u) => TAU * 2 * wrap(u + offset) + phase,
            erase: 0,
          },
          close,
        });
      } else {
        fx.shape(sunlitDustWave, {
          name: row.name,
          pos: (u) => {
            const w = wrap(u + offset);
            return [
              -span + 2 * span * smooth(w),
              baseY + 0.085 * rh * Math.sin(TAU * w + phase),
            ];
          },
          size: [
            (u) => rw * smooth(wrap(u + offset) / 0.16) * (1 - smooth((wrap(u + offset) - 0.7) / 0.3)),
            (u) => rh * smooth(wrap(u + offset) / 0.16) * (1 - smooth((wrap(u + offset) - 0.7) / 0.3)),
          ],
          rot: (u) => 0.05 * Math.sin(TAU * wrap(u + offset) + phase),
          color: row.color, color2: row.color2, color3: row.color3, alpha: row.alpha, glow: 0.12,
          p: {
            scroll: (u) => tumble * 1.7 * wrap(u + offset),
            billow, sun: sunAngle,
            glint: (u) => TAU * 2 * wrap(u + offset) + phase,
            erase: (u) => smooth((wrap(u + offset) - 0.52) / 0.48),
          },
          close,
        });
      }
    }
  }

  // 3. Sunlit dust motes drifting through the billows.
  const still = calm ? 0.55 : 1;
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity / 1.5 * (pixel ? 0.55 : 1), life: 1.5,
    from: { shape: 'box', w: 4.2 * k, h: 1.65 * k, at: [0, H * 0.46] },
    dir: 0.08, spread: 0.5, speed: [0.22 * still, 0.68 * still],
    drag: 0.45, gravity: 0.1,
    flow: { strength: calm ? 0.1 : 0.3, scale: 1.25, scroll: calm ? 0.15 : 0.5 },
    size: [moteSize * 0.62 * k, moteSize * 1.38 * k],
    sizeOver: keys([0, 0.08], [0.3, 1], [0.72, 0.88], [1, 0]),
    color: ['accent', 'core', 'primary'],
    alphaOver: flat ? 1 : keys([0, 0.22], [0.12, 1], [0.78, 0.85], [1, 0]),
    glow: 0.55,
  });

  fx.sound('whoosh', { loop: true, pitch: 0.66, volume: 0.22 });
}

export default defineEffect({
  id: 'weather.sunlit-dust-waves',
  title: 'Rolling sunlit dust waves',
  category: 'weather',
  use: 'Place over open ground or a desert ridge to roll successive sunlit billows of dust across the scene.',
  find: {
    en: ['rolling waves of sunlit dust', 'sunlit dust billows', 'rolling dust waves', 'backlit dust banks', 'golden dust swell'],
    zh: ['阳光下的滚滚尘浪', '翻涌的日光沙尘', '尘浪翻滚', '阳光下的沙尘波'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.8,
  extentMax: 5,
  kind: 'fog',
  objects: [],
  elemental: true,
  params: {
    waves: { default: 3, min: 2, max: 6, about: 'Billow fronts in each row of rolling dust.' },
    width: { default: 1.5, min: 0.9, max: 2, about: 'Half-width of a rolling billow in effect units.' },
    height: { default: 1.17, min: 0.6, max: 1.4, about: 'Half-height of a rolling billow in effect units.' },
    travel: { default: 2.1, min: 1, max: 3.1, about: 'Half-distance a billow rolls across the scene.' },
    billow: { default: 1, min: 0.55, max: 1.5, about: 'Depth of the folded lobes and torn edges on each billow.' },
    tumble: { default: 0.9, min: 0.3, max: 1.6, about: 'How fast the dust folds tumble inside each rolling wave.' },
    motes: { default: 100, min: 40, max: 360, about: 'Number of sunlit dust motes drifting in the air.' },
    moteSize: { default: 0.06, min: 0.04, max: 0.11, about: 'Size of a dust mote in effect units.' },
  },
  variants: {
    sunsetDust: { about: 'Low sunset light turns the rolling billows amber and rose, rolling slowly.',
      colors: ['#ffb65c', '#c4553a', '#ff8a4c', '#fff0c8'], speed: 0.85,
      params: { waves: 3, width: 1.45, height: 1.08, travel: 2.3, billow: 1.1, tumble: 0.78, motes: 150, moteSize: 0.065 } },
    dustStorm: { about: 'A dense fast storm of rolling dust for harsh desert weather or a sand squall.',
      colors: ['#d9b27a', '#7a5a3a', '#bf9460', '#fff1d4'], speed: 1.25,
      params: { waves: 5, width: 1.85, height: 1.28, travel: 2.9, billow: 1.35, tumble: 1.25, motes: 320, moteSize: 0.08 } },
    morningHaze: { about: 'Fewer, smaller pale billows drift under a clear morning sun.',
      colors: ['#e0b06a', '#a87a4a', '#f5ca80', '#fff7e2'], speed: 0.7,
      params: { waves: 2, width: 1.05, height: 0.72, travel: 1.7, billow: 0.7, tumble: 0.5, motes: 70, moteSize: 0.045 } },
    moonlit: { about: 'Cold moonlit dust rolls across without a visible sun.',
      colors: ['#a9c9e8', '#4a6a94', '#cfe4ff', '#f4fbff'], speed: 0.8,
      parts: { sunGlow: { off: true } },
      params: { waves: 3, width: 1.25, height: 0.88, travel: 2.05, billow: 0.92, tumble: 0.7, motes: 110, moteSize: 0.055 } },
  },
  build(fx) { dustWaves(fx, false); },
  reduced(fx) { dustWaves(fx, true); },
});
