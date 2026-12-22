import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { meadowShaft } from '../../shapes/grass-sunbeams.ts';

const params = {
  count: { default: 4, min: 2, max: 6, about: 'Number of gaps in the canopy casting shafts of sunlight.' },
  span: { default: 1.68, min: 1.2, max: 2.1, about: 'Half the width of the grassy patch.' },
  height: { default: 3.1, min: 2.3, max: 3.7, about: 'Height of the illuminated air above the grass.' },
  slant: { default: 1.18, min: 0.35, max: 1.65, about: 'Horizontal distance the shafts travel on the way down.' },
  width: { default: 0.28, min: 0.16, max: 0.41, about: 'Width of the openings that let light through the leaves.' },
  flicker: { default: 0.82, min: 0.25, max: 1, about: 'Depth of the shifting shade as each gap closes.' },
  bladeHeight: { default: 1.03, min: 0.45, max: 1.34, about: 'Height of the tallest meadow grass.' },
  sway: { default: 0.13, min: 0.03, max: 0.29, about: 'Sideways travel of the grass tips in the breeze.' },
};

function meadow(calm: boolean) {
  return function build(fx: Fx<keyof typeof params>) {
    const { count, span, height, slant, width, flicker, bladeHeight, sway } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.12 : 1;
    const n = Math.round(count);
    const flat = fx.look.solid > 0;
    const close = {
      size: keys([0, 1], [0.32, 0.7], [0.66, 0], [1, 0]),
      alpha: keys([0, 1], [0.3, 1], [0.66, 0], [1, 0]),
    };
    const gaps = Array.from({ length: n }, (_, i) => {
      const phase = fx.rand.range(0, TAU);
      const x = span * ((i + fx.rand.range(0.35, 0.65)) / n * 1.76 - 0.74);
      const z = span * fx.rand.range(-0.34, 0.34);
      const breadth = width * fx.rand.range(0.77, 1.17);
      const length = height * fx.rand.range(0.8, 1);
      const foot = (u: number) => x + motion * 0.09 * Math.sin(TAU * u + phase);
      // A slow gap and a smaller leaf crossing it never black out the entire patch together.
      const opening = (u: number) => {
        const t = TAU * u;
        const shade = 0.5 + 0.31 * Math.sin(3 * t + phase) + 0.19 * Math.sin(7 * t - phase * 2);
        return 1 - flicker * (0.18 + motion * (shade - 0.18));
      };
      return { foot, z, breadth, length, opening };
    });

    for (const { foot, z, breadth, length, opening } of gaps) {
      const lean = slant * length / height;
      const box = 0.5 * lean + 2.15 * breadth;
      fx.shape(meadowShaft, {
        name: 'shafts', pos: u => [(foot(u) - lean * 0.5) * k, (0.09 + length * 0.5) * k, z * k],
        size: [box * k, length * 0.5 * k], facing: 'upright', color: 'gold', color2: 'accent', color3: 'secondary',
        glow: 0.72, p: { lean: lean * 0.5 / box, width: breadth / box, opening },
        close: { p: { opening: keys([0, 1], [0.66, 0], [1, 0]) }, alpha: keys([0, 1], [0.68, 0], [1, 0]) },
      });
      fx.shape(disc, {
        name: 'sunspots', pos: u => [foot(u) * k, 0.12 * k, z * k],
        size: [u => breadth * (0.63 + opening(u) * 1.85) * k, u => (0.075 + 0.18 * opening(u)) * k],
        facing: 'floor', color: 'primary', color2: 'gold', p: { radius: 0.52, hole: -0.1, bloom: 0.36 },
        alpha: flat ? 1 : u => 0.32 + 0.46 * opening(u), glow: 0.67, close,
      });
    }

    // Each tuft fans out in 3D from a single root. Its brightest blade catches its nearest gap.
    for (let i = 0; i < 11; i++) {
      const x = span * (i - 5) / 5 + fx.rand.range(-0.06, 0.06);
      const y = fx.rand.range(-0.09, 0.08);
      const tuftZ = span * fx.rand.range(-0.42, 0.42);
      const phase = x * 1.7 + fx.rand.range(-0.36, 0.36);
      const gap = gaps.reduce((a, b) => Math.abs(a.foot(0) - x) < Math.abs(b.foot(0) - x) ? a : b);
      for (let j = -1; j <= 1; j++) {
        const reach = bladeHeight * fx.rand.range(0.56, 1.05) * (j === 0 ? 1 : 0.75);
        const lean = j * fx.rand.range(0.19, 0.36) + fx.rand.range(-0.12, 0.12);
        const zLean = (j === 0 ? 0.08 : j * 0.22) * bladeHeight + fx.rand.range(-0.1, 0.1) * bladeHeight;
        const thick = fx.rand.range(0.15, 0.22);
        const blade = (s: number, u: number): readonly [number, number, number] => {
          const wind = sway * motion * Math.sin(TAU * u + phase + s * 0.58);
          const zWind = sway * motion * 0.42 * Math.cos(TAU * u + phase + s * 0.58);
          return [
            (x + s * (lean * (0.35 + s * 0.65) + s * wind)) * k,
            (y + reach * s) * k,
            (tuftZ + s * (zLean * (0.35 + s * 0.65) + s * zWind)) * k,
          ];
        };
        fx.ribbon({
          name: 'grass', path: blade, width: thick * k, segments: 6,
          taper: s => (1 - s) * (0.74 + 1.56 * s),
          color: j === 1 ? ['secondary', 'good', 'accent'] : ['good', 'good', 'primary'],
          glow: 0.04, close,
        });
        if (j === 0) {
          fx.ribbon({
            name: 'litTips', path: (s, u) => blade(0.98 - (1 - s) * 0.63 * gap.opening(u), u),
            width: u => thick * k * gap.opening(u) * 0.72, segments: 4,
            taper: s => 1 - s, color: ['accent', 'gold', 'core'], glow: 0.86, close,
          });
        }
      }
    }
    fx.sound('sparkle', { pitch: 0.78, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'light.grass-sunbeams',
  title: 'Flickering sunbeams in grass',
  category: 'light',
  use: 'Place at ground level in a clearing to let broken sunlight flicker across swaying grass until stopped.',
  find: {
    en: ['flickering sunbeams in grass', 'dappled sunlight on meadow grass', 'shafts of light through leaves', 'sunlit grass tips'],
    zh: ['草丛中闪烁的阳光', '草地上的斑驳阳光', '透过树叶的光束', '随风摇曳的草尖'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 4, release: 0.56,
  extent: 2.45, extentMax: 3.25, center: [0, 1.38],
  kind: 'lightcast', objects: ['grass'], params,
  variants: {
    sunrise: {
      about: 'Two broad amber shafts rake through high grass in the early morning.',
      colors: ['#ffbc53', '#71482c', '#ffe99b'], params: { count: 2, width: 0.41, slant: 1.65, bladeHeight: 1.08 },
    },
    highNoon: {
      about: 'A line of near-vertical slivers lights a closely cropped lawn.',
      params: { count: 6, slant: 0.35, width: 0.16, bladeHeight: 0.46, sway: 0.04 },
    },
    woodland: {
      about: 'Cool green shade breaks into restless patches in a gusty clearing.',
      colors: ['#97ed78', '#155653', '#f9ffa3'], speed: 1.24, params: { sway: 0.28, flicker: 1, height: 2.45, count: 3 },
    },
    crystalReeds: {
      about: 'Pale cyan and violet crystal reeds sway tall while six narrow shafts split the light into bright white shards.',
      colors: ['#7df0ff', '#c084ff', '#ffffff'], speed: 0.9, glow: 1.15,
      params: { sway: 0.29, slant: 1.65, width: 0.16, count: 6, bladeHeight: 1.34, flicker: 1 },
    },
  },
  build: meadow(false), reduced: meadow(true),
});
