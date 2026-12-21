import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { sewingHemShadow, sewingNeedleShadow, sewingThreadShadow, sewingStitchShadow }
  from '../../shapes/ambient-curved-sewing-needle-depth.ts';

type Controls = 'radius' | 'gauge' | 'reach' | 'slack' | 'threadWidth' | 'stitches' | 'span' | 'press';
const duration = 1.65;
// The sewing assembly hangs this far above a floor through the effect origin (effect y = 0), so every part casts
// a shadow on the ground below it. The 2D view is the projection of this lifted design: the centre rises with
// the parts, so the framing and every relative 2D position stay exactly where they were.
const LIFT = 0.92;
// Cast-shadow projection onto the floor plane: a point at height h above the floor lands at ground depth
// FLOOR_BASE + FLOOR_K * h behind the effect origin (ground y is depth away from the viewer).
const FLOOR_K = 0.22;
const FLOOR_BASE = 0.05;
const HEM_GROUND = FLOOR_BASE + FLOOR_K * LIFT;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

function build(fx: Fx<Controls>) {
  const { radius, gauge, reach, slack, threadWidth, stitches, span, press } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const bend = fx.rand.next() * 0.22 - 0.11;
  const wave = fx.rand.next() * TAU;
  const weight = Math.sqrt(fx.intensity) * (1 + (fx.look.chunk - 1) * 0.18);
  const show = (u: number) => smooth(u / 0.12) * smooth((0.98 - u) / 0.2);
  const release = (u: number) => smooth((0.95 - u) / 0.11);
  const width = (w: number) => (u: number) => w * weight * show(u);
  const push = (u: number) => smooth((u - 0.12) / press);
  // The point and eye travel around a common centre, like a curved upholstery needle.
  const point = (u: number) => calm ? 0.85 + 0.45 * push(u) :
    -1.12 - 0.14 * Math.sin(Math.PI * smooth(u / 0.2)) + (reach + 1.12) * push(u)
    - 0.36 * smooth((u - 0.12 - press) / 0.16) + 0.14 * smooth((u - 0.29 - press) / 0.12);
  const sweep = 3.12;
  const eye = (u: number) => point(u) - sweep;
  const arc = (a: number, dr = 0): Vec2 => [
    (radius + dr) * Math.sin(a), radius * 0.57 - (radius + dr) * Math.cos(a),
  ];
  const cloth = (x: number, u: number) => 0.045 * Math.sin(3.4 * x + wave)
    - 0.09 * Math.sin(Math.PI * push(u)) * Math.exp(-5 * (x + 0.55 * radius) ** 2);
  const anchor = -span * 0.78;
  const stitchWidth = threadWidth * weight;
  const tipWidth = gauge * weight;
  const count = Math.round(stitches);
  const pitch = 1.58 * span / count;
  const shadowAlpha = (u: number) => show(u) * release(u);
  const groundY = (h: number) => FLOOR_BASE + FLOOR_K * h;

  // ---- Ground contact: the floor below the hanging assembly receives the cast shadow of every part.

  // 1. The folded hem: a rippled band on the floor that dips where the needle presses the cloth.
  const hemHH = 0.30;
  const hemHW = span * 0.98 + 0.22;
  fx.shape(sewingHemShadow, {
    name: 'fabric', space: 'ground', pos: [0, HEM_GROUND], size: [hemHW, hemHH],
    color: 'accent', color2: 'accent', glow: 0, alpha: shadowAlpha,
    p: {
      span: (span * 0.98) / hemHH,
      wave,
      freq: 3.4 * hemHH,
      wamp: (FLOOR_K * 0.045 * 1.8) / hemHH,
      dip: (u: number) => (FLOOR_K * 0.09 * Math.sin(Math.PI * push(u))) / hemHH,
      xdip: (-0.55 * radius) / hemHH,
      kd: 5 * hemHH * hemHH,
      thick: 0.18,
    },
  });

  // 2. The rocking needle: its bent arc projected onto the floor, tapering at the point and rotating as it rocks.
  const nailHH = FLOOR_K * radius + 0.24;
  const nailHW = radius + 0.34;
  const nailGY = groundY(LIFT + 0.57 * radius);
  fx.shape(sewingNeedleShadow, {
    name: 'needle', space: 'ground', pos: [0, nailGY], size: [nailHW, nailHH],
    color: 'accent', color2: 'accent', glow: 0, alpha: shadowAlpha,
    p: {
      ax: radius / nailHH,
      ay: (FLOOR_K * radius) / nailHH,
      thick: (gauge * weight * 0.58) / nailHH,
      rock: (u: number) => point(u),
      sweep,
    },
  });

  // 3. The thread loop: its span from the anchored tail to the eye, projected on the floor.
  const threadHH = 0.50;
  const threadHW = 1.78;
  const threadCX = -0.38;
  const threadCY = 0.48;
  const loopShadow = (u: number) => {
    const [xE, yE] = arc(eye(u));
    const bow = slack * (1 - 0.48 * push(u - 0.075)) * (calm ? 0.7 : 1);
    const a: Vec2 = [anchor, groundY(LIFT + cloth(anchor, u))];
    const p1: Vec2 = [anchor - 0.86 * bow, groundY(LIFT + 0.85 + bend + bow)];
    const p2: Vec2 = [xE - 0.74 * bow, groundY(LIFT + yE + 0.6 * bow)];
    const e: Vec2 = [xE, groundY(LIFT + yE)];
    // Quadratic curve through the same midpoint as the cubic loop: control = (3 P1 + 3 P2 - A - E) / 4.
    const q: Vec2 = [(3 * p1[0] + 3 * p2[0] - a[0] - e[0]) / 4, (3 * p1[1] + 3 * p2[1] - a[1] - e[1]) / 4];
    return { a, q, e };
  };
  const tq = (u: number, which: 'a' | 'q' | 'e', axis: 0 | 1) => {
    const p = loopShadow(u)[which];
    return axis === 0 ? (p[0] - threadCX) / threadHH : (p[1] - threadCY) / threadHH;
  };
  fx.shape(sewingThreadShadow, {
    name: 'thread', space: 'ground', pos: [threadCX, threadCY], size: [threadHW, threadHH],
    color: 'accent', color2: 'accent', glow: 0, alpha: shadowAlpha,
    p: {
      ax: (u: number) => tq(u, 'a', 0), ay: (u: number) => tq(u, 'a', 1),
      bx: (u: number) => tq(u, 'q', 0), by: (u: number) => tq(u, 'q', 1),
      cx: (u: number) => tq(u, 'e', 0), cy: (u: number) => tq(u, 'e', 1),
      thick: (threadWidth * weight * 0.55) / threadHH,
    },
  });

  // 4. The running stitches: short slanted bars on the floor in front of the hem, rippling with the cloth.
  const stitchHH = 0.20;
  const stitchHW = span * 0.98 + 0.22;
  const stitchCY = 0.24;
  fx.shape(sewingStitchShadow, {
    name: 'stitches', space: 'ground', pos: [0, stitchCY], size: [stitchHW, stitchHH],
    color: 'accent', color2: 'accent', glow: 0, alpha: shadowAlpha,
    p: {
      count,
      x0: anchor / stitchHH,
      pitch: pitch / stitchHH,
      len: (pitch * 0.6) / stitchHH,
      y0: (u: number) => (HEM_GROUND - stitchCY - FLOOR_K * 0.12 * show(u)) / stitchHH,
      rise: (u: number) => (FLOOR_K * 0.075 * show(u)) / stitchHH,
      thick: (threadWidth * 1.13 * 0.55 * weight) / stitchHH,
      wave,
      freq: 3.4 * stitchHH,
      wamp: (FLOOR_K * 0.045) / stitchHH,
      dip: (u: number) => (FLOOR_K * 0.09 * Math.sin(Math.PI * push(u))) / stitchHH,
      xdip: (-0.55 * radius) / stitchHH,
      kd: 5 * stitchHH * stitchHH,
    },
  });

  // ---- The subject, upright above its floor shadow, on the same curves as before (lifted by LIFT).

  // The needle rocks in a tilted plane through the fold. Its point comes out
  // ahead of the cloth, while the loop pays out behind the open eye.
  const depth = (x: number, y: number) => 0.18 * x - 0.26 * y;
  const hemDepth = (x: number, u: number) => 0.07 * Math.sin(x * 2.1 + wave) + 0.12 * show(u);
  const loop = (s: number, u: number): Vec3 => {
    const [x, y] = arc(eye(u));
    const t = 1 - s;
    const bow = slack * (1 - 0.48 * push(u - 0.075)) * (calm ? 0.7 : 1);
    return [anchor * t ** 3 + 3 * t * t * s * (anchor - 0.86 * bow)
      + 3 * t * s * s * (x - 0.74 * bow) + x * s ** 3,
    LIFT + cloth(anchor, u) * t ** 3 + 3 * t * t * s * (0.85 + bend + bow)
      + 3 * t * s * s * (y + 0.6 * bow) + y * s ** 3,
    hemDepth(anchor, u) * t + depth(x, y) * s - 2.1 * bow * s * t];
  };
  fx.ribbon({ alpha: release, name: 'thread', path: loop, segments: 38, width: width(threadWidth),
    taper: () => 1, color: ['accent', 'primary', 'accent'], glow: 0 });
  fx.ribbon({ alpha: release, name: 'thread', path: (s, u) => {
    const [x, y, z] = loop(s, u);
    const offset = stitchWidth * show(u);
    return [x - 0.23 * offset, y + 0.18 * offset, z + 0.12 * offset];
  }, width: width(threadWidth * 0.29), taper: s => Math.sin(s * Math.PI), segments: 32,
    color: ['primary', 'core', 'accent'], glow: 0 });

  const steel = (s: number, u: number, dr = 0): Vec3 => {
    const [x, y] = arc(eye(u) + 0.14 + s * (sweep - 0.14), dr);
    return [x, LIFT + y, depth(x, y) - dr];
  };
  const taper = (s: number) => 1 - 0.99 * smooth((s - 0.72) / 0.28);
  fx.ribbon({ alpha: release, name: 'needle', path: (s, u) => steel(s, u), width: width(gauge), taper, segments: 56,
    color: ['secondary', 'primary', 'core', 'primary', 'secondary', 'primary'], glow: 0 });
  fx.ribbon({ alpha: release, name: 'needle', path: (s, u) => steel(s, u, -0.19 * tipWidth * taper(s) * show(u)),
    width: width(gauge * 0.44), taper, segments: 56, color: ['core', 'primary', 'core', 'core'], glow: 0.08 });
  // Leave the centre of the eye open. The thread passes in front of just one lip.
  fx.ribbon({ alpha: release, name: 'needle', segments: 32, width: width(gauge * 0.43), taper: () => 1,
    path: (s, u) => {
      const a = eye(u);
      const [x, y] = arc(a);
      const along = 0.17 * radius * Math.cos(TAU * s);
      const across = 0.82 * gauge * Math.sin(TAU * s);
      const lipX = x + along * Math.cos(a) + across * Math.sin(a);
      const lipY = y + along * Math.sin(a) - across * Math.cos(a);
      return [lipX, LIFT + lipY, depth(lipX, lipY) + 0.32 * across];
    }, color: ['primary', 'core', 'primary', 'core', 'primary'], glow: 0 });
  fx.ribbon({ alpha: release, name: 'thread', segments: 10, width: width(threadWidth), taper: s => 1 - s * s,
    path: (s, u) => {
      const [x, y] = arc(eye(u));
      return [x + 0.28 * s, LIFT + y - 0.23 * s + bend * s * s, depth(x, y) + 0.29 * s];
    }, color: 'accent', glow: 0 });

  // The front fold masks the shaft but leaves its underside visible below the hem.
  const fold = (s: number, u: number, dy: number): Vec3 => {
    const x = (2 * s - 1) * span;
    return [x, LIFT + cloth(x, u) + dy * show(u), hemDepth(x, u) - 0.45 * dy * show(u)];
  };
  const ends = (s: number) => smooth(s * 10) * smooth((1 - s) * 10);
  fx.ribbon({ alpha: release, name: 'fabric', path: (s, u) => fold(s, u, -0.09), segments: 48,
    width: u => 0.29 * show(u), taper: ends, color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0 });
  fx.ribbon({ alpha: release, name: 'fabric', path: (s, u) => fold(s, u, 0.038 * ends(s)), segments: 48,
    width: u => 0.065 * show(u), taper: ends, color: ['secondary', 'primary', 'secondary', 'primary'], glow: 0 });
  // Three stitches per ribbon. Two pinched samples separate adjacent bars.
  for (let i = 0; i < count; i += 3) {
    const bars = Math.min(3, count - i);
    const segments = bars * 12 - 1;
    const sample = (s: number) => Math.round(s * segments);
    const local = (s: number) => sample(s) % 12;
    const fraction = (s: number) => Math.max(0, Math.min(1, (local(s) - 1) / 9));
    fx.ribbon({ alpha: release, name: 'stitches', segments, width: width(threadWidth * 1.13),
      path: (s, u) => {
        const t = fraction(s);
        const x = anchor + pitch * (i + Math.floor(sample(s) / 12) + 0.6 * t);
        const crown = Math.sin(t * Math.PI);
        return [x, LIFT + cloth(x, u) + (-0.12 + 0.075 * t + 0.026 * crown) * show(u),
          hemDepth(x, u) + (0.04 + 0.08 * crown) * show(u)];
      }, taper: s => local(s) < 0.5 || local(s) > 10.5 ? 0 : 0.68 + 0.32 * Math.sin(Math.PI * fraction(s)),
      color: Array.from({ length: bars }, () => ['accent', 'accent', 'core'] as const).flat(), glow: 0 });
  }
  fx.sound('hit', { at: duration * (0.12 + press * 0.53), volume: 0.09, pitch: 1.55 });
}

