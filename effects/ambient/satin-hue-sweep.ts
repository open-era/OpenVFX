import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { satinSweep } from '../../shapes/satin-hue-sweep.ts';
import { satinFloor } from '../../shapes/ambient-satin-hue-sweep-depth.ts';

type Controls = 'span' | 'length' | 'folds' | 'flare' | 'bands' | 'pace' | 'shine' | 'slant';

// The hanging cloth rests with its scalloped hem on the floor through the effect origin: the satinSweep quad's
// lowest hem reaches uv.y = -0.949, so lifting the quad by 0.92 of its half-height plants the hem at y = 0. The
// declared centre stays at the default lift, keeping the 2D projection of the cloth where it was.
const HEM_LIFT = 0.92;
const FLOOR = HEM_LIFT * 1.9;

function drape(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, length, folds, flare, bands, pace, shine, slant } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const seed = fx.rand.next();
    const size = [span * k, length * k] as const;
    const close = { size: keys([0, 1], [0.22, 0.89], [0.62, 0.17], [0.82, 0], [1, 0]) };
    const surface = {
      folds, flare, bands, shine, slant, seed,
      travel: (u: number) => calm ? 0.16 + 0.025 * Math.sin(TAU * u) : u * Math.round(pace),
    };
    // The cloak hangs upright over the floor: its hem rests on the floor at y = 0 and the cloth rises from there.
    const lift = HEM_LIFT * length * k;
    const layer = (z: number) => ({ facing: 'upright', pos: [0, lift, z * span * k], size, close } as const);
    // Ground spill: the washing colour pours off the hem onto the floor in front of it as a pool of the same dye
    // waves and sliding sheen, with a deep contact shade right under the hem.
    const hemUv = 0.18;
    const poolD = 0.13 * length * k;
    const poolW = 1.28 * span * k;
    const poolSize = [poolW, poolD] as const;
    const poolAt: [number, number] = [0, -hemUv * poolD];
    fx.shape(satinFloor, {
      name: 'colourWave', space: 'ground', pos: poolAt, size: poolSize, close,
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.3,
      p: { ...surface, hem: hemUv },
    });
    fx.shape(satinSweep, {
      name: 'satin', ...layer(0), color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 0 }, glow: 0,
    });
    fx.shape(satinSweep, {
      name: 'colourWave', ...layer(0.003), color: 'accent', color2: 'primary', color3: 'secondary',
      p: { ...surface, pass: 1 }, glow: 0.05,
    });
    fx.shape(satinSweep, {
      name: 'lustre', ...layer(0.008), color: 'core', color2: 'primary', color3: 'accent',
      p: { ...surface, pass: 2 }, glow: 0.24,
    });
    // Sheen glints peel off the polished folds and drift down the front of the cloth through real depth: born in a
    // box spanning the cloth's face and thickness, they slide toward the viewer with tilt and curl, fall with the
    // game's gravity and drift with its wind.
    fx.field({
      name: 'lustre', sprite: 'spark', rate: 20 * fx.intensity, life: [0.75, 1.35],
      from3d: { shape: 'box', at: [0, lift + 0.04 * length * k, 0.18 * span * k], w: 1.5 * span * k, h: 1.15 * length * k, d: 0.5 * span * k },
      dir: -Math.PI / 2, spread: 0.95, tilt: 0.48,
      speed: [0.14 * k, 0.46 * k], drag: 1.4, dragZ: 1.9,
      gravity: 0.2 * k,
      flow: { strength: 0.13 * k, z: 0.26 * k, scale: 0.55, scroll: 1.2 },
      size: [0.045 * k, 0.11 * k],
      sizeOver: keys([0, 0], [0.15, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
    // Dye motes spun off the descending colour wave trail through the air in front of the cloak, a softer second
    // layer of depth that falls and drifts with gravity and wind too.
    fx.field({
      name: 'colourWave', sprite: 'mote', rate: 13 * fx.intensity, life: [0.85, 1.4],
      from3d: { shape: 'box', at: [0, lift + 0.04 * length * k, 0.14 * span * k], w: 1.3 * span * k, h: 0.85 * length * k, d: 0.42 * span * k },
      dir: -Math.PI / 2, spread: 1.05, tilt: 0.42,
      speed: [0.1 * k, 0.34 * k], drag: 1.3, dragZ: 1.8,
      gravity: 0.14 * k,
      flow: { strength: 0.11 * k, z: 0.22 * k, scale: 0.5, scroll: 1.1 },
      size: [0.036 * k, 0.078 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.8], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.6,
    });
    // The sheen lights the scene around the hanging cloth, pulsing as each colour wave passes the hem.
    fx.light({
      name: 'lustre', color: 'accent', pos: [0, lift], radius: Math.max(2.6, 1.5 * span * k),
      intensity: (u: number) => (0.55 + 0.45 * Math.cos(TAU * (surface.travel(u) - 0.12))) * k * (calm ? 0.5 : 1),
    });
    fx.sound('whoosh', { loop: true, volume: 0.07, pitch: 0.8 });
  };
}

export default defineEffect({
  id: 'ambient.satin-hue-sweep',
  title: 'Colour flowing down satin',
  category: 'ambient',
  use: 'Centre on a hanging cloak or banner to send shifting colour down its polished folds while an enchantment lasts.',
  find: {
    en: ['hue shifting down shiny fabric', 'iridescent silk', 'colour washing down a cloak', 'satin sheen', 'shimmering drapery'],
    zh: ['光泽布料颜色向下渐变', '流光绸缎', '丝绸变色', '披风流光', '帷幕光泽'],
  },
  events: ['buff.luck'],
  timing: 'loop', duration: 5, release: 0.65,
  extent: 1.9, extentMax: 2.5, center: [0, FLOOR],
  kind: 'sweep', objects: ['satin'],
  params: {
    span: { default: 1.58, min: 1, max: 2.35, about: 'Half-width across the open hem in effect units.' },
    length: { default: 1.9, min: 1.25, max: 2.5, about: 'Half-height of the hanging cloth.' },
    folds: { default: 4.5, min: 2.5, max: 7, about: 'Number of lengthwise folds spreading out from the gathered edge.' },
    flare: { default: 0.25, min: 0.06, max: 0.48, about: 'How tightly the top gathers compared with the hem.' },
    bands: { default: 1.24, min: 0.75, max: 2.35, about: 'Number of colour waves visible down the cloth at once.' },
    pace: { default: 2, min: 1, max: 4, about: 'Number of waves passing the hem each cycle, rounded to whole waves.' },
    shine: { default: 0.48, min: 0.2, max: 0.9, about: 'Breadth of the silvery reflections across each fold.' },
    slant: { default: 0.12, min: -0.24, max: 0.31, about: 'Slope of each passing band from left to right.' },
  },
  variants: {
    peacock: { about: 'Green and sapphire gleams chase one another down a narrow silk scarf.', colors: ['#12cba0', '#243479', '#d6f363'], params: { span: 1.02, folds: 3.2, pace: 3, bands: 2.1 } },
    velvet: { about: 'A wide wine-red curtain catches a slow blush of light on deep pleats.', colors: ['#c52955', '#4d134b', '#ff9568'], params: { span: 2.26, flare: 0.08, folds: 6.5, pace: 1, shine: 0.22 } },
    moonCape: { about: 'A pale flared cape reflects a broad diagonal sweep of moonlight.', colors: ['#92b6ff', '#463a9c', '#6bfaf9'], params: { flare: 0.46, bands: 0.82, slant: -0.22, shine: 0.83 }, speed: 0.74 },
  },
  build: drape(false),
  reduced: drape(true),
});
