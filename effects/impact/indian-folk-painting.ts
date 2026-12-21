import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * A rounded square line of half-size `h` and corner radius `r`, run clockwise from the top edge's middle as a share
 * `f` (0..1) of its length, placed on an upright plane at depth `z` with gentle lean `lean` across x. `mids` are the
 * shares where each bend's middle falls: top right, bottom right, bottom left, top left.
 */
function rounded(h: number, r: number, z: number, lean: number): { at: (f: number) => Vec3; mids: readonly number[] } {
  const c = h - r;
  const S = 2 * c;
  const A = (Math.PI / 2) * r;
  const P = 4 * S + 4 * A;
  const lens = [S / 2, A, S, A, S, A, S, A, S / 2];
  const mids: number[] = [];
  let run = 0;
  lens.forEach((l, i) => {
    if (i % 2 === 1) mids.push((run + l / 2) / P);
    run += l;
  });
  const lift = (x: number, y: number): Vec3 => [x, y, z + x * lean];
  const at = (f: number): Vec3 => {
    let d = clamp01(f) * P;
    for (let i = 0; i < lens.length; i += 1) {
      const l = lens[i] ?? 0;
      if (d <= l || i === lens.length - 1) {
        const t = l > 0 ? Math.min(1, d / l) : 0;
        switch (i) {
          case 0: return lift(t * c, h);
          case 8: return lift(-c + t * c, h);
          case 2: return lift(h, c - t * S);
          case 4: return lift(c - t * S, -h);
          case 6: return lift(-h, -c + t * S);
          default: {
            // Bends: 1 top right, 3 bottom right, 5 bottom left, 7 top left.
            const k = (i - 1) / 2;
            const a = Math.PI / 2 - (k * Math.PI) / 2 - t * (Math.PI / 2);
            const cx = k === 0 || k === 1 ? c : -c;
            const cy = k === 0 || k === 3 ? c : -c;
            return lift(cx + r * Math.cos(a), cy + r * Math.sin(a));
          }
        }
      }
      d -= l;
    }
    return lift(0, h);
  };
  return { at, mids };
}

