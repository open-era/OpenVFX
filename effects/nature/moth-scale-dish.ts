import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { specimenDish, wingScale } from '../../shapes/moth-scale-dish.ts';

const turn = 2 * Math.PI;
type Knob = 'radius' | 'depth' | 'count' | 'length' | 'curl' | 'drift' | 'tilt' | 'lip';

function specimen(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { radius, depth, count, length, curl, drift, tilt, lip } = fx.p as Record<Knob, number>;
    const span = radius * Math.sqrt(fx.intensity);
    const closeScale = (u: number) => Math.pow(Math.max(0, 1 - 1.9*Math.max(0, u - 0.35)), 2);
    const close = { size: closeScale };
    const offset = fx.rand.angle();
    // Lay the glass dish flat in 3D with a raised rim and bobbing scales inside; 2D ignores space/z.
    fx.shape(specimenDish, {
      name: 'dish', space: 'ground', pos: [0, 0, 0.02], size: [span, span*tilt], close,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
      p: { depth, lip, gleam: u => (calm ? 0.012 : 0.09)*Math.sin(turn*u + offset), rimOnly: 0 },
    });
    fx.shape(specimenDish, {
      name: 'dish', space: 'ground', pos: [0, 0, 0.22], size: [span, span*tilt], close,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { depth, lip, gleam: u => (calm ? 0.012 : 0.09)*Math.sin(turn*u + offset), rimOnly: 1 },
    });

    // Distribute specimens along a spiral. A slow current moves the two banks
    // together, but the flexible ends roll through the light at different times.
    const total = Math.max(4, Math.round(count*Math.min(1, Math.sqrt(fx.intensity))));
    const spacing = Math.min(1, Math.sqrt(11/total)) * Math.min(1, Math.sqrt(tilt/0.77));
    for (let i = 0; i < total; ++i) {
      const small = i % 3 === 1;
      const phase = fx.rand.angle();
      const start = offset + 2.4*i + fx.rand.range(-0.18, 0.18);
      const lane = 0.59*Math.sqrt((i + 0.35)/total);
      const cant = fx.rand.range(-0.65, 0.65);
      const size = length*span*spacing*(small ? 0.57 : 1)*fx.rand.range(0.86, 1.1);
      const bend = curl*fx.rand.range(0.76, 1);
      const wave = (u: number) => turn*u + phase;
      const angle = (u: number) => start + (calm ? 0.035 : drift)*(Math.sin(turn*u + offset) + 0.18*Math.cos(wave(u)));
      fx.shape(wingScale, {
        name: small ? 'flecks' : 'scales',
        space: 'ground',
        close: { size: u => Math.max(0, 1 - u*(small ? 3.8 : 2.9)) },
        pos: u => {
          const a = angle(u);
          const r = lane + (calm ? 0.005 : 0.036)*Math.sin(wave(u));
          return [span*r*Math.cos(a), span*tilt*(r*Math.sin(a) + depth*0.32), 0.13 + (small ? 0.045 : 0) + (calm ? 0.008 : 0.055)*Math.sin(wave(u))];
        },
        size, rot: u => angle(u) + Math.PI/2 + cant + (calm ? 0.03 : 0.31)*Math.sin(wave(u)),
        color: small || i%2 ? 'accent' : 'primary', color2: i%2 ? 'primary' : 'secondary', color3: 'core',
        glow: 0.08,
        p: {
          bend: u => bend*(0.54 + (calm ? 0.06 : 0.46)*Math.sin(wave(u))),
          tilt: u => 0.82 + (calm ? 0.035 : 0.18)*Math.cos(wave(u)),
          sheen: u => 0.64 + (calm ? 0.06 : 0.49)*Math.sin(wave(u) + 0.9),
        },
      });
    }
    fx.sound('sparkle', { volume: 0.16, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'nature.moth-scale-dish',
  title: 'Moth scales curling in a dish',
  category: 'nature',
  use: 'Place at the centre of a magnified specimen dish as loose wing scales curl and turn in the liquid.',
  find: {
    en: ['moth scales curving in dish', 'curling moth wing scales', 'iridescent wing dust', 'petri dish specimen', 'insect scales under a microscope'],
    zh: ['培养皿里的飞蛾鳞片', '弯曲的蛾翅鳞片', '显微镜下的翅粉', '漂浮的鳞粉'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.6, extentMax: 3.35,
  kind: 'motes', objects: ['dish'],
  params: {
    radius: { default: 2.65, min: 1.9, max: 3.4, about: 'Half-span of the dish and the current inside it.' },
    depth: { default: 0.16, min: 0.09, max: 0.23, about: 'Height of the clear side wall below the rim.' },
    count: { default: 11, min: 6, max: 14, about: 'Number of wing scales including smaller broken flecks.' },
    length: { default: 0.179, min: 0.125, max: 0.217, about: 'Length of each fan relative to the dish.' },
    curl: { default: 0.55, min: 0.12, max: 0.76, about: 'How far the comb tips bend away from the stalk.' },
    drift: { default: 0.93, min: 0.26, max: 1.6, about: 'Angular travel of the current on each swing, in radians.' },
    tilt: { default: 0.77, min: 0.6, max: 0.93, about: 'Opening of the ellipse when viewed from above.' },
    lip: { default: 0.03, min: 0.017, max: 0.045, about: 'Thickness of the rolled glass rim.' },
  },
  variants: {
    closeStudy: { about: 'A few large, tightly curled specimens move slowly beneath the lens.', speed: 0.6, params: { length: 0.217, count: 8, curl: 0.75, drift: 0.32, tilt: 0.92 } },
    pollen: { about: 'Fine copper wing dust rides a brisk current in a low dish.', colors: ['#ffb436', '#954331', '#ffe993'], speed: 1.4, params: { count: 14, length: 0.15, drift: 1.55, tilt: 0.66 } },
    moonDust: { about: 'Silver and lilac scales turn freely over an existing slide without the dish.', colors: ['#b8cfff', '#6556b5', '#edb2ff'], parts: { dish: { off: true } }, params: { count: 13, curl: 0.36, tilt: 0.88 } },
    hotBroth: {
      about: 'Large rosy slices curl slowly in a shallow bowl of golden simmering broth.',
      speed: 0.85,
      params: { radius: 2.7, depth: 0.21, count: 8, length: 0.217, curl: 0.72, drift: 0.58, tilt: 0.84, lip: 0.042 },
      parts: {
        flecks: { off: true },
        dish: { colors: ['#e8ad55', '#96501f', '#ffe8b8'] },
        scales: { colors: ['#b9442f', '#6f251d', '#ffcf9f'] },
      },
    },
  },
  build: specimen(false),
  reduced: specimen(true),
});
