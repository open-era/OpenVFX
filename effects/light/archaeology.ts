import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { brushFront, wedgeField } from '../../shapes/light-wedges.ts';

/** One round of strokes. 6 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 6;
const RELEASE = 0.5;
/** Half-sizes of the tablet in units. */
const AW = 2;
const AH = 1.2;
/** Places along each stroke where the brush lifts a puff of grit. */
const STATIONS = 6;

export default defineEffect({
  id: 'light.archaeology',
  title: 'Brushing a tablet clean',
  category: 'light',
  use: 'A brush clears the dust from a find: play it over a tablet, a wall or a relic while it is being excavated, and stop it when the cleaning ends.',
  find: {
    en: ['archaeology', 'brush reveal', 'excavation', 'clay tablet', 'cuneiform', 'dust brush', 'uncover relic', 'raking light', 'dig site'],
    zh: ['考古', '刷尘', '挖掘', '泥板', '楔形文字', '显露文物', '侧光'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.5,
  extentMax: 4.2,
  kind: 'creep',
  objects: ['brush'],
  params: {
    passes: { default: 2, min: 1, max: 3, about: 'Strokes of the brush in each round, going to and fro, each cleaning its own rows of marks. Rounded to a whole number.' },
    columns: { default: 6, min: 3, max: 8, about: 'Marks across the tablet. Rounded to a whole number.' },
    rows: { default: 3, min: 2, max: 4, about: 'Rows of marks down the tablet. Rounded to a whole number.' },
    markSize: { default: 1, min: 0.6, max: 1.3, about: 'Size of each wedge, as a share of its cell.' },
    rake: { default: 0.5, min: 0.15, max: 0.85, about: 'How low the raking light is: low shows mostly lit faces, high leaves each wedge mostly in shadow.' },
    brush: { default: 0.16, min: 0.08, max: 0.5, about: 'Half-width of the brush, in units: a stiff narrow brush or a soft wide one.' },
    sweep: { default: 0.8, min: 0.5, max: 0.9, about: 'Share of each round spent brushing: low is quick strokes then a long look, high is slow steady strokes.' },
    dust: { default: 24, min: 0, max: 60, about: 'Puffs of grit lifted along each stroke; 0 for none.' },
  },
  variants: {
    emerald: {
      about: 'A jade tablet found in a damp tomb: green marks, a narrow stiff brush and a fine haze.',
      colors: ['#3ddc97', '#116b4c', '#c8ffe6'], params: { brush: 0.1, rake: 0.4, dust: 16, markSize: 0.85 },
    },
    vault: {
      about: 'A sealed treasury wall: big gold marks, three slow strokes and a thick cloud of dust.',
      colors: ['#ffc93c', '#7a4a00', '#fff2b0'], params: { passes: 3, markSize: 1.25, columns: 4, rows: 3, sweep: 0.9, dust: 55, brush: 0.4 },
    },
    quick: {
      about: 'A hurried dig: one fast stroke over a crowded tablet of small marks, with little dust.',
      params: { passes: 1, columns: 8, rows: 4, markSize: 0.7, sweep: 0.55, dust: 8, brush: 0.1 }, speed: 1.3,
    },
    ghost: {
      about: 'Cold light on bone-white marks: wide soft strokes, long shadows and no grit.',
      colors: ['#d8e8ff', '#26406e', '#ffffff'], params: { brush: 0.45, rake: 0.8, dust: 0, sweep: 0.7 }, parts: { grit: { off: true } },
    },
  },
  build(fx) {
    const passes = Math.max(1, Math.round(fx.p.passes));
    const cols = Math.max(1, Math.round(fx.p.columns));
    const rows = Math.max(1, Math.round(fx.p.rows));
    const sweep = fx.p.sweep;
    const win = sweep / passes;
    const k = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
    // Unrecoloured: a clay and gold tablet with its shadow in the theme's shadow colour. Given colours, each part takes
    // its own roles so every colour of a list shows.
    const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
    const litFace = own('marks', 'primary', 'gold');
    const shadow = own('marks', 'secondary', 'dark');
    const edge = own('marks', 'accent', hot);

    // Where the front of stroke j is, at layer time u (0..1) of the round: its place across the tablet, 0 left, 1 right.
    const front = (u: number): { j: number; x01: number; vis: number } => {
      const j = Math.min(passes - 1, Math.floor(u / win));
      const lu = (u - j * win) / win;
      // Out of a stroke the brush waits where the first one starts, so the round joins up with the next.
      if (u >= sweep || lu < 0 || lu > 1) return { j, x01: -0.05, vis: 0 };
      const x = lu * 1.1 - 0.05;
      return { j, x01: j % 2 === 0 ? x : 1 - x, vis: Math.min(1, lu / 0.08, (1 - lu) / 0.08) };
    };
    const brushX = (u: number): number => (front(u).x01 * 2 - 1) * AW;

    // ---- the marks, coming up on the ground tablet as the brush passes
    const brushJitter = fx.rand.range(-0.04, 0.04);
    fx.shape(wedgeField, {
      name: 'marks', space: 'ground', pos: [0, 0, 0.025], size: [AW * 1.1, AH * 1.15], color: litFace, color2: shadow, color3: edge, glow: 0.6,
      p: { cols, rows, size: fx.p.markSize, rake: fx.p.rake, passes, sweep, fade: 1, halfW: AW, halfH: AH },
      close: { size: keys([0, 1], [0.8, 0]), p: { fade: keys([0, 1], [0.7, 0]) } },
    });

    // ---- the brush: a pale ragged band travelling across the lying tablet
    fx.shape(brushFront, {
      name: 'brush', space: 'ground', size: [AW * 0.5, AH * 1.15], pos: (u) => [brushX(u) + brushJitter, 0, 0.075], color: own('brush', 'secondary', hot), color2: own('brush', 'primary', 'gold'), glow: 0.5,
      p: { width: (u) => fx.p.brush * front(u).vis, height: AH * 1.05 },
      close: { size: keys([0, 1], [0.6, 0]) },
    });

    // ---- grit lifted up off the tablet where the brush has just been, in one burst at each station along each stroke
    for (let j = 0; j < passes; j++) {
      for (let i = 0; i < STATIONS; i++) {
        const lu = (i + 0.5) / STATIONS;
        const x01 = j % 2 === 0 ? lu : 1 - lu;
        const at = (j * win + win * lu) * PERIOD;
        const x = (x01 * 2 - 1) * AW;
        const count = (fx.p.dust / STATIONS) * k;
        if (count > 0) {
          fx.sprites({
            name: 'grit', space: 'ground', at, sprite: 'puff', count, emit: 0.15, life: [0.6, 1.0],
            from: { shape: 'line', from: [x, -AH * 0.8], to: [x, AH * 0.8] },
            depthOffset: (pt) => 0.08 + pt.u * (0.55 + pt.r[3] * 0.65),
            dir: Math.PI / 2, spread: 1.6, speed: [0.15, 0.5], gravity: -0.1, drag: 0.8,
            size: [0.1, 0.2], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.6]), alphaOver: fade(0.1, 0.6), alpha: 0.7,
            color: own('grit', 'accent', hot), glow: 0.4, close: { size: keys([0, 1], [0.4, 0]) },
          });
        }
      }
    }

    // A low warm light that rakes across the find while it is being brushed.
    fx.light({
      name: 'light', space: 'ground', color: own('marks', 'primary', 'gold'), pos: [-AW * 0.8, 0.3], radius: AW * 2.6,
      intensity: (u) => 0.4 + 0.3 * front(u).vis,
    });

    fx.sound('sweep', { volume: 0.25 });
  },
});
