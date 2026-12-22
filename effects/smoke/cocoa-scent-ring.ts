import { defineEffect } from '../../core/index.ts';
import { cocoaVeil } from '../../shapes/cocoa-veil.ts';

export default defineEffect({
  id: 'smoke.cocoa-scent-ring',
  title: 'Chocolate aroma ring',
  category: 'smoke',
  use: 'Centre on a hot drink or freshly baked treat as a ring of warm cocoa scent rolls out and dissolves.',
  find: {
    en: ['expanding amber chocolate scent ring', 'cocoa aroma', 'hot chocolate steam halo', 'warm dessert fragrance', 'wafting scent wave'],
    zh: ['扩散的琥珀色巧克力香气环', '可可香气', '热巧克力蒸汽圈', '甜点香味扩散'],
  },
  events: ['pickup.item'],
  kind: 'rings', objects: [], timing: 'once', duration: 1.6,
  extent: 2.35, extentMax: 3.2,
  params: {
    radius: { default: 1.72, min: 1.18, max: 2.35, about: 'How far the aroma spreads from the source.' },
    width: { default: 0.095, min: 0.055, max: 0.135, about: 'Thickness of the rolled vapour relative to its reach.' },
    curl: { default: 1, min: 0.35, max: 1.55, about: 'Depth of the folds and the curl at each wisp tip.' },
    spread: { default: 2.1, min: 1.35, max: 3.4, about: 'How quickly the band opens before coasting to a stop.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of fine steam curls peeling away from the band.' },
    drift: { default: 0.85, min: 0.25, max: 1.45, about: 'Travel of the eddies along the ring as they cool.' },
  },
  variants: {
    darkChocolate: { about: 'A slow broad roll of dark chocolate with a caramel rim.', colors: ['#f5a833', '#622913', '#ffdb89'], speed: 0.81, params: { width: 0.13, curl: 1.4, count: 4 } },
    mint: { about: 'A crisp, fast mint scent with many fine curls.', colors: ['#52e2ae', '#186b61', '#ddfff4'], speed: 1.24, params: { width: 0.059, count: 9, spread: 3 } },
    vanilla: { about: 'A small creamy wisp for a single sweet bite.', colors: ['#ffd697', '#bd754a', '#fff5cf'], params: { radius: 1.2, count: 3, drift: 0.32, curl: 0.5 } },
  },
  build(fx) {
    const { radius, width, curl, spread, count, drift } = fx.p as Record<'radius' | 'width' | 'curl' | 'spread' | 'count' | 'drift', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const travel = drift * (calm ? 0.16 : 1);
    const reach = (u: number) => 1 - (calm ? 0.22 : 0.81) * (1 - u) ** spread;
    const smooth = (u: number) => {
      const t = Math.min(1, Math.max(0, u));
      return t * t * (3 - 2 * t);
    };
    // The trailing fold is narrower and breaks up first, leaving the centre open.
    for (const inner of [true, false]) {
      const name = inner ? 'wake' : 'aroma';
      const tinted = fx.recoloured(name);
      fx.shape(cocoaVeil, {
        name, space: 'ground', pos: [0, 0, inner ? 0.02 : 0.06], at: inner ? 0.11 : 0, dur: inner ? 1.28 : 1.54,
        size: R * 1.34,
        color: tinted ? 'primary' : 'gold', color2: tinted ? 'secondary' : 'gold', color3: tinted ? 'accent' : 'core',
        alpha: flat ? 1 : u => (inner ? 0.45 : 0.91) * smooth(u / 0.12) * smooth((0.96 - u) / 0.57),
        glow: inner ? 0 : 0.08,
        p: {
          radius: u => reach(u) * (inner ? 0.594 : 0.746),
          width: u => width * (inner ? 0.48 : 1) * (0.48 + 0.52 * smooth(u / 0.3)) * smooth((0.97 - u) / 0.46),
          phase: phase + (inner ? 3 : 0), curl: inner ? curl * 0.71 : curl,
          drift: u => travel * u * (inner ? -1 : 1), roast: tinted ? 0 : 1,
          erosion: u => 1.65 * smooth((u - 0.49) / 0.46) + (inner ? 0.23 : 0),
        },
      });
    }
    const n = Math.round(count);
    const hand = fx.rand.next() < 0.5 ? -1 : 1;
    const painted = fx.recoloured('wisps');
    for (let i = 0; i < n; i++) {
      const angle = phase + (i + fx.rand.next() * 0.23) * Math.PI * 2 / n;
      const at = 0.08 + fx.rand.next() * 0.15;
      const dur = 0.85 + 0.28 * fx.rand.next();
      const arc = (0.5 + fx.rand.next() * 0.35) * Math.min(1, 6 / n);
      fx.ribbon({
        name: 'wisps', space: 'ground', at, dur, segments: 32,
        color: painted ? ['secondary', 'primary', 'accent'] : ['gold', 'gold', 'core'],
        width: u => R * width * 0.85 * Math.sin(Math.PI * u) ** 1.2,
        taper: s => Math.sin(s * Math.PI) ** 0.58,
        alpha: flat ? 1 : u => 0.8 * smooth((1 - u) / 0.48),
        path: (s, u) => {
          const tip = smooth((s - 0.54) / 0.46);
          const turn = tip * 4.6;
          const a = angle + hand * (travel * u * 0.4 + arc * (s - 0.31 * tip) + 0.072 * curl * Math.sin(turn));
          const r = R * (reach((at + u * dur) / 1.54) + width * (-0.14 + 1.27 * s + 0.46 * curl * (1 - Math.cos(turn))));
          const z = 0.06 + 0.36 * s * (0.4 + 0.6 * u) + 0.07 * curl * Math.sin(turn);
          return [Math.cos(a) * r, Math.sin(a) * r, z];
        },
      });
    }
    fx.sound('hit', { volume: 0.12, pitch: 0.72 });
  },
});
