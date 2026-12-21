import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Paint, Role, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param = 'size' | 'weave' | 'width' | 'depth' | 'drawTime' | 'hold' | 'gap' | 'split' | 'beads';

const TAU = Math.PI * 2;
/** When the quill touches down, seconds into the play. */
const LEAD = 0.05;
/** Seconds the finished knot is wiped away over, from where the quill began. */
const WIPE = 0.6;
/** The whole play: the slowest tracing, the longest hold and the wipe fit inside it. */
const TOTAL = 3.9;
const smooth = ease.smooth;

/**
 * An interlaced knot traced by a quill. The strand is a (2, weave) torus knot seen from above: it winds twice round
 * the centre while its radius swells and shrinks `weave` times, so it crosses itself `weave` times. It is laid as
 * two thin parallel bands, and at each crossing the strand that passes under is left out for a short stretch, so the
 * strand on top reads as lying over it (the over-under rule: the strands alternate along the whole loop). The quill
 * starts on a strand that passes over, so when the last loop comes round it meets its starting point exactly.
 * `calm` is the reduced-motion version: the knot is drawn in a single slow fade-in sweep with no quill and no sparks.
 */
function knot(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const q = 2 * Math.round((fx.p.weave - 1) / 2) + 1;
  const R = fx.p.size;
  const w = fx.p.width;
  const depth = fx.p.depth;
  const draw = fx.p.drawTime * (calm ? 1.4 : 1);
  const soft = fx.look.edge > 0.2;
  const lastDrawn = LEAD + draw;
  const wipeFrom = lastDrawn + fx.p.hold;
  const life = Math.min(TOTAL, wipeFrom + WIPE) - LEAD;

  // Where the strand runs in 3D space at parameter t: a true (2, weave) torus knot whose z rises over and dives under.
  const t0 = Math.PI / (2 * q);
  const zAmp = fx.rand.range(0.7, 0.82) * R * depth;
  const at = (t: number): Vec3 => {
    const r = R * (1 + depth * Math.cos(q * t));
    return [r * Math.cos(2 * t), r * Math.sin(2 * t), zAmp * Math.sin(q * t)];
  };
  const speed = (t: number): number => {
    const a = at(t - 1e-3);
    const b = at(t + 1e-3);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / 2e-3;
  };
  /** The strand's place at s (0 to 1 round the loop), pushed sideways by `off` units. */
  const path = (s: number, off = 0): Vec3 => {
    const t = t0 + TAU * s;
    const a = at(t - 2e-3);
    const b = at(t + 2e-3);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const p = at(t);
    return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off, p[2]];
  };

  // Crossings. Crossing k is where the strand at t = (pi/2 + k pi)/weave meets itself half a loop later; the strand
  // that goes under is its second visit for even k and its first for odd k, which alternates over and under all the way
  // round. Each leaves a gap in that strand the width of the one going over.
  const gaps: { s: number; half: number; x: number; y: number }[] = [];
  const bead: Vec3[] = [];
  for (let k = 0; k < q; k += 1) {
    const t1 = (Math.PI / 2 + k * Math.PI) / q;
    const under = k % 2 === 0 ? t1 + Math.PI : t1;
    const sUnder = (((under - t0) / TAU) % 1 + 1) % 1;
    const len = fx.p.gap * (1.15 * w + 0.06);
    const overPt = at(t1);
    gaps.push({ s: sUnder, half: len / speed(under) / TAU / 2 * 2, x: overPt[0], y: overPt[1] });
    bead.push([overPt[0], overPt[1], Math.abs(overPt[2]) + 0.04]);
  }
  gaps.sort((a, b) => a.s - b.s);
  // The pieces of strand between the gaps, from where the quill starts round to where it ends.
  const pieces: [number, number][] = [];
  let from = 0;
  for (const g of gaps) {
    if (g.s - g.half > from + 1e-3) pieces.push([from, g.s - g.half]);
    from = Math.max(from, g.s + g.half);
  }
  if (from < 1 - 1e-3) pieces.push([from, 1]);

  /** The share of the loop the quill has drawn t seconds after it began. */
  const reach = (t: number): number => {
    const d = clamp01(t / draw);
    return 0.7 * d + 0.3 * smooth(d);
  };
  const wiped = (t: number): number => ease.inOut(clamp01((t - (wipeFrom - LEAD)) / WIPE));
  const abs = (u: number): number => u * life;

  // Two thin bands with an empty channel between them, painted gold and green as an illuminated knot is until a game
  // colours it: a game's colours (the play, or the part) lay primary on one band and secondary on the other.
  const own = (part: string, a: Role, b: Role): Role => (fx.recoloured(part) ? a : b);
  const hot = (part: string): Role => (fx.look.backdrop === 'light' || fx.recoloured(part, true) ? own(part, 'primary', 'gold') : 'core');
  const bandW = (w * (1 - fx.p.split)) / 2;
  const centre = (w - bandW) / 2;
  const mine = fx.recoloured('strand');
  const bands: [number, Paint][] = [
    [centre, mine ? ['primary', 'accent', 'primary'] : 'gold'],
    [-centre, mine ? ['secondary', 'secondary', 'accent'] : 'good'],
  ];
  const taper = (v: number): number => 0.5 + 0.5 * Math.sqrt(clamp01(Math.min(v, 1 - v) / 0.12));

  for (const [off, paint] of bands) {
    for (const [a, b] of pieces) {
      fx.ribbon({
        name: 'strand', at: LEAD, dur: life, path: (s) => path(s, off),
        head: (u) => Math.min(b, Math.max(a, reach(abs(u)))),
        tail: (u) => Math.min(b, Math.max(a, wiped(abs(u)))),
        width: (u) => bandW * (1 - 0.55 * wiped(abs(u)) ** 2), taper, color: paint, alpha: 1, glow: 0.7, segments: Math.max(8, Math.ceil((b - a) * 220)),
      });
    }
  }

  // A jewel set at each crossing, as the quill reaches it.
  if (fx.p.beads > 0) {
    const sOver = (k: number): number => {
      const t1 = (Math.PI / 2 + k * Math.PI) / q;
      return ((((k % 2 === 0 ? t1 : t1 + Math.PI) - t0) / TAU) % 1 + 1) % 1;
    };
    for (let k = 0; k < q; k += 1) {
      const p = bead[k] ?? [0, 0, 0];
      // Time the quill's reach gets to the crossing, by bisection on the reach curve.
      const target = sOver(k);
      let lo = 0;
      let hi = 1;
      for (let j = 0; j < 14; j += 1) {
        const m = (lo + hi) / 2;
        if (reach(m * draw) < target) lo = m;
        else hi = m;
      }
      const born = LEAD + draw * lo + 0.04;
      const span = Math.max(0.1, Math.min(TOTAL, wipeFrom + WIPE) - born);
      fx.shape(disc, {
        name: 'beads', at: born, dur: span, pos: p,
        size: (u) => {
          const t = u * span;
          const settle = 1 + 0.35 * Math.exp(-t * 9) * Math.cos(t * 18);
          const gone = 1 - smooth(clamp01((born + t - wipeFrom) / WIPE));
          return 1.45 * fx.p.beads * (0.08 + 0.1 * w / 0.3) * settle * gone * smooth(clamp01(t / 0.08));
        },
        color: fx.recoloured('beads') ? 'accent' : 'bad', color2: hot('beads'), alpha: 1, glow: 0.8, p: { radius: 0.5, bloom: 0.3 },
      });
    }
  }

  if (!calm) {
    // The quill: a hot point at the tip of the line while it is drawn.
    fx.shape(disc, {
      name: 'quill', at: LEAD, dur: draw, pos: (u) => path(reach(u * draw)),
      size: () => 1.5 * (0.06 + w * 0.4), color: hot('quill'), color2: hot('quill'), alpha: 1, glow: 0.8, p: { radius: 0.5, bloom: 0.3 },
    });
    // The knot closes: a ring spreads from the place the quill began and a few sparks rise from it, like a festival fire.
    const start = path(0);
    fx.shape(ring, {
      name: 'seal', at: lastDrawn, dur: 0.45, pos: start, facing: 'upright', size: (u) => 1.35 * ((0.3 + 0.5 * ease.outCubic(u)) * (0.6 + R * 0.3) + w),
      color: fx.recoloured('seal') ? 'accent' : 'bad', color2: hot('seal'), alpha: (u) => 1 - ease.out(u), glow: 0.8,
      p: { radius: 0.6, width: (u) => 0.16 * (1 - u) + 0.04, bloom: 0.3 },
    });
    fx.sprites({
      name: 'sparks', sprite: 'mote', at: lastDrawn, count: 14 * n, emit: 0.12, life: [0.5, 0.9], from: { shape: 'disc', r: 0.15, at: [start[0], start[1]] },
      depthOffset: (p) => start[2] + (p.r[3] - 0.5) * 0.9 * (0.25 + p.u),
      dir: Math.PI / 2, spread: 2.4, speed: [0.8, 2.4], drag: 2, gravity: -1.2, size: [0.05, 0.1],
      sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]), color: ['core', 'bad', 'accent'], glow: 1,
    });
  }

  fx.light({
    name: 'light', dur: life, color: fx.recoloured('light') ? 'primary' : 'gold', radius: 2.4 + R * 1.5, pos: [0, 0],
    intensity: (u) => 0.9 * smooth(clamp01(abs(u) / Math.max(0.2, draw))) * (1 - smooth(clamp01((abs(u) - (wipeFrom - LEAD)) / WIPE))),
  });
  fx.sound('sweep', { at: LEAD, volume: 0.6 });
  fx.sound('sparkle', { at: lastDrawn, volume: 0.6 });
  void soft;
}

