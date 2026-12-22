import { defineEffect, ease, fall } from '../../core/index.ts';
import { foldedRoof, paperStorey } from '../../shapes/paper-tower-fold.ts';

const duration = 2.1;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'destruction.paper-tower-fold', title: 'Paper building collapse', category: 'destruction',
  use: 'Place at the foundation when a building folds floor by floor into a flat stack of paper.',
  find: {
    en: ['building collapsing flat like paper', 'paper tower folding down', 'accordion building collapse', 'skyscraper squashed flat', 'origami demolition'],
    zh: ['大楼像纸一样折叠倒塌', '纸楼压扁', '楼房折成手风琴', '折纸建筑坍塌'],
  },
  events: ['hit.heavy'], kind: 'deform', objects: ['building'],
  timing: 'once', duration, extent: 2.55, center: [0, 1.65], extentMax: 3.65,
  params: {
    height: { default: 3.45, min: 2.6, max: 4.1, about: 'Height of the standing walls before the roof trim.' },
    width: { default: 1.95, min: 1.4, max: 2.5, about: 'Width of the printed building including its shaded side.' },
    floors: { default: 6, min: 4, max: 8, about: 'Number of storeys that become paper pleats.' },
    windows: { default: 4, min: 3, max: 6, about: 'Windows across each row of the front wall.' },
    pleat: { default: 0.21, min: 0.1, max: 0.29, about: 'Sideways reach of alternating folded corners.' },
    slam: { default: 1.22, min: 0.96, max: 1.36, about: 'Seconds until the roof meets the compressed stack.' },
    scraps: { default: 16, min: 6, max: 28, about: 'Loose paper flecks expelled by the last fold.' },
    throw: { default: 3.3, min: 2, max: 4.6, about: 'Launch speed of the loose paper at the foundation.' },
  },
  variants: {
    skyscraper: { about: 'A narrow high rise concertinas into eight thin leaves.', params: { floors: 8, height: 4.1, width: 1.45, windows: 3, slam: 1.34 } },
    warehouse: { about: 'A low broad factory buckles all at once with a spray of scraps.', params: { floors: 4, height: 2.6, width: 2.5, windows: 6, slam: 0.96, scraps: 28 } },
    blueprint: { about: 'A cool architectural model folds in slow motion with deep creases.', colors: ['#519ada', '#0b2352', '#a7f6ff', '#effaff'], speed: 0.8, params: { pleat: 0.29, scraps: 7, windows: 5 } },
  },
  build(fx) {
    const { height, width, floors, windows, pleat, slam, scraps, throw: speed } = fx.p as Record<
      'height' | 'width' | 'floors' | 'windows' | 'pleat' | 'slam' | 'scraps' | 'throw', number>;
    const calm = fx.reduced;
    const n = Math.round(floors);
    const k = Math.sqrt(fx.intensity);
    const hand = fx.rand.sign();
    const reach = hand * pleat * fx.rand.range(0.91, 1.04) * (calm ? 0.46 : 1);
    const step = height / n;
    const scale = (u: number) => k * (1 - smooth((u - 0.76) / 0.2));
    // Stagger the hinges from the pavement up. Each new base is the previous roof,
    // even when a lower storey has already flattened and the one above is still open.
    const fold = (i: number, u: number) => {
      const lag = (calm ? 0.14 : 0.39) * i / (n - 1);
      const start = calm ? 0 : 0.13;
      return smooth((u * duration / slam - start - lag) / (1 - start - (calm ? 0.14 : 0.39)));
    };
    const thickness = (i: number, u: number) => step * (1 - 0.933 * fold(i, u));
    const level = (i: number, u: number) => {
      let h = 0;
      for (let j = 0; j < i; j++) h += thickness(j, u);
      return h;
    };
    const hinge = (i: number, u: number) => i === 0 ? 0 : (i % 2 ? 1 : -1) * reach * Math.sin(2.56 * fold(i - 1, u));
    const pleatZ = hand * width * 0.24 * (calm ? 0.46 : 1);
    const zHinge = (i: number, u: number) => i === 0 ? 0 : (i % 2 ? 1 : -1) * pleatZ * Math.sin(2.56 * fold(i - 1, u));
    const span = (u: number) => width / 1.26 * (1 + 0.13 * fold(0, u));
    for (let i = 0; i < n; i++) {
      const padding = (u: number) => 1.5 + 2 * fold(i, u) ** 3;
      fx.shape(paperStorey, {
        name: 'building', dur: duration, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        pos: u => [0, scale(u) * (level(i, u) + thickness(i, u) * 0.94 / 1.2), scale(u) * (zHinge(i, u) + zHinge(i + 1, u)) * 0.5],
        size: [u => 1.2 * scale(u) * span(u), u => padding(u) * scale(u) * thickness(i, u) / 1.2],
        p: { padding, bottom: u => hinge(i, u), top: u => hinge(i + 1, u), fold: u => fold(i, u),
          face: i % 2 ? 1 : -1, level: i === 0 ? -1 : i === n - 1 ? 1 : 0,
          panes: Math.round(windows), seed: fx.rand.range(0, 12) },
      });
    }
    const leaf = (u: number) => smooth((fold(n - 1, u) - 0.48) / 0.52);
    fx.shape(foldedRoof, {
      name: 'building', dur: duration, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      pos: u => [hinge(n, u) * span(u) * scale(u), (level(n, u) - 0.044 * leaf(u)) * scale(u), zHinge(n, u) * scale(u)],
      size: [u => width * 0.71 * scale(u), u => 0.155 * scale(u) * leaf(u)], p: { slant: hand * 0.13 },
    });
    for (let i = 1; i < n; i += 2) {
      fx.ribbon({ name: 'creases', dur: slam, color: ['primary', 'core', 'accent'], glow: 0.25,
        path: (s, time) => {
          const u = time * slam / duration;
          return [(hinge(i, u) + (s - 0.5) * 1.29) * span(u) * k, level(i, u) * k, zHinge(i, u) * k];
        },
        width: time => k * step * 0.115 * Math.sin(Math.PI * fold(i - 1, time * slam / duration)), taper: () => 1,
      });
    }
    const fleck = k / Math.sqrt(fx.look.chunk);
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'scraps', sprite: 'shard', at: slam - 0.09, emit: 0.12, count: scraps * fx.intensity / 2,
        from: { shape: 'line', from: [side * width * 0.4 * k, 0.12 * k], to: [side * width * 0.56 * k, 0.25 * k] },
        depthOffset: p => (p.r[3] - 0.5) * width * 1.1 * k,
        dir: side < 0 ? Math.PI - 0.72 : 0.72, spread: 0.96, speed: [speed * 0.56, speed * (calm ? 0.62 : 1)],
        spin: calm ? 0 : [-9, 9], drag: 1.85, gravity: 5, life: [0.37, 0.59], size: [0.062 * fleck, 0.108 * fleck],
        sizeOver: fall(0.44, ease.out), aspect: [1.3, 2.1], color: ['core', 'accent', 'primary'], glow: 0,
      });
    }
    fx.sound('whoosh', { at: slam * 0.25, pitch: 1.32, volume: 0.47 });
    fx.sound('hit', { at: slam, pitch: 0.84, volume: 0.66 });
    fx.feel({ at: slam, shake: 0.13 });
    fx.signal('flat', slam);
  },
});
