import { defineEffect, TAU } from '../../core/index.ts';
import { hoopSkin } from '../../shapes/hoop-skin.ts';

export default defineEffect({
  id: 'impact.hoop-skin-ripples',
  title: 'Wobbly hoop sends skin ripples',
  category: 'impact',
  use: 'Place at the centre of a stretched skin when its rim buckles and sends waves racing inward.',
  find: {
    en: ['wobbly hoop sends skin ripples', 'flexing rim', 'inward membrane waves', 'drum skin wobble', 'elastic hoop vibration'],
    zh: ['圆环晃动激起鼓面波纹', '鼓皮向内震荡', '弹性边框', '薄膜涟漪'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: 1.25, extent: 1.96, extentMax: 2.8,
  elemental: true, kind: 'rings', objects: ['hoop', 'skin'],
  params: {
    radius: { default: 1.45, min: 0.85, max: 1.95, about: 'Resting radius of the hoop.' },
    gauge: { default: 0.16, min: 0.09, max: 0.21, about: 'Thickness of the rim as a fraction of the radius.' },
    flex: { default: 0.17, min: 0.06, max: 0.22, about: 'How far the rim buckles out of round.' },
    lobes: { default: 3, min: 2, max: 5, about: 'Number of bends around the rim.' },
    waves: { default: 3.4, min: 2, max: 5, about: 'Number of wavelengths from rim to centre.' },
    crossing: { default: 0.53, min: 0.4, max: 0.67, about: 'Seconds for the first crest to reach the centre.' },
    flecks: { default: 12, min: 4, max: 24, about: 'Dust grains kicked loose where the waves meet.' },
  },
  variants: {
    loose: { about: 'A loose hide flaps in long waves between two large bends.', params: { lobes: 2, flex: 0.22, waves: 2, crossing: 0.66 }, speed: 0.86 },
    snare: { about: 'A small taut snare gives a fast shiver of fine ridges.', params: { radius: 0.94, flex: 0.085, gauge: 0.09, waves: 5, crossing: 0.4 }, speed: 1.25 },
    bass: { about: 'A heavy hoop heaves under a bass note and shakes loose more dust.', params: { radius: 1.9, gauge: 0.18, lobes: 4, flecks: 23 }, colors: ['#ef8142', '#612547', '#ffd471'] },
  },
  build(fx) {
    const { radius, gauge, flex, lobes, waves, crossing, flecks } = fx.p as Record<'radius' | 'gauge' | 'flex' | 'lobes' | 'waves' | 'crossing' | 'flecks', number>;
    const calm = fx.reduced;
    const R = radius * Math.sqrt(fx.intensity);
    const angle = fx.rand.angle();
    const time = calm ? 0.72 : crossing;
    const size = (u: number) => {
      const end = Math.min(1, Math.max(0, (u - 0.63) / 0.31));
      return R * 1.43 * (1 - end * end * (3 - 2 * end));
    };
    const p = {
      gauge, lobes: Math.round(lobes), waves: calm ? 2 : waves,
      twist: (u: number) => angle + (calm ? 0 : 0.95 * u),
      bend: (u: number) => flex * (calm ? 0.3 : Math.cos(TAU * 1.25 * u / (time * 0.86))) * (1 - u) ** 1.65,
      travel: (u: number) => 1.25 * u / time,
      strength: (u: number) => (calm ? 0.55 : 1) * (1 - u * u),
    };
    fx.shape(hoopSkin, { name: 'skin', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, part: 0 } });
    fx.shape(hoopSkin, { name: 'ripples', space: 'ground', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.25, p: { ...p, part: 1 } });
    fx.shape(hoopSkin, { name: 'hoop', space: 'ground', size, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, part: 2 } });
    fx.field({
      name: 'dust', at: time, sprite: 'mote', count: flecks * fx.intensity, life: [0.18, 0.39],
      from3d: { shape: 'cone', h: 0.09 * R, r: 0.14 * R }, speed: [0.7 * R, 1.65 * R],
      gravity: 5 * R, drag: 1.5, size: [0.025 * R, 0.052 * R], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.4,
    });
    fx.sound('hit', { pitch: 0.78, volume: 0.55 });
    fx.sound('hit', { at: time, pitch: 1.22, volume: 0.18 });
  },
});
