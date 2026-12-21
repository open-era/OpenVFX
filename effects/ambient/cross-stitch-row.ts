import { clamp01, defineEffect } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { crossStitch } from '../../shapes/cross-stitch.ts';

/** Segments along each floss strand. */
const SEGMENTS = 20;
/** Height off the fabric plane: the under strand hugs it, the over strand loops clear above it. */
const UNDER_LIFT = 0.04;
const OVER_LIFT = 0.17;

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Rounded capsule end along the drawn band, so a growing or retracting strand keeps soft tips. */
function roundEnds(q: number, cap: number): number {
  if (q <= 0 || q >= 1) return 0;
  if (q < cap) {
    const f = (cap - q) / cap;
    return Math.sqrt(Math.max(0, 1 - f * f));
  }
  if (q > 1 - cap) {
    const f = (q - (1 - cap)) / cap;
    return Math.sqrt(Math.max(0, 1 - f * f));
  }
  return 1;
}

/** Twisted floss colour: the strand's main paint, core glints and secondary grooves across its twist. */
function twistPaint(main: Role, grain: number, twist: number): Role[] {
  const pattern: Role[] = [main, 'core', main, 'secondary'];
  const shift = Math.floor(grain * pattern.length);
  const out: Role[] = [];
  for (let i = 0; i < twist * pattern.length; i++) out.push(pattern[(i + shift) % pattern.length]!);
  out.push(out[0]!);
  return out;
}

export default defineEffect({
  id: 'ambient.cross-stitch-row',
  title: 'Cross-stitch embroidery',
  category: 'ambient',
  use: 'Center on a fabric patch or a crafting progress bar to sew a row of crosses one stitch at a time.',
  find: {
    en: ['embroidered crosses appear sequentially', 'cross stitch row', 'sew X marks one by one', 'needlework', 'twisted embroidery thread'],
    zh: ['十字绣逐个出现', '依次绣出叉形针脚', '刺绣线', '缝纫进度条'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  extent: 3.2,
  extentMax: 6.4,
  kind: 'trace',
  objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of crosses sewn from left to right.' },
    span: { default: 0.36, min: 0.28, max: 0.44, about: 'Half the distance between needle holes on opposite sides.' },
    gauge: { default: 0.32, min: 0.22, max: 0.4, about: 'Thickness of the thread relative to each cross.' },
    gap: { default: 0.31, min: 0.1, max: 0.76, about: 'Space left between adjacent pairs of holes.' },
    bow: { default: 0.34, min: -0.8, max: 0.8, about: 'Height of the middle of the seam above its ends.' },
    sewTime: { default: 1.48, min: 0.9, max: 1.78, about: 'Seconds to pull all the strands into place.' },
    twist: { default: 5, min: 2, max: 8, about: 'Number of twists catching light along each length of floss.' },
  },
  variants: {
    sampler: { about: 'Three chunky crimson crosses for a short hand-sewn label.', colors: ['#ed4258', '#881c43', '#ff8873'], params: { count: 3, span: 0.44, gauge: 0.34, bow: 0, sewTime: 1.04 } },
    hem: { about: 'A long straight border of closely spaced indigo stitches.', colors: ['#636bd8', '#29307d', '#90ceff'], params: { count: 7, gap: 0.1, bow: 0, gauge: 0.22, twist: 7 } },
    garland: { about: 'Widely spaced golden crosses dip in the middle like a festive garland.', colors: ['#ffbd29', '#b95322', '#fff191'], params: { count: 4, bow: -0.8, gap: 0.74, sewTime: 1.76 } },
  },
  build(fx) {
    const { span, gauge, gap, bow, sewTime, twist } = fx.p;
    const count = Math.round(fx.p.count);
    const pitch = span * (2 + 3.1 * gauge + gap);
    const radius = span * gauge;
    const box = (count - 1) * pitch * 0.5 + span + 1.9 * radius;
    const dur = 2.22;
    const p = {
      count, pitch: pitch / box, span: span / box, gauge: radius / box, bow: bow / box, twist,
      slack: 0.48 * span / box,
      sewn: (u: number) => count * u * dur / sewTime,
      release: (u: number) => (u * dur - 1.8) * count / (dur - 1.8),
    };
    const scale = Math.sqrt(fx.intensity);
    const size = box * scale;
    // The fabric holes stay on the fixed upright patch; the cords are real strands in front of it.
    fx.shape(crossStitch, {
      name: 'eyelets', size, dur, color: 'secondary', color2: 'primary', facing: 'upright', p: { ...p, pass: 0 },
    });

    const cycles = Math.max(2, Math.round(twist));
    const mid = (count - 1) / 2;
    const halfDiag = span * Math.SQRT2;
    const slack = 0.48 * span;
    const cellTime = (u: number, i: number) => count * (u * dur) / sewTime - i;
    const releaseAt = (u: number) => (u * dur - 1.8) * count / (dur - 1.8);

    for (let i = 0; i < count; i++) {
      const indexX = i - mid;
      const delta = indexX / Math.max(mid, 1);
      const grain = fx.rand.next();
      const cx = indexX * pitch;
      const cy = bow * (0.5 - delta * delta) + (grain - 0.5) * span * 0.08;
      const r = radius * (0.94 + 0.12 * grain);
      const jitter = r * (grain - 0.5) * 0.3;
      const done = (u: number) => smoothstep(i, i + 0.85, releaseAt(u));
      const underPull = (u: number) => clamp01(cellTime(u, i) / 0.52);
      const overPull = (u: number) => clamp01((cellTime(u, i) - 0.48) / 0.52);

      const strand = (name: string, side: 1 | -1, main: Role, pull: (u: number) => number, lift: number) => {
        fx.ribbon({
          name, dur, loop: false, segments: SEGMENTS,
          color: twistPaint(main, grain, cycles),
          head: (u: number) => pull(u),
          tail: (u: number) => done(u),
          width: (u: number) => 2 * r * (1 - done(u) * done(u)) * scale,
          taper: (q: number) => roundEnds(q, 0.11) * (0.75 + 0.25 * 4 * q * (1 - q)),
          path: (s: number, u: number): Vec3 => {
            const pNow = pull(u);
            const arch = 4 * s * (1 - s);
            const along = halfDiag * (2 * s - 1);
            const perp = -arch * (slack * (1 - pNow) + jitter);
            const qx = (along - side * perp) / Math.SQRT2;
            const qy = (side * along + perp) / Math.SQRT2;
            return [(cx + qx) * scale, (cy + qy) * scale, lift * arch * scale];
          },
        });
      };
      strand('underThread', 1, 'primary', underPull, UNDER_LIFT);
      strand('overThread', -1, 'accent', overPull, OVER_LIFT);
    }
    for (let i = 0; i < count; i++) {
      fx.sound('click' as Parameters<typeof fx.sound>[0], { at: (i + 0.92) * sewTime / count, volume: 0.19, pitch: 0.86 + i * 0.055 });
    }
  },
});
