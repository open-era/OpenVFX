import { defineEffect } from '../../core/index.ts';
import { forgedHook, waxRun } from '../../shapes/iron-hook-wax.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export default defineEffect({
  id: 'liquid.iron-hook-wax',
  title: 'Wax dripping down an iron hook',
  category: 'liquid',
  use: 'Place at the centre of a hanging hook’s bend as warm wax runs down the shank and drips off the bottom.',
  find: {
    en: ['wax dripping down iron hook', 'molten candle wax on a metal hook', 'tallow running down a curved hook', 'sticky wax drops'],
    zh: ['蜡油沿铁钩滴落', '金属挂钩上的烛泪', '融蜡顺着弯钩流下'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 3.6, extent: 1.85, extentMax: 2.2,
  kind: 'drops', objects: ['hook'],
  params: {
    bend: { default: 0.56, min: 0.41, max: 0.77, about: 'Radius of the curved iron below the shank.' },
    gauge: { default: 0.127, min: 0.091, max: 0.17, about: 'Half the thickness of the forged bar.' },
    eye: { default: 0.23, min: 0.19, max: 0.31, about: 'Radius of the suspension eye.' },
    thickness: { default: 0.105, min: 0.074, max: 0.142, about: 'Width of the wax ridge and size of each drop.' },
    travel: { default: 1.08, min: 0.68, max: 1.42, about: 'Seconds for the wax front to reach the bend.' },
    count: { default: 2, min: 1, max: 4, about: 'Number of beads that pull free of the hook.' },
    stretch: { default: 0.23, min: 0.14, max: 0.32, about: 'Length of the neck just before a bead separates.' },
    fall: { default: 6.1, min: 3.2, max: 7.2, about: 'Downward acceleration after the wax breaks free.' },
  },
  variants: {
    beeswax: { about: 'Heavy honey-coloured wax hangs from a broad hook in one long drop.',
      colors: ['#ffbc44', '#394252', '#d97620', '#fff1b0'], params: { count: 1, bend: 0.72, thickness: 0.14, stretch: 0.31 } },
    sealingWax: { about: 'Red sealing wax creeps down a thick blackened hook.',
      colors: ['#d62c42', '#343344', '#85132b', '#ffa085'], params: { gauge: 0.17, travel: 1.42, bend: 0.46 } },
    hotTallow: { about: 'A thin pale run beads up rapidly on a narrow wire hook.',
      colors: ['#f6e8c3', '#465264', '#cf9657', '#fff9ea'], params: { gauge: 0.092, travel: 0.71, count: 4, thickness: 0.078, stretch: 0.15 } },
  },
  build(fx) {
    const { bend, gauge, eye, thickness, travel, count, stretch, fall } = fx.p as Record<
      'bend' | 'gauge' | 'eye' | 'thickness' | 'travel' | 'count' | 'stretch' | 'fall', number>;
    const drift = fx.rand.range(0, 6.28);
    const start = 1.04 - eye + fx.rand.range(-0.055, 0.055);
    const wax = thickness * (0.76 + 0.24 * Math.sqrt(fx.intensity));
    const drops = Math.round(count);
    const reach = stretch * (fx.reduced ? 0.6 : 1);
    const arrive = travel + 0.14;
    const interval = (2.66 - arrive) / drops;
    const dropSize = wax * (1.04 + 0.32 * smooth((interval - 0.28) / 0.31));
    const size = (u: number) => 1.8 * smooth(u / 0.06) * smooth((0.99 - u) / 0.12);
    const phase = (u: number) => (u * fx.duration - arrive) / interval;
    const bead = (u: number) => {
      const t = phase(u);
      if (t < 0) return 0;
      const cycle = t - Math.floor(t);
      return t >= drops ? 0.24 * smooth((t - drops) * 3) : 0.52 * smooth(cycle * 1.5) + 0.48 * cycle ** 4;
    };

    fx.shape(forgedHook, { name: 'hook', size, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { bend, gauge, eye } });
    fx.shape(waxRun, { name: 'wax', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { bend, gauge, thickness: wax, drift, start, reach, bead,
        front: u => smooth((u * fx.duration - 0.14) / travel) } });

    // Release the pendant from the surface facing the viewer, not the centre of the bar.
    for (let i = 1; i <= drops; i++) {
      const at = arrive + interval * i;
      fx.field({ name: 'droplets', at, sprite: 'drop', count: Math.max(1, Math.round(fx.intensity)),
        from3d: { shape: 'sphere', at: [0, -bend - gauge - reach, gauge * 0.68], r: wax * 0.19 },
        speed: [0.02, 0.1], gravity: fx.reduced ? fall * 0.3 : fall, drag: 0.36,
        life: 0.52, size: dropSize, rot: -Math.PI / 2, aspect: 1.19,
        sizeOver: u => smooth((1 - u) / 0.34), color: ['core', 'primary', 'primary'], glow: 0 });
      fx.sound('pop', { at, volume: 0.1, pitch: fx.rand.range(0.69, 0.83) });
    }
  },
});
