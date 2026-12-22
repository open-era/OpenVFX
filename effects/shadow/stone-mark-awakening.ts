import { defineEffect, keys } from '../../core/index.ts';
import { stoneMarks } from '../../shapes/stone-mark-awakening.ts';

export default defineEffect({
  id: 'shadow.stone-mark-awakening',
  title: 'Creeping shadow lighting stone marks',
  category: 'shadow',
  use: 'Play at the centre of a struck tablet to reveal its carved signs one by one in the passing shadow.',
  find: {
    en: ['creeping shadow lighting stone marks', 'runes glow under a moving shadow', 'carved tablet awakening', 'shadow reveals inscriptions'],
    zh: ['阴影爬过石刻', '暗影点亮符文', '石碑铭文发光', '石刻显形'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3, extent: 2.65, extentMax: 3.4,
  kind: 'shadow', objects: ['tablet', 'grooves'], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.35, about: 'Half span of the stone and inscription.' },
    depth: { default: 0.46, min: 0.34, max: 0.65, about: 'Height of the tablet relative to its span.' },
    count: { default: 5, min: 3, max: 6, about: 'Number of chiselled signs across the stone.' },
    cut: { default: 0.024, min: 0.016, max: 0.033, about: 'Thickness of the illuminated cuts.' },
    reach: { default: 0.16, min: 0.04, max: 0.29, about: 'Length of the fingers at the leading edge of the shadow.' },
    sweep: { default: 0.61, min: 0.39, max: 0.74, about: 'Fraction of the play spent crossing the tablet.' },
    grain: { default: 0.72, min: 0.15, max: 1, about: 'Roughness of the stone face and chipped edges.' },
  },
  variants: {
    tomb: { about: 'A tall weathered tombstone with three deep green signs.', colors: ['#74e3b9', '#304655', '#e7f991'], params: { count: 3, depth: 0.65, grain: 1, cut: 0.032 } },
    ember: { about: 'A quick ragged shadow kindles a dense row of orange cuts.', colors: ['#ff883c', '#632f4d', '#ffd04d'], params: { count: 6, sweep: 0.41, reach: 0.27 }, speed: 1.25 },
    moonlight: { about: 'A thin lunar shadow slowly reveals a narrow silver inscription.', colors: ['#a4c3ef', '#425692', '#eedbff'], params: { depth: 0.35, reach: 0.05, sweep: 0.74, grain: 0.29 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, depth, count, cut, reach, sweep, grain } = fx.p as Record<'radius' | 'depth' | 'count' | 'cut' | 'reach' | 'sweep' | 'grain', number>;
    const seed = fx.rand.angle();
    const span = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.09, span], [0.81, span], [0.89, span * 0.75], [0.975, 0]);
    const travel = 1 + reach * 1.56;
    const calm = fx.reduced;
    const front = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.065) / sweep));
      return calm ? 0.16 + 0.98 * t : travel * (2 * (t * 0.65 + 0.35 * t * t * (3 - 2 * t)) - 1);
    };
    const p = { seed, depth, count: Math.round(count), cut, reach: fx.reduced ? reach * 0.25 : reach, grain, front };
    const k = Math.sqrt(fx.intensity);
    const zScale = (u: number) => (size(u) / (span || 1)) * k;
    const tabletSlices = 11;
    const slabDepth = 0.55;
    // Extrude the chipped stone monument into a thick solid slab; grooves, shadow and runes sit proud in front.
    for (let s = tabletSlices - 1; s >= 0; s--) {
      const z = -slabDepth * (s / (tabletSlices - 1));
      fx.shape(stoneMarks, {
        name: 'tablet', size, facing: 'upright', pos: u => [0, 0, z * zScale(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 0 },
      });
    }
    fx.shape(stoneMarks, {
      name: 'shadow', size, facing: 'upright', pos: u => [0, 0, 0.02 * zScale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, layer: 1 },
    });
    fx.shape(stoneMarks, {
      name: 'grooves', size, facing: 'upright', pos: u => [0, 0, 0.036 * zScale(u)],
      color: 'primary', color2: 'secondary', glow: 0, p: { ...p, layer: 2 },
    });
    const soft = fx.look.edge > 0.2;
    fx.shape(stoneMarks, {
      name: 'runes', size, facing: 'upright', pos: u => [0, 0, 0.056 * zScale(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0 : 0.62,
      alpha: soft ? 0.55 : 1, p: { ...p, layer: 3 },
    });
    fx.shape(stoneMarks, {
      name: 'runes', size, facing: 'upright', pos: u => [0, 0, 0.092 * zScale(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.62, p: { ...p, layer: 3 },
    });
    fx.sound('hit', { volume: 0.34, pitch: 0.67 });
  },
});