export default defineEffect({
  id: 'ambient.curved-sewing-needle', title: 'Curved sewing needle', category: 'ambient',
  use: 'Play at the edge of a fabric repair as a curved needle rocks through the hem and draws its thread tight.',
  find: {
    en: ['curved sewing needle motion', 'rocking needle through fabric', 'upholstery needle', 'hand sewing', 'threaded needle', 'mending a hem'],
    zh: ['弯针缝纫动作', '弧形缝衣针', '穿针引线', '手工缝补', '缝合布料'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2.18, extentMax: 2.72, center: [0, 0.75 + LIFT],
  kind: 'sweep', objects: ['fabric', 'stitches'],
  params: {
    radius: { default: 1.12, min: 0.88, max: 1.32, about: 'Bend radius of the steel needle.' },
    gauge: { default: 0.135, min: 0.09, max: 0.19, about: 'Thickness of the shank and width of the eye.' },
    reach: { default: 1.86, min: 1.45, max: 2.04, about: 'Angle in radians reached by the point beyond the bottom of its arc.' },
    slack: { default: 0.85, min: 0.35, max: 1.28, about: 'Extra thread paid out above and to the left of the stitch.' },
    threadWidth: { default: 0.078, min: 0.052, max: 0.115, about: 'Diameter of the running thread and hem stitches.' },
    stitches: { default: 8, min: 4, max: 12, about: 'Number of visible stitches along the folded edge.' },
    span: { default: 1.95, min: 1.58, max: 2.32, about: 'Half the length of the fabric edge.' },
    press: { default: 0.47, min: 0.32, max: 0.58, about: 'Fraction of the motion spent pushing through the cloth before rocking back.' },
  },
  variants: {
    silk: { about: 'Fine silk follows a quick, shallow pass through a close hem.',
      params: { stitches: 12, gauge: 0.095, radius: 0.93, threadWidth: 0.054, press: 0.34, slack: 0.45 }, speed: 1.2 },
    leather: { about: 'A heavy curved awl presses slowly through a few broad saddle stitches.',
      params: { stitches: 5, gauge: 0.19, radius: 1.3, threadWidth: 0.11, press: 0.57 },
      colors: ['#ba754b', '#643331', '#ffbe52', '#fff1cf'] },
    embroidery: { about: 'A generous loop of bright floss sweeps across a deep blue fold.',
      params: { slack: 1.26, reach: 2, threadWidth: 0.105, stitches: 6 },
      colors: ['#4ba3c4', '#34316c', '#ff6179', '#ffe9af'] },
  },
  build, reduced: build,
});
