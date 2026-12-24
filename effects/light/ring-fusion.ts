import { defineEffect, ease, fall, TAU } from '../../core/index.ts';
import { fusionLoop } from '../../shapes/ring-fusion.ts';

const life = 1.25;
const progress = (u: number, a: number, b: number): number => ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));

export default defineEffect({
  id: 'light.ring-fusion',
  title: 'Two bright rings merge',
  category: 'light',
  use: 'Place at the midpoint of two combining powers as their hollow rings meet and settle into one halo.',
  find: {
    en: ['two bright rings merge', 'halos fuse', 'glowing circles join', 'two rings become one', 'energy ring fusion'],
    zh: ['两个光环合并', '双环融合', '发光圆环合二为一', '能量环汇合'],
  },
  events: ['hit.light'], elemental: true, kind: 'rings', objects: [],
  timing: 'once', duration: life, extent: 2.25, extentMax: 3.4,
  params: {
    radius: { default: 0.8, min: 0.55, max: 1.08, about: 'Radius of each incoming ring in units.' },
    gap: { default: 0.82, min: 0.42, max: 1.45, about: 'Initial clear space between rims in ring radii.' },
    width: { default: 0.23, min: 0.14, max: 0.35, about: 'Thickness of the luminous band in ring radii.' },
    contact: { default: 0.36, min: 0.25, max: 0.47, about: 'Fraction of the play before the inner walls meet.' },
    swell: { default: 1.55, min: 1.2, max: 1.9, about: 'Radius of the final halo relative to each original ring.' },
    spin: { default: 0.68, min: 0.15, max: 1.25, about: 'Turns made by the paired highlights along the rims.' },
    sparks: { default: 12, min: 4, max: 26, about: 'Number of bright fragments shed at the join.' },
  },
  variants: {
    wedding: { about: 'Slender gold and rose bands drift together with just a few flecks of light.',
      colors: ['#ffbd3b', '#bd5919', '#ff828e', '#fffce6'], speed: 0.8,
      params: { width: 0.15, gap: 0.55, sparks: 5, spin: 0.25, contact: 0.44 } },
    overload: { about: 'Thick electric rims snap into a wide halo with a shower of sparks.',
      colors: ['#29daff', '#3731b9', '#ce4aff', '#f2ffff'], speed: 1.35,
      params: { gap: 1.2, width: 0.33, contact: 0.26, swell: 1.85, sparks: 25, spin: 1.16 } },
    compact: { about: 'A small, quick pair of close rings closes into a tight outline without debris.',
      scale: 0.7, speed: 1.45, params: { gap: 0.45, swell: 1.22, width: 0.28 }, parts: { sparks: { off: true } } },
    runnerSwarm: { about: 'A dense swarm of fast bright runners and tight spinning loops rushes together into one compact white-hot knot.',
      colors: ['#2ee6ff', '#ff3b9d', '#ffd166', '#fff8e8'], speed: 1.25, scale: 0.96, intensity: 1.15, glow: 1.02, particleSize: 1.16,
      params: { radius: 0.8, gap: 0.66, width: 0.28, contact: 0.42, swell: 1.2, spin: 1.25, sparks: 26 },
      parts: { sparks: { density: 1.4, size: 1.12, glow: 1.15 } } },
  },
  build(fx) {
    const { radius, gap, width, contact, swell, spin, sparks } = fx.p as Record<
      'radius' | 'gap' | 'width' | 'contact' | 'swell' | 'spin' | 'sparks', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const spacing = calm ? gap * 0.54 : gap;
    const box = 2.34 + spacing * 0.5 + width * 0.7;
    const phase = fx.rand.angle();
    const union = (u: number) => progress(u, contact, contact + 0.28);
    const close = (u: number) => 1 - progress(u, 0.76, 0.98);
    const params = {
      // The bridge reaches inward by neck / 4; first contact is at the outer edge of the band.
      offset: (u: number) => (1.055 + 0.5 * width + spacing * 0.5 * (1 - progress(u, 0.04, contact))) * (1 - union(u)) / box,
      neck: (u: number) => 0.22 * (1 - union(u)) / box,
      radius: (u: number) => (1 + (swell - 1) * union(u) + (calm ? 0 : 0.085 * Math.sin(Math.PI * union(u)))) / box,
      width: (u: number) => width * (1 + 0.28 * Math.sin(Math.PI * union(u))) / box,
      joined: union,
      phase: (u: number) => phase + TAU * spin * (calm ? 0.1 : 1) * u,
    };
    const size = (u: number) => r * box * (0.76 + 0.24 * progress(u, 0, 0.12)) * close(u);
    const alpha = (u: number) => progress(u, 0, 0.08) * close(u);
    fx.shape(fusionLoop, { name: 'rims', dur: life, size, alpha, p: params,
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.36 });
    fx.shape(fusionLoop, { name: 'filaments', dur: life, size, alpha, p: { ...params, lining: 1 },
      color: 'secondary', color2: 'secondary', color3: 'core', glow: 0.86 });

    // Split the seam into two fans that follow the receding tips of the opening.
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'sparks', at: contact * life, emit: 0.055, count: sparks * 0.5 * fx.intensity,
        from: { shape: 'point', at: [0, side * r * 0.13] }, sprite: 'spark',
        dir: side * Math.PI / 2, spread: 1.38, speed: calm ? [r, 2 * r] : [4.5 * r, 8.3 * r], drag: 2.5,
        life: [0.28, 0.49], size: [0.069 * r, 0.12 * r], aspect: [1.6, 3.8], sizeOver: fall(0.28, ease.in),
        color: ['core', 'accent', 'secondary'], glow: 0.85 });
    }
    fx.signal('merge', contact * life);
    fx.sound('hit', { at: contact * life, volume: 0.38 });
    fx.feel({ at: contact * life, zoom: 0.04 });
  },
});
