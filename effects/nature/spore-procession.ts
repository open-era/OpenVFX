import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { sporeCoat } from '../../shapes/spore-coat.ts';

type Params = 'count' | 'reach' | 'radius' | 'bend' | 'drift' | 'filament' | 'nucleus';
const tau = 2 * Math.PI;
const close = { size: keys([0, 1], [0.32, 0.52], [0.58, 0], [1, 0]) };

function procession(fx: Fx<Params>) {
  const { count, reach, radius, bend, drift, filament, nucleus } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const n = Math.max(4, Math.round(count * Math.sqrt(fx.intensity)));
  const offset = fx.rand.range(-0.42, 0.42);
  const gap = 2 * reach / n;
  // Every spore samples the same current, so even in the slow section no two can overtake.
  const height = (t: number) => bend * (Math.sin(tau * (1.32 * t - 0.16) + offset) + 0.12 * Math.sin(2 * tau * t - offset));
  const point = (t: number): [number, number] => [reach * (2 * t - 1), height(t)];
  for (let i = 0; i < n; i++) {
    const start = (i + fx.rand.range(0.41, 0.59)) / n;
    const phase = fx.rand.range(0, tau);
    const rank = i % 3;
    const size = Math.min(radius * fx.rand.range(0.9, 1.1), gap * 0.42) * (1 + 0.16 * fx.look.solid);
    const place = (u: number) => {
      if (calm) return start + 0.008 * Math.sin(tau * u);
      const t = (start + u) % 1;
      return t + drift * Math.sin(tau * t) / tau;
    };
    const pos = (u: number) => point(place(u));
    const angle = (u: number) => {
      const t = place(u);
      return Math.atan2(height(t + 0.005) - height(t - 0.005), 0.02 * reach);
    };
    const grow = (u: number) => {
      const t = place(u);
      const edge = Math.min(1, 8 * t, 8 * (1 - t));
      return edge * edge * (3 - 2 * edge);
    };
    const pulse = (u: number) => Math.sin(2 * tau * u + phase) * (calm ? 0.035 : 0.13);
    const gapScale = (u: number) => calm ? 1 : 1 + drift * Math.cos(tau * (start + u - 0.5 / n));
    const body = (u: number) => size * grow(u) * (1 + pulse(u)) * Math.sqrt(gapScale(u));
    // Three interleaved spore types let a game thin or recolour the line without breaking the path.
    fx.shape(sporeCoat, {
      name: rank === 0 ? 'lanterns' : rank === 1 ? 'ribbedSpores' : 'pearls', close, pos, rot: angle,
      size: [u => 3.6 * body(u), u => 3 * body(u)],
      color: rank === 0 ? 'primary' : rank === 1 ? 'secondary' : 'accent',
      color2: rank === 1 ? 'accent' : 'secondary', color3: 'core', glow: 0.54,
      p: { bloom: u => 0.74 + 1.4 * pulse(u), ribs: 5 + 2 * rank,
        nucleus: u => nucleus * (0.72 + pulse(u)), filament: filament * (rank === 1 ? 0.85 : 1) },
    });
  }
  fx.sound('sparkle', { loop: true, volume: 0.085, pitch: 0.78 });
}

export default defineEffect({
  id: 'nature.spore-procession',
  title: 'Glowing spores drifting single file',
  category: 'nature',
  use: 'Centre on a forest passage to lead the eye along a winding line of luminous spores drifting from left to right.',
  find: {
    en: ['glowing spores drifting single file', 'bioluminescent spores following each other', 'winding line of glowing pollen', 'spore procession'],
    zh: ['排成一列飘动的发光孢子', '沿曲线漂浮的荧光孢子', '一串发光花粉'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.55, extentMax: 3.5,
  kind: 'motes', objects: [], elemental: true,
  params: {
    count: { default: 10, min: 6, max: 14, about: 'Number of spores passing through the lane each cycle.' },
    reach: { default: 2.4, min: 1.8, max: 3.25, about: 'Distance from the centre to either end of the lane.' },
    radius: { default: 0.18, min: 0.1, max: 0.26, about: 'Spore radius before fitting each coat to the space ahead.' },
    bend: { default: 0.52, min: 0.08, max: 0.94, about: 'Height of the bends in the shared current.' },
    drift: { default: 0.18, min: 0.02, max: 0.38, about: 'How much the spores slow down halfway along the path.' },
    filament: { default: 1.74, min: 1.22, max: 2.04, about: 'Distance from the centre to the tip of the thread in spore radii.' },
    nucleus: { default: 0.62, min: 0.4, max: 0.82, about: 'Size of the luminous heart relative to its coat.' },
  },
  variants: {
    lanterns: { about: 'Large golden spores follow a deep bend at dusk.', colors: ['#ffbc43', '#b53f36', '#fff593'], speed: 0.68, params: { count: 6, bend: 0.88, radius: 0.21, nucleus: 0.75 } },
    pollen: { about: 'Bright green pollen runs quickly along a nearly straight line.', colors: ['#70c936', '#23736b', '#bfd82e'], speed: 1.4, params: { count: 12, bend: 0.16, radius: 0.16, filament: 1.28 } },
    undercurrent: { about: 'Blue spores with long violet threads drift back against the current.', colors: ['#439bf5', '#974ad0', '#6affef'], reverse: true, params: { reach: 2.65, radius: 0.22, filament: 2, drift: 0.34, count: 8 } },
  },
  build: procession,
  reduced: procession,
});