export default defineEffect({
  id: 'impact.indian-folk-painting',
  title: 'Brush-drawn double frame',
  category: 'impact',
  use: 'A painted double-line panel is drawn around the spot where something lands: a stamp for a critical hit, a card or a picture being set. Play it at the centre of the panel.',
  find: {
    en: ['double line frame', 'painted border', 'folk painting', 'brush frame', 'ink frame', 'panel border', 'madhubani', 'stamp frame'],
    zh: ['双线边框', '民间绘画', '笔绘边框', '墨线框', '画框', '印章'],
  },
  events: ['hit.crit'],
  timing: 'once',
  duration: 1.75,
  extent: 2.6,
  // Half-size 2.2 with a 0.5 gap puts the outer line at 2.7 and its dots and flecks about a unit past it.
  extentMax: 4.4,
  source: 'indian-folk-painting/double-line-frame',
  params: {
    size: { default: 1.3, min: 0.8, max: 2.2, about: 'Half-size of the inner frame in units: 1.3 is a panel about two and a half units across.' },
    lineGap: { default: 0.26, min: 0.1, max: 0.5, about: 'Target spacing in units, widened when needed to separate the strokes. Larger gaps give the inner line a longer head start.' },
    penSpeed: { default: 1, min: 0.8, max: 2.5, about: 'How fast the brush travels round the panel: 0.8 a slow careful hand, 2.5 a quick flick.' },
    lineWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of both lines: 0.5 hairlines, 2 bold strokes.' },
    bend: { default: 0.14, min: 0.04, max: 0.5, about: 'Corner radius as a fraction of the inner half-size: 0.04 is nearly square and 0.5 gives a broadly rounded square.' },
    dotSize: { default: 1, min: 0.5, max: 2, about: 'Size of the dots that bloom where the two strokes meet at each corner.' },
    flecks: { default: 12, min: 0, max: 28, about: 'How many small ink flecks the corner dots flick off; 0 for none.' },
    hold: { default: 0.3, min: 0, max: 0.4, about: 'Seconds the finished frame stays whole before it thins away; 0 starts thinning the moment it closes.' },
  },
  variants: {
    bold: {
      about: 'Bold brush work: thick lines, big dots and a wide, tightly rounded frame.',
      params: { lineWidth: 1.9, dotSize: 1.7, size: 1.8, bend: 0.06, lineGap: 0.4 }, speed: 0.9,
    },
    fine: {
      about: 'A fine pen drawing: slim lines close together, small dots and no flecks.',
      params: { lineWidth: 0.8, lineGap: 0.14, dotSize: 0.9, flecks: 0, penSpeed: 1.6 },
    },
    gold: {
      about: 'A golden temple panel: rounded corners, large dots and a long hold.',
      colors: ['#e0a21f', '#a8561a', '#ffe08a', '#fff6d6'], params: { bend: 0.3, dotSize: 1.5, hold: 0.4, flecks: 20 },
    },
    swift: {
      about: 'A quick stamped frame: a fast brush, no soft glow and hardly any hold.',
      params: { penSpeed: 2.5, hold: 0, flecks: 6 }, parts: { glow: { off: true } },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const h = fx.p.size * k;
    // Reserve ink for the soft edges even at the finest weight, and leave a sliver
    // of paper between close-set strokes as the pen grows broader.
    const stroke = (weight: number): number => (0.09 + 0.075 * fx.p.lineWidth * weight) * Math.max(1, 0.8 * fx.look.chunk) * k;
    const g = Math.max(fx.p.lineGap * k, stroke(1) + 0.4 * fx.p.lineGap * k);
    const rIn = fx.p.bend * h;
    // Set the inner frame proud of the outer stroke with a slight seeded lean so both borders read as a layered panel in 3D.
    const zGap = fx.rand.range(0.06, 0.09) * k;
    const zLean = fx.rand.range(-0.04, 0.04);
    const face: Vec3 = [-zLean, 0, 1];
    const inner = rounded(h, rIn, zGap, zLean);
    const outer = rounded(h + g, rIn + g, -zGap, zLean);
    const soft = fx.look.edge > 0.2;

    // The brush's time round the frame, the inner line's head start, and when the finished frame thins away.
    const D = 0.45 / fx.p.penSpeed;
    const lead = 0.08 + 0.4 * fx.p.lineGap;
    const t0 = 0.04;
    const penEnd = t0 + lead + D;
    const fadeAt = penEnd + 0.1 + fx.p.hold;
    const fadeLen = 0.35;
    const endAt = fadeAt + fadeLen;
    // 1 while the frame stands, thinning to 0 over its last moments. Lines thin rather than fade, so flat themes
    // leave no ghost.
    const stand = (t: number): number => 1 - ease.in(clamp01((t - fadeAt) / fadeLen));

    const line = (part: string, path: (f: number) => Vec3, start: number, role: 'primary' | 'secondary', width: number): void => {
      const dur = endAt - start;
      fx.ribbon({
        name: part, at: start, dur, path: (s) => path(s), head: (u) => clamp01((u * dur) / D), tail: 0,
        width: (u) => width * stand(start + u * dur) * (0.85 + 0.15 * clamp01(u * dur / 0.05)),
        taper: () => 1, color: role, glow: 0.7, segments: 120,
      });
    };
    // The inner line runs just ahead of the outer.
    line('inner', inner.at, t0, 'primary', stroke(1));
    line('outer', outer.at, t0 + lead, 'secondary', stroke(0.85));

    // The brush's tip rides the inner line's head: a bright point, so it stays on the path in any wind.
    fx.shape(disc, {
      name: 'brush', at: t0, dur: D, pos: (u) => inner.at(u), facing: 'camera',
      size: 0.26 * fx.p.lineWidth * k * Math.max(1, 0.6 * fx.look.chunk),
      color: 'core', color2: 'core', alpha: (u) => (u < 0.95 ? 1 : 0), glow: 1, p: { radius: 0.7, hole: -0.35, bloom: 0.8 },
    });

    // At each bend, a dot blooms between the two strokes just as the outer one passes, and flicks off a few flecks.
    const dot = 0.2 * fx.p.dotSize * k * Math.max(1, 0.6 * fx.look.chunk);
    inner.mids.forEach((f, i) => {
      const a = inner.at(f);
      const b = outer.at(outer.mids[i] ?? f);
      const pos: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const flatPos: Vec2 = [pos[0], pos[1]];
      const start = t0 + lead + (outer.mids[i] ?? f) * D;
      const dur = endAt - start;
      // Without the wash, carry the accent through the centres of the darker dots too.
      const darkRim = i % 2 === 1;
      fx.shape(disc, {
        name: 'dots', at: start, dur, pos, facing: face, color: darkRim ? 'secondary' : 'accent', color2: darkRim && !soft ? 'accent' : 'core', glow: 0.8,
        size: (u) => {
          const t = u * dur;
          return dot * (0.5 + 0.9 * ease.outBack(clamp01(t / 0.18))) * stand(start + t);
        },
        p: { radius: 0.8, hole: -0.35, bloom: 0.6 },
      });
      fx.sound('pop', { at: start, volume: 0.35, pitch: 0.9 + 0.1 * i });
      if (fx.p.flecks >= 1) {
        fx.sprites({
          name: 'flecks', sprite: 'spark', at: start, count: Math.max(1, Math.round((fx.p.flecks / 4) * n)), emit: 0.03, life: [0.25, 0.5],
          from: { shape: 'disc', r: 0.05, at: flatPos }, speed: [0.8, 2.2], drag: 4, gravity: 2.5, size: [0.05, 0.1], aspect: [1.5, 3],
          depthOffset: (p) => pos[2] + (p.r[3] - 0.5) * 1.1 * k * p.u,
          sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0.9,
        });
      }
    });

    // A faint wash inside the panel for soft-light themes; flat themes have no see-through paint.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: t0, dur: endAt - t0, pos: [0, 0, -zGap - 0.04 * k], facing: face,
        size: (h + g) * 1.2, color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.22 * bump(0.25)(u) * stand(t0 + u * (endAt - t0)), p: { power: 1.4 },
      });
    }

    fx.light({ name: 'light', at: t0, dur: endAt - t0, color: 'primary', radius: 2.5 * h + 1, intensity: keys([0, 0], [0.2, 0.7], [0.8, 0.5], [1, 0]) });
    fx.sound('sweep', { at: t0, volume: 0.6, pitch: 1.2 });
  },
});
