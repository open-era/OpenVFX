import { defineEffect, keys } from '../../core/index.ts';
import { paddlePrint, sandGlint } from '../../shapes/moonlit-turtle-tracks.ts';

export default defineEffect({
  id: 'footstep.moonlit-turtle-tracks',
  title: 'Moonlit turtle tracks',
  category: 'footstep',
  use: 'Place at the centre of a sea turtle trail to reveal paired flipper scrapes glinting in wet sand at night.',
  find: {
    en: ['turtle tracks gleam in moonlight', 'sea turtle flipper prints', 'moonlit beach crawl trail', 'shimmering turtle tracks in wet sand', 'paired flipper furrows'],
    zh: ['月光下闪亮的海龟足迹', '沙滩上的海龟爬痕', '海龟鳍肢印', '湿沙上发光的成对足印'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.6, extent: 2.05, extentMax: 2.95,
  kind: 'glints', objects: [], elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of paired flipper strokes along the trail.' },
    stride: { default: 0.86, min: 0.74, max: 1.08, about: 'Distance forward between successive pairs.' },
    reach: { default: 0.77, min: 0.56, max: 0.91, about: 'Outward reach of each paddle impression.' },
    gap: { default: 0.26, min: 0.17, max: 0.45, about: 'Distance from the belly drag to each flipper heel.' },
    curl: { default: 0.23, min: 0.09, max: 0.37, about: 'Forward bow of each hooked sand furrow.' },
    breadth: { default: 1, min: 0.68, max: 1.21, about: 'Breadth of sand pressed down by the flipper.' },
    lip: { default: 0.085, min: 0.04, max: 0.14, about: 'Thickness of the wet ridge reflecting moonlight.' },
    sweep: { default: 0.75, min: 0.38, max: 1.04, about: 'Seconds for the light to reach the last pair.' },
    glint: { default: 0.34, min: 0.16, max: 0.44, about: 'Length of the brightest rays on each wet edge.' },
  },
  variants: {
    hatchling: { about: 'A tiny hatchling leaves quick narrow strokes on its way to the surf.', scale: 0.74, speed: 1.28, params: { count: 5, gap: 0.18, reach: 0.57, stride: 0.75, breadth: 0.73, sweep: 0.42 } },
    fullMoon: { about: 'Wide silver rims and long glints catch a clear full moon.', colors: ['#8fc6ef', '#304978', '#dcfaff', '#ffffff'], params: { lip: 0.14, glint: 0.44, reach: 0.89, sweep: 1.03, count: 3 } },
    lowTide: { about: 'A heavy turtle drags deeply through long stretches of copper sand at low tide.', colors: ['#cc8655', '#663e42', '#ffd787'], params: { stride: 1.08, gap: 0.43, breadth: 1.2, glint: 0.17, curl: 0.35 }, speed: 0.82 },
  },
  build(fx) {
    const { count, stride, reach, gap, curl, breadth, lip, sweep, glint } = fx.p as Record<
      'count' | 'stride' | 'reach' | 'gap' | 'curl' | 'breadth' | 'lip' | 'sweep' | 'glint', number>;
    const k = Math.sqrt(fx.intensity);
    const pairs = Math.round(count);
    const length = (pairs - 1) * stride;
    const bend = fx.rand.range(-0.2, 0.2);
    const centre = (s: number) => bend * Math.sin(Math.PI * s) + 0.43 * (s - 0.5);
    // A single scalloped scrape follows the same ground curve as the paired flippers.
    const width = gap * 1.27 * k;
    fx.ribbon({
      name: 'bellyDrag', space: 'ground', dur: 2.15, segments: 36,
      path: s => [k * (centre(s) + 0.024 * Math.sin(s * pairs * 6.28)), k * length * (s - 0.5)],
      width: keys([0, 0], [0.06, width], [0.72, width], [1, 0]),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.38) * (0.83 + 0.17 * Math.cos(s * 6.28 * pairs)),
      head: keys([0, 0], [(sweep + 0.16) / 2.15, 1], [1, 1]), tail: keys([0, 0], [0.62, 0], [1, 1]),
      color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0.07,
    });
    for (let i = 0; i < pairs; i++) {
      const s = i / (pairs - 1);
      const start = s * sweep;
      fx.sound('step', { at: start, volume: 0.23, pitch: 0.79 + s * 0.18 });
      for (const side of [-1, 1]) {
        const size = reach * k * fx.rand.range(0.94, 1.04);
        const x = k * (centre(s) + side * gap) + side * 0.8 * size;
        const y = k * ((s - 0.5) * length + fx.rand.range(-0.048, 0.048));
        const at = start + (side > 0 ? 0.065 : 0);
        const dur = 1.82 + 0.66 * s - at;
        const curve = curl * fx.rand.range(0.91, 1.08);
        fx.shape(paddlePrint, {
          name: 'flippers', space: 'ground', pos: [x, y], at, dur, size,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
          p: { side, breadth, curve, lip, grain: fx.rand.range(0, 19),
            phase: keys([0, -0.24], [0.73 / dur, 1.28], [1, 1.28]),
            front: keys([0, -1.14], [0.21 / dur, 1.12], [1 - 0.53 / dur, 1.12], [1, -1.16]) },
        });
        // Alternate the sharpest glints across the trail as both rims catch the light.
        if (side === (i % 2 ? 1 : -1)) {
          const t = fx.rand.range(0.29, 0.83);
          const bow = 4 * t * (1 - t);
          const rim = 0.28 - 0.71 * t + curve * bow + breadth * Math.sqrt(bow) * (0.28 - 0.15 * t);
          const radius = glint * k * fx.rand.range(0.78, 1.12);
          fx.shape(sandGlint, {
            name: 'moonlight', space: 'ground', pos: [x + side * size * (1.62 * t - 0.8), y + size * rim],
            at: at + (t + 0.24) * 0.48 - 0.13, dur: 0.61, rot: fx.rand.range(-0.28, 0.28),
            size: keys([0, 0], [0.23, radius], [0.55, radius * 0.76], [1, 0]), color: 'core', color2: 'primary', glow: 0.54,
          });
        }
      }
    }
  },
});
