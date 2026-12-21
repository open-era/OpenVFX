import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { snippedHerb } from '../../shapes/nature-cut-herb-fade.ts';

type Param = 'count' | 'length' | 'breadth' | 'fan' | 'split' | 'twist' | 'fadeStart' | 'flecks';

export default defineEffect({
  id: 'nature.cut-herb-fade', title: 'Cut herb leaves fading away', category: 'nature',
  use: 'Play at the base of a bunch of herbs when a harvest or a chop cuts the leaves and the pieces vanish.',
  find: {
    en: ['cut herb leaves fading away', 'chopped herbs disappearing', 'snipped mint leaves', 'harvest leaf dissolve', 'basil cuttings fade'],
    zh: ['切下的香草叶逐渐消失', '草药叶片切开消散', '薄荷叶切碎', '采集草药', '罗勒叶淡出'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.2, extent: 1.65, extentMax: 2.25,
  kind: 'debris', objects: [],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Leaves in the bunch before the cut.' },
    length: { default: 0.85, min: 0.61, max: 1.03, about: 'Half length of the longest blade in units.' },
    breadth: { default: 0.46, min: 0.31, max: 0.56, about: 'Width of the blades relative to their length.' },
    fan: { default: 1.12, min: 0.74, max: 1.54, about: 'Angle in radians from the middle to the outer leaves.' },
    split: { default: 0.4, min: 0.17, max: 0.67, about: 'Distance the severed tips travel away from the cut.' },
    twist: { default: 0.48, min: 0.12, max: 0.94, about: 'Turn of the leaf pieces in radians as they separate.' },
    fadeStart: { default: 0.32, min: 0.19, max: 0.52, about: 'Fraction of each leaf’s life before it starts drying away.' },
    flecks: { default: 16, min: 6, max: 28, about: 'Small shreds scattered along the cut.' },
  },
  variants: {
    basil: { about: 'Two broad basil leaves part slowly after a gentle snip.', colors: ['#74c942', '#236340', '#e4fb94'],
      params: { count: 2, breadth: 0.56, length: 1.01, fan: 0.77, twist: 0.21, flecks: 7 }, speed: 0.8 },
    mince: { about: 'A quick chop scatters a handful of narrow leaves into tiny shreds.', speed: 1.44,
      params: { count: 5, breadth: 0.32, length: 0.65, fan: 1.48, split: 0.56, flecks: 28, fadeStart: 0.21 } },
    driedSage: { about: 'Brittle silver sage flakes away in a loose twisting fan.', colors: ['#b1c49e', '#5b7563', '#ffe4a1'],
      params: { fan: 1.4, split: 0.61, twist: 0.91, fadeStart: 0.45 }, parts: { shreds: { size: 1.35 } } },
  },
  build(fx) {
    const { count, length, breadth, fan, split, twist, fadeStart, flecks } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const lean = (fx.rand.next() - 0.5) * 0.32;
    const size = length * Math.pow(fx.intensity, 0.22);
    const motion = fx.reduced ? 0.24 : 1;
    const start = -0.53 * size;
    // The shears cross from left to right. Each pair shares one pose up to its cut time.
    for (let i = 0; i < n; i++) {
      const across = i / (n - 1);
      const offset = 2 * across - 1;
      const angle = lean - offset * fan + (fx.rand.next() - 0.5) * 0.13;
      const dx = -Math.sin(angle), dy = Math.cos(angle);
      const r = size * (1 - 0.21 * Math.abs(offset)) * (0.91 + 0.09 * fx.rand.next());
      const x = dx * r * 0.79, y = start + dy * r * 0.79;
      const tilt = 0.23 + 0.23 * fx.rand.next();
      const bend = 0.14 * offset + (fx.rand.next() - 0.5) * 0.15;
      const cut = 0.075 + 0.13 * across;
      const turn = (offset > 0 ? -1 : 1) * twist * (0.68 + 0.32 * fx.rand.next());
      // The bunch opens in depth: the middle leaf stands forward and the outer leaves lean back, so the
      // cut and its shreds occupy space instead of one card plane.
      const zLeaf = (0.16 - Math.abs(offset) * 0.34 + (tilt - 0.345) * 0.4) * size;
      const cutRadius = r * breadth * 0.7;
      for (const side of [1, -1]) {
        const tip = side > 0;
        const name = tip ? 'tips' : 'stems';
        const tinted = fx.recoloured(name);
        const dur = 0.84 + 0.14 * across + (tip ? 0.13 : 0) + 0.055 * fx.rand.next();
        const part = (u: number) => ease.outCubic(clamp01((u * dur - cut) / 0.59));
        const dry = (u: number) => ease.smooth(clamp01((u - fadeStart) / (1 - fadeStart)));
        const travel = motion * (tip ? split : -0.19 * Math.min(split, r * 0.68));
        fx.shape(snippedHerb, {
          name, dur, size: u => r * (1 - 0.16 * dry(u)),
          pos: u => [x + (dx - dy * tilt) * travel * part(u), y + (dy + dx * tilt) * travel * part(u)],
          rot: u => angle + side * motion * turn * part(u),
          color: tinted ? 'primary' : 'good', color2: 'secondary', color3: 'accent', glow: 0,
          alpha: u => 1 - dry(u),
          p: { side, tilt, breadth, bend, natural: tinted ? 0 : 1,
            loss: u => 0.76 * dry(u) ** 2 - 0.11 * (1 - clamp01((u * dur - cut) / 0.065)) },
        });
      }
      fx.sprites({
        name: 'shreds', sprite: 'shard', at: cut, count: flecks * fx.intensity / n, emit: 0.14,
        from: { shape: 'disc', r: cutRadius, at: [x, y] },
        flight: { from3d: { shape: 'sphere', at: [x, y, zLeaf], r: cutRadius },
          tilt: (tilt - 0.345) * 0.5 + bend * 0.35 - offset * 0.16, dragZ: 2.25, flowZ: 0.22 * motion },
        life: [0.36, 0.69],
        speed: [0.65 * motion, 1.85 * motion], gravity: 2.9 * motion, drag: 2.25, spin: [-6 * motion, 6 * motion],
        size: [0.042 * size, 0.086 * size], aspect: [1.25, 1.9], sizeOver: keys([0, 0.44], [0.17, 1], [0.6, 0.7], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0.08,
      });
    }
    fx.sound('hit', { at: 0.11, volume: 0.16, pitch: 1.85 });
  },
});
