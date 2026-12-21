import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { coatCrystal, coatWater, winterCoat } from '../../shapes/fur-thaw.ts';

function progress(t: number, start: number, span: number) {
  return ease.smooth(clamp01((t - start) / span));
}

export default defineEffect({
  id: 'ice.fur-thaw', title: 'Snowflakes melting on fur', category: 'ice',
  use: 'Place on the shoulder of an animal coming indoors as snow caught in its coat melts and soaks into the hairs.',
  find: {
    en: ['snowflakes melting on fur', 'snow crystals thawing on a pelt', 'wet fur after snowfall', 'snow melting into beads on animal hair'],
    zh: ['雪花在皮毛上融化', '动物绒毛上的雪化成水珠', '毛发上的冰晶融化', '积雪融入兽毛'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.7, extent: 2.05, extentMax: 2.45,
  kind: 'drops', objects: ['fur'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of snowflakes caught in the fur.' },
    span: { default: 1.94, min: 1.62, max: 2.34, about: 'Half width of the coat and its scatter of snow.' },
    locks: { default: 10, min: 6, max: 15, about: 'How finely the guard hairs divide into locks.' },
    sweep: { default: 0.15, min: -0.15, max: 0.29, about: 'Sideways bend of the hairs and the path of the meltwater.' },
    radius: { default: 0.43, min: 0.31, max: 0.53, about: 'Radius of the largest flake before the thaw.' },
    weight: { default: 0.084, min: 0.056, max: 0.105, about: 'Width of each ice branch relative to its crystal.' },
    thaw: { default: 0.84, min: 0.52, max: 1, about: 'Seconds for the branches to dissolve into one bead.' },
    stagger: { default: 0.83, min: 0.25, max: 0.97, about: 'Seconds between the first and last crystals starting to melt.' },
    bead: { default: 0.57, min: 0.39, max: 0.74, about: 'Size of the water beads relative to the dry flakes.' },
  },
  variants: {
    fox: { about: 'A few broad snow stars thaw slowly on swept russet fur.',
      params: { count: 3, sweep: 0.26, radius: 0.52, thaw: 1, locks: 7 },
      parts: { fur: { colors: ['#da6332', '#552943', '#ffc881'] }, flakes: { colors: ['#bceeff', '#548dc2', '#ffffff'] } } },
    sleet: { about: 'Small crystals quickly soak a close grey winter coat.',
      params: { count: 6, radius: 0.32, locks: 15, stagger: 0.35, thaw: 0.54, bead: 0.74 }, speed: 1.32,
      colors: ['#7ba2bc', '#283854', '#becfdd', '#f7ffff'] },
    moonlit: { about: 'Thick silver flakes leave large beads on dark fur combed to the left.',
      params: { sweep: -0.15, weight: 0.089, count: 4, bead: 0.73, stagger: 0.96 },
      colors: ['#5379ad', '#201c49', '#aa8add', '#e2ffff'], speed: 0.86 },
  },
  build(fx) {
    const { count, span, locks, sweep, radius, weight, thaw, stagger, bead } = fx.p as Record<
      'count' | 'span' | 'locks' | 'sweep' | 'radius' | 'weight' | 'thaw' | 'stagger' | 'bead', number>;
    const k = Math.sqrt(fx.intensity);
    const life = fx.duration;
    const n = Math.round(count);
    const calm = fx.reduced ? 0.15 : 1;
    const phase = fx.rand.next();
    const reveal = (u: number) => progress(u, 0, 0.08) * (1 - progress(u, 0.84, 0.13));
    const flex = (u: number) => 0.017 * calm * Math.sin(phase * 6 + u * 8);
    fx.shape(winterCoat, {
      name: 'fur', size: [u => span * k * reveal(u), u => 1.45 * k * reveal(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { sweep, locks, phase, flex },
    });

    // Crystals start lodged in alternating rows. Once the forks have melted, water wicks
    // along the direction of the guard hairs rather than falling through the coat.
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 1.04 + (fx.rand.next() - 0.5) * 0.052;
      const y = (i % 2 ? -0.14 : 0.35) - 0.42 * x * x + (fx.rand.next() - 0.5) * 0.105;
      const r = radius * k * (0.86 + 0.22 * fx.rand.next()) * Math.min(1, span * 2.8 / n);
      const turn = fx.rand.next() * 1.05;
      const at = 0.36 + stagger * ((i * (n - 1) + Math.floor(n / 2)) % n) / (n - 1);
      const melt = (u: number) => progress(u * life, at, thaw);
      const soak = (u: number) => progress(u * life, 1.54 + (at - 0.36) * 0.51 + 0.13 * thaw, 0.38);
      const wick = (u: number) => progress(u * life, at + 0.45 * thaw, thaw * 0.55 + 0.42);
      const contact = (u: number, slide: number): [number, number] => [
        span * k * reveal(u) * (x + flex(u) + slide * (sweep + 0.12 * x) * (1 - 1.18 * Math.abs(x))),
        1.45 * k * reveal(u) * (y - 0.38 * slide),
      ];
      fx.shape(coatCrystal, {
        name: 'flakes', pos: u => contact(u, 0), rot: u => turn + calm * 0.12 * melt(u),
        size: u => r * progress(u, 0.022, 0.086) * (1 - progress(melt(u), 0.21, 0.79)),
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0.22,
        p: { melt, weight },
      });
      fx.shape(coatWater, {
        name: 'meltwater', pos: u => contact(u, wick(u) * 0.59 * calm),
        size: u => r * bead * progress(melt(u), 0.18, 0.66) * (1 - soak(u)),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { pull: u => Math.sin(Math.PI * wick(u)) },
      });
    }
    fx.sound('rain', { volume: 0.09, pitch: 1.36 });
    fx.sound('pop', { at: 0.36 + thaw * 0.76, pitch: 1.8, volume: 0.065 });
  },
});
