import { defineEffect, fade, keys } from '../../core/index.ts';
import { firShade, trailFir, woodlandTrail } from '../../shapes/sunlit-trail.ts';

function smooth(t: number): number {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.sunlit-trail',
  title: 'Sunlight spreading across a forest path',
  category: 'light',
  use: 'Centre on a forest path when a break in the clouds sends sunlight from the far bend to your feet.',
  find: {
    en: ['sunlight spreading across forest path', 'sun breaking through trees', 'sunlight advancing down a woodland trail', 'forest floor lighting up'],
    zh: ['阳光铺满林间小路', '阳光穿过树林', '林荫小道渐亮', '斑驳树影'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4, extent: 3.4, extentMax: 4.3,
  kind: 'lightcast', objects: ['path', 'firs'],
  params: {
    radius: { default: 3, min: 2.2, max: 3.8, about: 'Half-length of the clearing in ground units.' },
    span: { default: 0.29, min: 0.19, max: 0.39, about: 'Width of the trail as a fraction of the clearing.' },
    bend: { default: 0.19, min: 0.05, max: 0.27, about: 'Sideways reach of each bend in the trail.' },
    sweep: { default: 0.61, min: 0.36, max: 0.72, about: 'Fraction of the play spent bringing the sunlight forward.' },
    slope: { default: 0.48, min: -0.8, max: 0.85, about: 'Slant of the advancing light across the path.' },
    canopy: { default: 1, min: 0.55, max: 1.7, about: 'Fineness of leaf shadows in the sunlit patches.' },
    trees: { default: 4, min: 2, max: 5, about: 'Number of firs on each bank of the trail.' },
    height: { default: 0.45, min: 0.3, max: 0.56, about: 'Height of firs relative to the clearing radius.' },
    pollen: { default: 32, min: 10, max: 65, about: 'Number of drifting pollen grains caught by the light.' },
  },
  variants: {
    sunrise: { about: 'A slow amber dawn picks out the turns in a narrow trail.', colors: ['#ffac49', '#473358', '#ec7051', '#fff7b9'], params: { sweep: 0.72, span: 0.2, bend: 0.26, slope: 0.8 } },
    clearing: { about: 'Broad light quickly floods a straight path with only a few trees.', params: { trees: 2, bend: 0.06, span: 0.39, sweep: 0.4, canopy: 0.56, pollen: 55 } },
    moonbreak: { about: 'A cool opening on the opposite side lights a dense stand of firs.', colors: ['#88cfff', '#272453', '#6793cc', '#e8ffff'], params: { slope: -0.8, trees: 5, height: 0.55, pollen: 15 } },
  },
  build(fx) {
    const { radius, span, bend, sweep, slope, canopy, trees, height, pollen } = fx.p as Record<
      'radius' | 'span' | 'bend' | 'sweep' | 'slope' | 'canopy' | 'trees' | 'height' | 'pollen', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0.1, 5.6);
    const open = keys([0, 0], [0.09, 1], [0.8, 1], [0.96, 0], [1, 0]);
    const front = (u: number) => fx.reduced ? 0.38 - 1.36 * smooth(u / 0.8)
      : 1.03 - 2.24 * smooth((u - 0.055) / sweep);
    const ground = { bend, span, phase, slope, holes: canopy, reveal: open };
    const size = (u: number) => r * smooth((0.98 - u) / 0.065);
    fx.shape(woodlandTrail, { name: 'path', space: 'ground', size,
      color: 'secondary', color2: 'accent', color3: 'primary', p: ground });
    fx.shape(woodlandTrail, { name: 'sunlight', space: 'ground', size,
      color: 'gold', color2: 'primary', color3: 'core', glow: 0.23, p: { ...ground, sun: 1, front } });

    // Stand the firs in two staggered rows, leaving the bends clear on both sides.
    const n = Math.round(trees);
    const grow = (u: number) => smooth((open(u) - 0.45) / 0.55);
    for (const side of [-1, 1]) {
      fx.shape(firShade, { name: 'firs', space: 'ground', color: 'secondary', size,
        p: { side, height, count: n, bend, slope, front, grow, phase } });
    }
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const y = 0.62 - 1.18*i/(n-1) + 0.05*Math.sin(phase + i*3.7 + side);
        const x = side*(0.71 - 0.46*y*y + 0.05*Math.cos(2.1*i + phase)) + 0.32*bend*Math.sin(4.7*y + 0.28);
        const h = r * height * fx.rand.range(0.77, 1.08);
        const lit = (u: number) => smooth((y - slope*x - front(u) + 0.09) / 0.27);
        fx.mesh({ name: 'firs', geometry: 'spikes', pos: [x*r, y*r, 0], size: u => h*grow(u),
          color: 'accent', color2: 'secondary', color3: 'gold', rim: 0.15, variation: 0,
          fallback: { shape: trailFir, spec: {
            pos: u => [x*r, y*r + 0.5*h*grow(u)], size: [u => 0.39*h*grow(u), u => 0.5*h*grow(u)],
            color: 'secondary', color2: 'accent', color3: 'gold', p: { light: lit, lean: fx.rand.range(-0.11, 0.11) },
          } },
        });
      }
    }
    // The front catches successive pockets of suspended pollen, not a uniform shower.
    for (let i = 0; i < 2; i++) {
      const y = 0.34 - i*0.68;
      const x = bend*Math.sin(4.7*y + 0.28) - 0.06*y;
      const at = 4*(0.075 + sweep*(0.29 + 0.31*i));
      fx.field({ name: 'pollen', sprite: 'mote', space: 'ground', at, count: pollen * fx.intensity / 2,
        from3d: { shape: 'box', at: [r*x, r*y, r*0.13], w: 2.2*r*span, h: r*0.61, d: r*0.24 },
        life: [0.61, 1.04], emit: 0.38, size: [r*0.012, r*0.026], speed: fx.reduced ? 0.02 : [0.05, 0.23],
        gravityZ: 0.11, drag: 1, sizeOver: fade(0.23,0.4), color: ['gold', 'core', 'accent'], glow: 0.8 });
      fx.light({ name: 'sunlight', space: 'ground', pos: [x*r, y*r], radius: r*0.52, color: 'gold',
        intensity: u => 0.58 * open(u) * smooth((y - slope*x - front(u) + 0.2) / 0.4) });
    }
    fx.sound('sparkle', { at: 0.2 + sweep*1.3, volume: 0.24, pitch: 0.82 });
  },
});
