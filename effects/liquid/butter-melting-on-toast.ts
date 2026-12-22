import { defineEffect, keys } from '../../core/index.ts';
import { butterPool, softButter, toastSlice } from '../../shapes/butter-melting-on-toast.ts';

export default defineEffect({
  id: 'liquid.butter-melting-on-toast',
  title: 'Butter melting on toast',
  category: 'liquid',
  use: 'Play at the centre of a hot slice of bread as a square of butter softens into a glossy pool.',
  find: {
    en: ['melting yellow spread on bread', 'butter melting on toast', 'hot buttered toast', 'pat of butter', 'margarine melting', 'breakfast bread slice'],
    zh: ['黄油在吐司上融化', '烤面包片', '融化的黄油', '早餐吐司', '面包上的黄色涂抹酱'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2.6,
  extent: 1.5,
  extentMax: 1.75,
  kind: 'liquid',
  objects: ['bread'],
  params: {
    slice: { default: 1.45, min: 1.12, max: 1.7, about: 'Half-size of the slice and its topping.' },
    crust: { default: 0.085, min: 0.045, max: 0.135, about: 'Width of the baked border around the soft crumb.' },
    pores: { default: 13, min: 7, max: 19, about: 'Number of air pockets across half the slice.' },
    toast: { default: 0.65, min: 0.24, max: 0.95, about: 'Depth of browning in the bread.' },
    pat: { default: 0.235, min: 0.17, max: 0.29, about: 'Initial half-width of the square of butter.' },
    height: { default: 0.135, min: 0.06, max: 0.2, about: 'Thickness of the pat before it starts to slump.' },
    spread: { default: 0.44, min: 0.33, max: 0.49, about: 'Reach of the melted butter across the toast.' },
    ripple: { default: 0.13, min: 0.04, max: 0.19, about: 'How unevenly the butter seeps into the bread.' },
    heat: { default: 1, min: 0.8, max: 1.6, about: 'How fast the square melts and the pool opens.' },
    gloss: { default: 0.74, min: 0.22, max: 1, about: 'Strength of the highlights on the butter.' },
  },
  variants: {
    lightlyToasted: { about: 'A small thick pat melts slowly into pale, thin-crusted bread.', params: { pat: 0.18, height: 0.19, heat: 0.8, toast: 0.25, crust: 0.05, spread: 0.34 } },
    sizzling: { about: 'A wide pat runs quickly across a dark, crunchy slice.', params: { toast: 0.95, crust: 0.13, pat: 0.28, spread: 0.49, ripple: 0.18, heat: 1.55 }, speed: 1.2 },
    honeyButter: { about: 'Rich amber honey butter leaves an especially shiny puddle.', parts: { pool: { colors: ['#ffa622', '#ab460c', '#ffeb89'] }, butter: { colors: ['#ffcd49', '#ca6613', '#fffacb'] } }, params: { ripple: 0.06, gloss: 1, height: 0.09, pat: 0.27 } },
    plateSpread: { about: 'A pat melts into a wide glossy pool spreading across a bare plate, with no bread beneath it.', parts: { bread: { off: true }, pool: { colors: ['#ffcf47', '#d18a14', '#fff3b8'] }, butter: { colors: ['#ffe17a', '#e3a32a', '#fffbe0'] } }, params: { slice: 1.7, spread: 0.49, pat: 0.2, height: 0.13, ripple: 0.11, heat: 1.15, gloss: 1 } },
  },
  build(fx) {
    const { slice, crust, pores, toast, pat, height, spread, ripple, heat, gloss } = fx.p as Record<
      'slice' | 'crust' | 'pores' | 'toast' | 'pat' | 'height' | 'spread' | 'ripple' | 'heat' | 'gloss', number>;
    const scale = slice * Math.sqrt(fx.intensity);
    const turn = fx.rand.range(-0.22, -0.08);
    const reveal = keys([0, 0.28], [0.09, 1], [0.77, 1], [0.84, 0.9], [0.95, 0.06], [0.98, 0]);
    const size = (u: number) => scale * reveal(u);
    const melt = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.1) * heat / 0.64));
      return t * t * (3 - 2 * t);
    };
    // Keep natural gold until styled; give each surface its own palette slot and real 3D thickness.
    const styled = fx.recoloured();
    for (const z of [-0.14, -0.112, -0.084, -0.056, -0.028, 0]) {
      fx.shape(toastSlice, {
        name: 'bread', facing: 'upright', pos: u => [0, 0, z * size(u)],
        dur: 2.6, size, rot: turn, glow: 0,
        color: fx.recoloured('bread', true) ? 'primary' : styled ? 'secondary' : 'gold', color2: 'secondary', color3: 'core',
        p: { crust, pores, toast },
      });
    }
    fx.shape(butterPool, {
      name: 'pool', facing: 'upright', pos: u => [0, 0, 0.018 * size(u)],
      dur: 2.6, size, rot: turn,
      color: fx.recoloured('pool', true) ? 'primary' : styled ? 'accent' : 'gold', color2: 'accent', color3: 'core',
      p: { reach: u => pat * 0.75 + (spread - pat * 0.75) * Math.sqrt(melt(u)), ripple, gloss, melt },
    });
    for (const z of [0.032, 0.052, 0.072, 0.092]) {
      fx.shape(softButter, {
        name: 'butter', facing: 'upright', pos: u => [0, 0, z * size(u) * (1 - melt(u))],
        dur: 2.6, size: u => size(u) * (1 - melt(u) ** 4), rot: turn, glow: 0,
        color: fx.recoloured('butter') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
        p: { pat: u => pat * (1 + 0.16 * melt(u)), height: u => height * (1 - melt(u)), melt, gloss },
      });
    }
    fx.sound('hit', { at: 0.18, volume: 0.15, pitch: 1.35 });
  },
});
