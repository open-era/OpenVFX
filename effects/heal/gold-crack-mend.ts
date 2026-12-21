import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Settings = 'length' | 'gap' | 'bend' | 'forks' | 'reach' | 'travel' | 'glint' | 'flakes';

function mend(fx: Fx<Settings>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const width = p.gap * k * (fx.look.theme.pixel ? 1.38 : 1.12);
  const settle = keys([0, 0.55], [0.09, 1], [0.62, 1], [0.86, 0.74], [1, 0]);
  const finishers: (() => void)[] = [];
  const cavity = fx.recoloured('crack') ? 'secondary' : 'dark';
  const outline = fx.recoloured('crack') ? 'secondary' : 'ink';
  const gold = fx.recoloured('inlay') ? 'primary' : 'gold';

  // Each vein has its own clock. At a junction the molten front divides,
  // so the hairline and its parent start filling at the very same point.
  function vein(nodes: Vec2[], start: number, travel: number, weight: number) {
    const path = (s: number): Vec2 => {
      const step = s * (nodes.length - 1);
      const i = Math.min(nodes.length - 2, Math.floor(step));
      const a = nodes[i]!, b = nodes[i + 1]!;
      return [lerp(a[0], b[0], step - i), lerp(a[1], b[1], step - i)];
    };
    const dur = fx.duration * 0.9;
    const progress = (u: number) => clamp01((u * dur - start) / travel);
    const head = (u: number) => calm ? 1 : progress(u);
    const w = width * weight;
    const band = {
      path, dur, segments: (nodes.length - 1) * 2,
      taper: (s: number) => (1 - s ** 3) * (0.92 + 0.13 * Math.cos(s * 22)),
    };
    // The dark cavity pinches to a fine border behind the gold.
    fx.ribbon({ ...band, name: 'crack', width: u => w * settle(u) * 1.47, color: outline, glow: 0 });
    fx.ribbon({ ...band, name: 'edges', tail: head, width: u => w * settle(u) * 1.12,
      color: ['secondary', 'accent', 'secondary'], glow: 0.08 });
    fx.ribbon({ ...band, name: 'crack', tail: head, width: u => w * settle(u) * 0.72, color: cavity, glow: 0 });
    fx.ribbon({ ...band, name: 'inlay', head, width: u => w * settle(u) * 1.14, color: gold, glow: 0.12 });
    fx.ribbon({ ...band, name: 'shine', head, width: u => w * settle(u) * 0.32,
      color: fx.recoloured('shine') ? ['accent', 'core', 'accent'] : ['core', 'gold', 'core', 'gold'], glow: 0.65 });

    const pos = (u: number) => path(calm ? 0.28 : u);
    const peak = keys([0, 0], [0.15, 1], [0.59, 0.76], [0.94, 0]);
    const r = p.glint * k * weight * (calm ? 0.56 : 1);
    finishers.push(() => {
      if (soft && weight === 1) {
        fx.shape(glow, { name: 'glint', at: start, dur: travel, pos, size: 1.55 * r,
          color: 'gold', color2: 'core', alpha: u => 0.65 * peak(u), glow: 1 });
      }
      fx.shape(burst, { name: 'glint', at: start, dur: travel, pos, size: u => r * peak(u),
        color: 'gold', color2: 'core', glow: 0.68, p: { spikes: 4, sharp: 2.6, inner: 0.15, jitter: 0 } });
    });
    if (weight === 1) {
      for (const s of [0.21, 0.54, 0.78]) {
        fx.sprites({ name: 'flakes', at: start + travel * s, from: { shape: 'point', at: path(s) },
          sprite: 'shard', count: p.flakes * fx.intensity, life: [0.26, 0.53],
          speed: calm ? 0.32 : [0.7, 2.8], gravity: -1.9, drag: 3,
          size: [0.038, 0.079], sizeOver: fall(0.15, ease.out), aspect: [1, 1.7],
          color: ['core', 'gold', 'accent'], glow: 0.3 });
      }
    }
  }

  for (const side of [-1, 1]) {
    const heights = side < 0 ? [0, 0.16, 0.07, 0.41, 0.39, 0.62, 0.54, 0.82]
      : [0, 0.29, 0.26, 0.47, 0.33, 0.68, 0.72, 0.94];
    const main: Vec2[] = heights.map((h, i) => [
      side * p.length * k * i / 7, i ? side * p.bend * k * (h + 0.2 * (fx.rand.next() - 0.5)) : 0,
    ]);
    for (const [j, index] of [2, 4, 5, 1].slice(0, Math.round(p.forks)).entries()) {
      const [x, y] = main[index]!;
      const dy = side * (j % 2 ? 1 : -1) * p.reach * k * (0.68 + 0.32 * fx.rand.next());
      const dx = side * (0.25 + 0.34 * fx.rand.next()) * Math.abs(dy);
      vein([[x, y], [x + dx * 0.31, y + dy * 0.46], [x + dx * 0.91, y + dy * 0.59],
        [x + dx, y + dy]], 0.08 + p.travel * index / 7, p.travel * 0.42, 0.74);
    }
    vein(main, 0.08, p.travel, 1);
  }
  for (const draw of finishers) draw();
  fx.sound('heal', { volume: 0.58 });
  fx.sound('sparkle', { at: 0.08 + p.travel, volume: 0.43 });
}