export default defineEffect({
  id: 'ambient.celtic',
  title: 'Celtic knotwork',
  category: 'ambient',
  kind: 'trace',
  objects: [],
  use: 'An interlaced knot is traced by a quill, crossing over and under itself, and closes on its starting point: a rune or seal being inscribed, a festival banner, an unlock flourish. Play it where the knot should sit.',
  find: {
    en: ['celtic knot', 'knotwork', 'interlace', 'illuminated manuscript', 'rune circle', 'trefoil', 'quill', 'inscribe', 'seal', 'ornament'],
    zh: ['凯尔特结', '结绳纹', '交织', '符印', '羽毛笔', '图腾', '封印'],
  },
  events: ['ui.confirm', 'achievement', 'checkpoint'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.1,
  extentMax: 3.7,
  params: {
    size: { default: 1.3, min: 0.8, max: 2.2, about: 'Radius of the knot in units: how large the loop is drawn.' },
    weave: { default: 3, min: 3, max: 7, about: 'How many times the strand crosses itself: 3 a trefoil, 5 a five-lobed knot, 7 a dense one. Rounded to the nearest odd whole number, so it stays one strand.' },
    width: { default: 0.3, min: 0.16, max: 0.5, about: 'Width of the strand, both bands and the channel between them, in units.' },
    depth: { default: 0.38, min: 0.22, max: 0.5, about: 'How far the strand swings in and out of the circle: a low value is a tight ring, a high one deep, open lobes.' },
    drawTime: { default: 1.6, min: 0.8, max: 2.2, about: 'Seconds the quill takes to trace the whole knot: a quick flourish to a slow, careful hand.' },
    hold: { default: 0.8, min: 0.4, max: 1, about: 'Seconds the finished knot stays on show before it is wiped away.' },
    gap: { default: 1, min: 0.7, max: 1.8, about: 'How wide a gap the strand that passes under leaves at each crossing, as a share of the usual gap.' },
    split: { default: 0.3, min: 0.15, max: 0.7, about: 'How much of the strand\'s width is the empty channel between its two bands: a low value is nearly solid, a high one two fine lines.' },
    beads: { default: 1, min: 0, max: 2, about: 'Size of the jewel set at each crossing; 0 for none.' },
  },
  variants: {
    emerald: {
      about: 'A deep emerald knot with silver bands: a slow, solemn tracing.',
      colors: ['#2ec27e', '#0f6b46', '#d6fff0'], params: { drawTime: 2, weave: 5 },
    },
    beltane: {
      about: 'A fire-festival knot in blazing orange and red, drawn fast with large glowing beads.',
      colors: ['#ff8a1f', '#d62a0f', '#ffe08a'], speed: 1.3, params: { beads: 1.8, depth: 0.45 },
    },
    thread: {
      about: 'A fine silver thread: a narrow single strand with a wide channel, no beads and no quill.',
      colors: ['#c9d6ff', '#7f8fd8', '#ffffff'], params: { width: 0.18, split: 0.3, beads: 0 }, parts: { quill: { off: true } },
    },
    grand: {
      about: 'A grand seven-crossing knot drawn large and slowly, as a title ornament.',
      params: { weave: 7, size: 2, drawTime: 2.2, width: 0.38 },
    },
    selection: {
      about: 'Bright cyan ribbons unfurl around a glowing ring with no quill, like a unit selection marker in a strategy game.',
      colors: ['#4de8ff', '#3aa0ff', '#ffffff'], glow: 1.25,
      params: { weave: 5, depth: 0.4, width: 0.5, split: 0.65, drawTime: 0.8, hold: 1, beads: 0.8 },
      parts: { quill: { off: true }, sparks: { size: 1.7, glow: 1.4 }, seal: { size: 1.2, glow: 1.2 } },
    },
  },
  source: 'celtic/pen-tracing-interlace',
  build(fx) {
    knot(fx, false);
  },
  reduced(fx) {
    knot(fx, true);
  },
});
