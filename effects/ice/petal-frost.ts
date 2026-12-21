import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { petalRime } from '../../shapes/petal-rime.ts';

export default defineEffect({
  id: 'ice.petal-frost',
  title: 'Frost spreading across a petal',
  category: 'ice',
  use: 'Center on a flower petal as white frost climbs from its narrow base to the two lobes of its rim.',
  find: {
    en: ['white frost spreading across petal', 'flower petal freezing', 'fern ice creeping over blossom', 'frosted rose petal', 'rime on petals'],
    zh: ['白霜蔓延到花瓣', '花瓣结冰', '花瓣上的霜花', '玫瑰花瓣覆霜'],
  },
  events: ['spell.cast'],
  timing: 'once', elemental: true, duration: 2.4,
  extent: 2.22, extentMax: 2.82,
  kind: 'creep', objects: ['petal'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.45, about: 'Scale of the petal and its frost in world units.' },
    breadth: { default: 1, min: 0.7, max: 1.21, about: 'Spread of the two rounded shoulders of the petal.' },
    notch: { default: 0.14, min: 0.04, max: 0.26, about: 'Depth of the cleft in the upper rim.' },
    spreadTime: { default: 1.42, min: 0.82, max: 1.7, about: 'Seconds for frost to reach both lobes.' },
    rows: { default: 6, min: 3, max: 9, about: 'Number of pairs of fern ribs along the fold.' },
    needle: { default: 1, min: 0.5, max: 1.7, about: 'Thickness of the frost needles on each rib.' },
    crystals: { default: 6, min: 2, max: 12, about: 'Loose flecks shed as each bank of needles freezes.' },
  },
  variants: {
    whiteFrost: {
      about: 'White frost spreads across the petal in pearly fans without changing the flower color.',
      parts: {
        rime: { colors: { core: '#ffffff', accent: '#e1f6ff', primary: '#86adce' } },
        crystals: { colors: ['#98c6e6', '#e6faff', '#ffffff'] },
      },
      params: { rows: 7, needle: 1.25, crystals: 8 },
    },
    rose: { about: 'A broad rose petal whitens slowly under fine rime.', parts: { petal: { colors: ['#ff8596', '#a71953', '#ffceb3'] } }, params: { breadth: 1.18, rows: 9, needle: 0.65, spreadTime: 1.7 } },
    coldSnap: { about: 'A narrow petal freezes in a quick spray of coarse crystals.', params: { breadth: 0.74, spreadTime: 0.85, crystals: 12, needle: 1.65, rows: 4 }, speed: 1.24 },
    cherry: { about: 'A small deeply cleft blossom catches a few quiet flakes.', params: { radius: 1.4, notch: 0.26, crystals: 2, rows: 3 }, hue: 64, speed: 0.84 },
  },
  build(fx) {
    const { radius, breadth, notch, spreadTime, rows, needle, crystals } = fx.p as Record<
      'radius' | 'breadth' | 'notch' | 'spreadTime' | 'rows' | 'needle' | 'crystals', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const curl = fx.rand.range(0.035, 0.12);
    const rot = fx.rand.range(-0.52, -0.28);
    const dur = 2.32;
    const size = (u: number) => r * (0.78 + 0.22 * ease.outCubic(clamp01(u * 10)))
      * (1 - ease.smooth(clamp01((u - 0.78) / 0.22)));
    const front = (u: number) => -0.075 + 1.34 * clamp01((u*dur - 0.1) / spreadTime);
    const p = { breadth, notch, curl, front, rows: Math.round(rows), needle };
    fx.shape(petalRime, { name: 'petal', dur, size, rot, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...p, coat: 0 } });
    fx.shape(petalRime, { name: 'rime', dur, size, rot, material: 'ice', color: 'core', color2: 'accent', color3: 'primary',
      glow: 0.08, p: { ...p, coat: 1 } });

    // Crystals detach from the cupped lamina, starting low in the fold and ending at the raised shoulders.
    for (let i = 0; i < 7; i++) {
      const t = 0.18 + 0.11 * i;
      const lateral = (i % 2 ? 1 : -1) * (0.12 + 0.48*t) * fx.rand.range(0.88, 1.04);
      const x = lateral * breadth + curl*Math.sin(Math.PI*t);
      const y = 1.76*t - 0.88;
      const z = 0.68*lateral*lateral + 0.38*(t - 0.42)**2 - 0.055;
      const at = 0.1 + spreadTime * (t + 0.28*Math.abs(lateral) + 0.13) / 1.34;
      fx.field({ name: 'crystals', at, emit: 0.12, count: crystals * fx.intensity, sprite: 'shard',
        from3d: { shape: 'sphere', r: r*0.072, at: [r*(x*Math.cos(rot)-y*Math.sin(rot)), r*(x*Math.sin(rot)+y*Math.cos(rot)), r*z] },
        life: [0.24, 0.44], size: [0.023*r, 0.053*r], sizeOver: u => Math.sin(Math.PI*u),
        speed: [0.55*r, 1.48*r], gravity: 1.3*r, drag: 1.85, dragZ: 1.1,
        color: ['core', 'accent', 'primary'], glow: 0.58 });
    }
    fx.sound('hit', { at: 0.1 + 0.82*spreadTime, volume: 0.16, pitch: 1.8 });
  },
});