export default defineEffect({
  id: 'heal.gold-crack-mend',
  title: 'Gold lines healing a crack',
  category: 'heal',
  use: 'Center on a damaged surface to seal the branching split with glowing gold inlay.',
  find: {
    en: ['gold lines healing crack', 'kintsugi repair', 'mending a fracture', 'golden seam sealing a fissure'],
    zh: ['金缮修补', '金色裂缝愈合', '金线修复裂纹'],
  },
  events: ['pickup.health'],
  kind: 'branch',
  objects: [],
  timing: 'once',
  duration: 1.65,
  extent: 2.55,
  extentMax: 3.7,
  params: {
    length: { default: 2.1, min: 1.3, max: 2.9, about: 'Horizontal reach of each half of the split.' },
    gap: { default: 0.16, min: 0.09, max: 0.25, about: 'Width of the open fracture and gold fill.' },
    bend: { default: 1.1, min: 0.52, max: 1.55, about: 'Height of the steps along the crack.' },
    forks: { default: 3, min: 1, max: 4, about: 'Number of smaller veins on each side.' },
    reach: { default: 1.05, min: 0.51, max: 1.48, about: 'Length of the smaller veins.' },
    travel: { default: 0.76, min: 0.45, max: 1.03, about: 'Seconds for gold to reach the outer tips.' },
    glint: { default: 0.38, min: 0.2, max: 0.69, about: 'Radius of each traveling star of light.' },
    flakes: { default: 5, min: 2, max: 10, about: 'Gold flecks released at each turn.' },
  },
  variants: {
    glowingLine: { about: 'A narrow jade line glows as it seals a hairline crack.',
      colors: ['#36ffae', '#105468', '#f3ff94'], params: { forks: 1, bend: 0.54, gap: 0.11, glint: 0.58 } },
    porcelain: { about: 'A web of delicate silver veins restores a shattered tile.',
      colors: ['#bde6ff', '#454487', '#fffaff'], params: { forks: 4, reach: 1.48, gap: 0.1, travel: 1.02 } },
    jadeVeins: { about: 'Pale lights trace branching jade veins from the center out to their tips.',
      colors: ['#16cb8c', '#075c49', '#b3ffdb'], speed: 0.85,
      params: { length: 2.42, bend: 1.34, forks: 4, reach: 1.15, gap: 0.14, travel: 1, glint: 0.48 },
      parts: { flakes: { off: true }, edges: { colors: ['#188362', '#0b7255', '#4ebd89'] },
        glint: { colors: ['#8affcd', '#007c68', '#e2ffb5'] } } },
    quickPatch: { about: 'A thick copper weld closes a short split in a hurry.',
      colors: ['#ff8844', '#ac2841', '#ffec80'], speed: 1.5, params: { length: 1.38, gap: 0.24, flakes: 9 } },
    gasketLeak: { about: 'Thin slits of pale light leak along a long dark rubber gasket seam.',
      colors: ['#dff6ff', '#232830', '#7fe5ff'], speed: 0.9, stretch: [1.12, 0.58],
      params: { length: 2.7, gap: 0.12, bend: 0.52, forks: 1, reach: 0.51, travel: 0.62, glint: 0.2, flakes: 2 },
      parts: { flakes: { off: true }, crack: { size: 2.4 },
        glint: { colors: ['#e6f7ff', '#3c5361', '#7fe5ff'] } } },
  },
  build(fx) { mend(fx, false); },
  reduced(fx) { mend(fx, true); },
});
