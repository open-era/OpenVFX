import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

// The whole play, in seconds.
const DURATION = 2.4;
// When the ink notch opens: the split starts a moment later.
const NOTCH = 0.62;
// The last stretch: both shorelines draw in to nothing.
const CLOSE = 0.4;

const cl = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.alternate-history',
  title: 'Alternate History and What-Ifs',
  category: 'ambient',
  kind: 'branch',
  objects: ['coast', 'river'],
  source: 'alternate-history/fork-in-the-coastline',
  use: 'A choice branches the world into two timelines: a what-if, a timeline split, a map that diverges. Play it where the fork should open; the shoreline runs along the x axis through the origin.',
  find: {
    en: ['alternate history', 'what if', 'timeline split', 'fork', 'coastline', 'map split', 'branching timeline', 'diverge', 'parallel world', 'two shorelines'],
    zh: ['平行世界', '时间线分叉', '如果', '架空历史', '海岸线', '分岔', '地图分裂'],
  },
  events: ['level.start', 'checkpoint', 'scene.change', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  // length 3.4, gap 1.6 and the roughest coast together.
  extentMax: 2.6,
  params: {
    forkPoint: { default: 0.1, min: -0.8, max: 0.8, about: 'Where along the coast the notch opens, in units from the middle; negative is to the left.' },
    splitSpeed: { default: 0.9, min: 0.5, max: 1.4, about: 'Seconds the second shoreline takes to peel away; the shorelines then hold, still drifting, until they draw in.' },
    coastJag: { default: 1, min: 0.3, max: 2, about: 'How rough the hand-drawn shoreline is: 0.3 a gentle coast, 2 bays and headlands.' },
    length: { default: 2.6, min: 1.8, max: 3.4, about: 'Length of the shoreline, in units.' },
    gap: { default: 0.9, min: 0.5, max: 1.6, about: 'How far the second shoreline slides from the first.' },
    lineWidth: { default: 1, min: 0.6, max: 2, about: 'Thickness of the inked shorelines and the river.' },
    rivulets: { default: 2, min: 0, max: 4, about: 'Streams of the delta running down to the notch; 0 for none. Rounded to a whole number.' },
    ink: { default: 10, min: 0, max: 24, about: 'Flecks of ink thrown out as the notch opens; 0 for none.' },
    paleness: { default: 0.55, min: 0, max: 0.8, about: 'How far the frozen first shoreline pales; 0 keeps it as strong as the second.' },
  },
  variants: {
    stormy: {
      about: 'A rough, fast split: a jagged coast, a wide gap and many ink flecks, in storm blue.',
      colors: ['#4db0ff', '#2a4aa8', '#e8f6ff', '#9fd2ff'], params: { coastJag: 1.9, gap: 1.5, splitSpeed: 0.55, ink: 22, rivulets: 4 },
    },
    calm: {
      about: 'A gentle, slow divergence: a smooth coast, a narrow gap and a few quiet streams.',
      colors: ['#b8e6c4', '#5aa37c', '#f4ffe8', '#e6d9a0'], params: { coastJag: 0.35, gap: 0.6, splitSpeed: 1.4, ink: 3, rivulets: 1 },
    },
    ember: {
      about: 'A burning what-if in ember orange: a short, bold coast, both shorelines kept strong and many sparks of ink.',
      colors: ['#ff7a1a', '#c02a10', '#fff0c0', '#ffc24a'], params: { length: 2, lineWidth: 1.7, paleness: 0.1, ink: 20 }, parts: { river: { off: true } },
    },
    ghost: {
      about: 'A faint ghost map: thin lines, the first shoreline almost gone, and no ink.',
      scale: 1.1, params: { lineWidth: 0.6, paleness: 0.8, ink: 0, rivulets: 3 }, parts: { notch: { off: true } },
    },
    ghostBranch: {
      about: 'Two pale ghostly copies of the coast that fork and take clearly separate routes, thin and inkless.',
      colors: ['#9fc4ff', '#4a5fb8', '#e6f2ff', '#7fe0d0'], scale: 1.15,
      params: { lineWidth: 0.7, paleness: 0.05, gap: 1.6, length: 3.1, splitSpeed: 0.5, coastJag: 1.25, forkPoint: 0, ink: 0, rivulets: 2 },
      parts: { notch: { off: true } },
    },
  },
  build(fx) {
    const L = fx.p.length;
    const jag = fx.p.coastJag;
    const fork = fx.p.forkPoint;
    const S = fx.p.splitSpeed;
    const gap = fx.p.gap;
    const pale = fx.p.paleness;
    const rivers = Math.round(fx.p.rivulets);
    const chunk = Math.sqrt(fx.look.chunk);
    const pix = fx.look.theme.pixel > 0;
    const width = 0.13 * fx.p.lineWidth * chunk;
    const SPLIT = NOTCH + 0.12;
    const END = DURATION - CLOSE;

    // The shoreline's rough edge, drawn once for the play: two layers of random knots, smoothly joined. Both
    // shorelines read the same list, so the second is an exact copy of the first.
    const bigK = Array.from({ length: 14 }, () => fx.rand.range(-1, 1));
    const smallK = Array.from({ length: 40 }, () => fx.rand.range(-1, 1));
    const knot = (list: readonly number[], x: number): number => {
      const t = cl((x / L + 0.5)) * (list.length - 1);
      const i = Math.min(list.length - 2, Math.floor(t));
      const a = list[i] ?? 0;
      const b = list[i + 1] ?? 0;
      return a + (b - a) * smooth(t - i);
    };
    // Half the total height, so the pair of shorelines sits round the origin.
    const base = -0.5 * (gap + 0.22);
    const coastY = (x: number): number => 0.16 * Math.sin(x * 2.1 + 0.4) + jag * (0.17 * knot(bigK, x) + 0.05 * knot(smallK, x));
    // The shoreline winds through depth as well as height, a coast standing in space; both copies share it.
    const coastZ = (x: number): number => 0.26 * Math.sin(x * 1.35 + 0.6) + jag * 0.16 * knot(bigK, x) + 0.05 * knot(smallK, x);
    // The notch: a V cut into the coast at the fork, opening as the notch is inked.
    const notchY = (x: number, t: number): number => -0.32 * smooth((t - NOTCH + 0.1) / 0.25) * Math.max(0, 1 - Math.abs(x - fork) / 0.22);
    const along = (s: number): number => (s - 0.5) * L;

    // How far the second shoreline has peeled from the first at x and time t: the split runs out from the fork, then
    // the copy keeps drifting.
    const peel = (x: number, t: number): number => {
      const sl = cl((t - SPLIT) / S);
      const front = (L * 0.5 + 0.8) * ease.out(cl(sl / 0.75));
      const here = smooth((front - Math.abs(x - fork)) / 0.6);
      return gap * ease.outCubic(sl) * here + 0.2 * Math.max(0, t - SPLIT) * here;
    };

    const pathOf = (lift: boolean) => (s: number, u: number): [number, number, number] => {
      const x = along(s);
      const t = u * DURATION;
      const p = peel(x, t);
      return [x, base + coastY(x) + notchY(x, t) + (lift ? p : 0), coastZ(x) + (lift ? 0.8 * p : 0)];
    };
    const draw = keys([0, 1], [0.9, 1], [1, 0]);
    const wide = (k: number) => (u: number): number => {
      const t = u * DURATION;
      return width * k * (t < END ? 1 : 1 - ease.in(cl((t - END) / CLOSE)));
    };
    const head = (u: number): number => ease.outCubic(cl((u * DURATION) / 0.55));
    const tailAt = (u: number): number => ease.inOut(cl((u * DURATION - END + 0.05) / (CLOSE - 0.05)));

    // The first shoreline: drawn first, then it freezes where it is and goes pale.
    fx.ribbon({
      name: 'coast', dur: DURATION, path: pathOf(false), head, tail: tailAt, width: wide(1),
      color: ['secondary', 'primary'],
      alpha: (u) => draw(u) * (1 - pale * smooth((u * DURATION - SPLIT) / 0.6)), glow: 0.5, segments: 64,
    });

    // The delta: streams run down to the coast and meet at the notch, then are drawn in.
    for (let i = 0; i < rivers; i += 1) {
      const side = rivers === 1 ? 0 : (i / (rivers - 1) - 0.5) * 2;
      const x0 = fork + side * 0.75;
      const wob = 0.12 * (i % 2 === 0 ? 1 : -1);
      const top = base + 0.75 + 0.18 * i;
      const bottom = base + coastY(fork) - 0.1;
      const topZ = -0.45 + 0.22 * i;
      const bottomZ = coastZ(fork);
      const wobZ = 0.1 * (i % 2 === 0 ? -1 : 1);
      fx.ribbon({
        name: 'river', at: 0.05 + 0.04 * i, dur: 1.45,
        path: (s) => {
          const k = s;
          return [
            x0 + (fork - x0) * smooth(k) + wob * Math.sin(k * 7.5),
            top + (bottom - top) * k,
            topZ + (bottomZ - topZ) * smooth(k) + wobZ * Math.sin(k * 6.5),
          ];
        },
        head: ease.outCubic, tail: (u) => ease.inOut(cl((u - 0.55) / 0.45)),
        width: (u) => width * 0.75 * (u < 0.85 ? 1 : cl((1 - u) / 0.15)), color: 'accent', alpha: keys([0, 1], [0.9, 1], [1, 0]), glow: 0.4, segments: 20,
      });
    }

    // The second shoreline: an exact copy, peeling away from the fork and drifting on.
    fx.ribbon({
      name: 'drift', at: SPLIT - 0.04, dur: DURATION - SPLIT + 0.04, path: (s, u) => pathOf(true)(s, (u * (DURATION - SPLIT + 0.04) + SPLIT - 0.04) / DURATION),
      head: 1, tail: (u) => tailAt((u * (DURATION - SPLIT + 0.04) + SPLIT - 0.04) / DURATION),
      width: (u) => wide(1)((u * (DURATION - SPLIT + 0.04) + SPLIT - 0.04) / DURATION), color: ['primary', 'accent', 'core'],
      alpha: keys([0, 1], [0.92, 1], [1, 0]), glow: 0.9, segments: 64,
    });

    // The inked notch: a small star where the coast splits, and flecks of ink flung out of it.
    fx.shape(burst, {
      name: 'notch', at: NOTCH - 0.06, dur: 0.4, size: 0.5,
      pos: [fork, base + coastY(fork) - 0.05, coastZ(fork)], facing: 'upright',
      color: 'core', color2: 'accent', alpha: fall(0.45), glow: 0.8,
      p: { spikes: 7, sharp: 2, inner: 0.25, radius: (u: number) => 0.3 + 0.6 * ease.outExpo(u), jitter: 0.5 },
    });
    if (fx.p.ink >= 1) {
      fx.sprites({
        name: 'ink', sprite: 'mote', at: NOTCH, count: fx.p.ink * fx.intensity, emit: 0.1, life: [0.3, 0.7],
        from: { shape: 'point', at: [fork, base + coastY(fork) - 0.05] }, spread: 6.28, speed: [0.6, 2.4], drag: 3,
        size: [0.05, 0.1], sizeOver: fall(0.2), color: ['accent', 'primary', 'core'], glow: pix ? 0.5 : 1,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u,
      });
    }

    fx.light({ name: 'light', at: NOTCH - 0.1, dur: 1.2, pos: [fork, base], color: 'primary', intensity: keys([0, 0], [0.2, 0.9], [1, 0]), radius: 2.5 });
    fx.sound('pop', { at: NOTCH, volume: 0.6 });
    fx.sound('sweep', { at: SPLIT, volume: 0.5 });
  },
});
