import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

/** The whole swing and settle, in seconds: 24 drawings at 15 fps. */
const DURATION = 1.6;
/** Angle the swing starts at from the shoulder, just below straight out. */
const A0 = -0.42;
/** Tilt of the swing plane off the picture plane, in radians: the arc sweeps through depth. */
const TILT = 0.5;
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);
const TAN_T = Math.tan(TILT);

type Params = 'reach' | 'sweep' | 'width' | 'swingSpeed' | 'trail' | 'streak' | 'flecks' | 'billow';
type Vec3 = [number, number, number];

/** Inverse of outCubic on 0..1. */
const invOutCubic = (s: number): number => 1 - Math.cbrt(1 - Math.max(0, Math.min(1, s)));

export default defineEffect({
  id: 'trail.silk-sleeve-afterimages',
  category: 'trail',
  title: 'Swinging silk sleeve afterimages',
  use: 'Play at a dancer’s or character’s shoulder when a wide silk sleeve whips through a long arc and leaves pale afterimage smears, bright edge streaks and flecks hanging in the air.',
  find: {
    en: ['swinging sleeve leaving pale afterimages', 'silk sleeve swing trail', 'sleeve motion smear', 'pale afterimage sleeve', 'flowing sleeve streaks', 'cloth swing afterimage'],
    zh: ['甩袖残影', '丝绸衣袖挥动', '袖子拖影', '挥袖流光', '古装衣袖残像'],
  },
  events: ['victory', 'level.complete', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.3,
  center: [0, 0.6],
  kind: 'strips',
  objects: ['sleeve'],
  params: {
    reach: { default: 1.5, min: 0.9, max: 2, about: 'Distance from the shoulder to the wrist, in units; the whole arc grows with it.' },
    sweep: { default: 3.15, min: 2.3, max: 3.9, about: 'Angle the sleeve swings through, in radians: 2.3 a short lift, 3.9 almost a half turn over the top.' },
    width: { default: 0.52, min: 0.3, max: 0.78, about: 'Width of the silk at its fullest, as a share of the reach.' },
    swingSpeed: { default: 1, min: 0.7, max: 1.7, about: 'How fast the sleeve whips through the arc: 0.7 a slow sweep, 1.7 a quick flick with a long settle.' },
    trail: { default: 0.55, min: 0.3, max: 0.9, about: 'How far the pale afterimage smear stretches behind the hem, as a share of the arc.' },
    streak: { default: 1, min: 0.45, max: 1.6, about: 'Width and brightness of the thin edge streaks and the trailing whip line.' },
    flecks: { default: 16, min: 6, max: 30, about: 'Pale flecks and glints of light shed along the swing.' },
    billow: { default: 1, min: 0.3, max: 1.5, about: 'How much the silk fills with air and waves through depth: 0.3 hangs flat, 1.5 swells into a great belly.' },
  },
  variants: {
    moonlit: {
      about: 'A slow pale moonlit sleeve: a cold ice-blue silk whose long afterimage smear lingers with many soft flecks.',
      colors: ['#cfe2ff', '#79a6e6', '#ffffff'], speed: 0.9,
      params: { reach: 1.7, swingSpeed: 0.8, trail: 0.82, billow: 1.2, streak: 1.1, flecks: 24 },
    },
    jadeCourt: {
      about: 'A court dancer in slim jade silk: a long narrow sleeve sweeps a wide arc with crisp bright streaks and few flecks.',
      colors: ['#2fbf9a', '#0f6b5c', '#d8fff0'],
      params: { reach: 1.9, width: 0.34, sweep: 3.7, billow: 0.55, trail: 0.7, streak: 1.3, flecks: 9, swingSpeed: 1.15 },
    },
    festival: {
      about: 'A festival crimson and gold sleeve: a great billowing cloth with dense gold flecks and bold streaks.',
      colors: ['#e0283c', '#7a1630', '#ffc23a'],
      params: { width: 0.72, billow: 1.4, flecks: 28, streak: 1.45, trail: 0.62, reach: 1.6, sweep: 3.3 },
    },
    quickFlick: {
      about: 'A short, snap-fast wrist flick: a small warm sleeve that cuts a tight arc and leaves a brief pale streak.',
      colors: ['#ffb86b', '#b34d2e', '#fff0c9'], speed: 1.3,
      params: { reach: 1.1, sweep: 2.45, swingSpeed: 1.55, trail: 0.38, width: 0.62, billow: 0.6, flecks: 8, streak: 1.15 },
    },
  },
  build(fx) {
    const { reach, sweep, width, swingSpeed, trail, streak, flecks, billow } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const own = (part: string): boolean => fx.recoloured(part, true);
    const motion = calm ? 0.5 : 1;

    // Seeded start angle and wave phase so every play is drawn by a slightly different hand.
    const phase = fx.rand.range(0, TAU);
    const a0 = A0 + fx.rand.range(-0.14, 0.14);

    // ---- timing. The wrist reaches the end of the arc at `done`; the hem lags behind it.
    const done = Math.min(0.82, 0.6 / swingSpeed);
    const lagU = Math.min(0.18, 0.94 - done);
    // Fast out, slow settle: the whip leaves the shoulder quickly and eases into the end of the arc.
    const head = (u: number): number => ease.outCubic(clamp01(u / done));
    const tail = (u: number): number => head(Math.max(0, u - lagU));
    const sTop = clamp01((Math.PI / 2 - a0) / sweep);
    const uTop = done * invOutCubic(sTop);
    const sigma = 0.17 + 0.13 * done;
    // The silk fills with air as it passes the top of the arc.
    const air = (u: number): number => Math.exp(-(((u - uTop) / sigma) ** 2));
    const sleeveEnd = Math.min(0.95, done + 0.24);
    const settleIn = done + 0.05;
    const settle = (u: number): number => (u <= settleIn ? 1 : 1 - ease.smooth(clamp01((u - settleIn) / Math.max(0.05, sleeveEnd - settleIn))));
    /** Full width of the silk in units at time u. */
    const swell = (u: number): number => width * reach * (0.45 + 0.75 * billow * air(u)) * settle(u);
    /** Width share along the cloth: wide at the loose hem (q = 0), gathered at the wrist (q = 1). */
    const gather = (q: number): number => 0.3 + 0.7 * (1 - q) ** 0.85;
    const bandQ = (s: number, u: number): number => {
      const h = head(u);
      const t = tail(u);
      return h - t > 1e-6 ? clamp01((s - t) / (h - t)) : 1;
    };

    // A point on the tilted swing plane: x right, y up and z toward the viewer.
    const arcPoint = (a: number, r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r * COS_T, Math.sin(a) * r * SIN_T + z];

    // A point on the sleeve: s runs along the arc fraction, across -1..1 is its width from the centre line.
    const silk = (s: number, u: number, across: number, phaseOff: number): Vec3 => {
      const q = bandQ(s, u);
      const a = a0 + sweep * s;
      const bell = Math.sin(Math.PI * q);
      const fill = air(u);
      const ripple = 0.055 * reach * motion * Math.sin(TAU * (q * 1.8 - u * 2.2) + phase + phaseOff) * bell * (0.4 + 0.6 * fill);
      const r = reach * (0.68 + 0.32 * q ** 0.75)
        + billow * 0.24 * reach * bell * fill
        + ripple
        + across * swell(u) * gather(q) * 0.5;
      const clothZ = 0.16 * billow * reach * motion * bell * Math.sin(TAU * (q * 1.2 - u * 2.4) + phase + phaseOff) * (0.35 + 0.65 * fill);
      const edgeZ = 0.12 * billow * reach * motion * bell * Math.sin(TAU * (q * 1.35 - u * 2.6) + phase * 1.4 + phaseOff) * (0.35 + 0.65 * fill) * across;
      return arcPoint(a, r, clothZ + edgeZ);
    };

    // ---- the sleeve: a silk band that whips along the arc, billowing at the top.
    fx.ribbon({
      name: 'sleeve', head, tail, segments: 32, path: (s, u) => silk(s, u, 0, 0), taper: gather,
      width: (u) => swell(u), color: ['secondary', 'primary', 'primary', 'accent'], alpha: 0.96, glow: 0.55,
    });
    // The inner lining, a deeper band along the underside of the silk.
    fx.ribbon({
      name: 'sleeve', head, tail, segments: 28, path: (s, u) => silk(s, u, -0.45, 0.9), taper: gather,
      width: (u) => swell(u) * 0.34, color: 'secondary', alpha: 0.9, glow: 0.35,
    });
    // Fold lines running the length of the silk, rippling out of step.
    for (const [across, phaseOff] of [[-0.74, 1.3], [-0.12, 3.1], [0.58, 2.6]] as const) {
      fx.ribbon({
        name: 'sleeve', head, tail, segments: 24, path: (s, u) => silk(s, u, across, phaseOff),
        taper: (q) => Math.sin(Math.PI * q) ** 0.5,
        width: (u) => reach * 0.07 * (0.45 + 0.55 * air(u)) * settle(u),
        color: ['secondary', 'accent', 'secondary'], alpha: 0.9, glow: 0.4,
      });
    }

    // ---- pale afterimages: broad continuous smears along the arc just behind the hem, not copies of past poses.
    const smearHead = (u: number): number => tail(u);
    const smearTail = (u: number): number => Math.max(0, smearHead(u) - trail);
    const swingEnd = done + lagU;
    const fadeStart = Math.min(0.86, swingEnd);
    const fade = (u: number): number => 1 - ease.smooth(clamp01((u - fadeStart) / Math.max(0.05, 0.995 - fadeStart)));
    const afterPath = (rBase: number, rSlope: number, phaseOff: number) => (s: number, u: number): Vec3 => {
      const a = a0 + sweep * s;
      const bell = Math.sin(Math.PI * clamp01(s));
      const r = reach * (rBase + rSlope * s) + 0.09 * billow * reach * bell * air(u);
      const z = 0.1 * billow * reach * motion * bell * Math.sin(TAU * (s * 1.5 - u * 2) + phase + phaseOff);
      return arcPoint(a, r, z);
    };
    fx.ribbon({
      name: 'afterimage', head: smearHead, tail: smearTail, segments: 36, path: afterPath(0.78, 0.1, 0.6),
      width: (u) => reach * width * (0.52 + 0.34 * billow * air(u)) * fade(u),
      taper: (q) => Math.sin(Math.PI * q) ** 0.45 * (0.3 + 0.7 * q),
      color: own('afterimage') ? ['primary', 'accent', 'primary'] : ['core', 'core', 'accent'],
      alpha: soft ? keys([0, 0.55], [0.55, 0.72], [1, 0]) : 1, glow: 0.8,
    });
    fx.ribbon({
      name: 'afterimage', head: smearHead, tail: (u) => Math.max(0, smearHead(u) - trail * 0.86), segments: 32,
      path: afterPath(1.03, 0.05, 1.8),
      width: (u) => reach * width * (0.16 + 0.1 * billow) * fade(u),
      taper: (q) => Math.sin(Math.PI * q) ** 0.5,
      color: own('afterimage') ? ['primary', 'accent', 'primary'] : ['core', 'core', 'accent'],
      alpha: soft ? keys([0, 0.62], [0.55, 0.78], [1, 0]) : 1, glow: 0.85,
    });

    // ---- bright edge streaks: thin lines riding both edges of the silk, plus a whip line left behind the hem.
    const edgeEnd = Math.min(0.98, swingEnd + 0.16);
    const settleEdge = (u: number): number => (u <= done ? 1 : 1 - ease.smooth(clamp01((u - done) / Math.max(0.05, edgeEnd - done))));
    const streakColors: readonly Role[] = own('edgeStreaks') ? ['primary', 'accent', 'primary'] : ['accent', 'core', 'core'];
    for (const [across, phaseOff] of [[1.06, 0.5], [-1.06, 2.1]] as const) {
      fx.ribbon({
        name: 'edgeStreaks', head, tail, segments: 32, path: (s, u) => silk(s, u, across, phaseOff),
        width: (u) => reach * (0.04 + 0.045 * streak) * (0.35 + 0.65 * air(u)) * settleEdge(u) * (across > 0 ? 1 : 0.72),
        taper: (q) => Math.sin(Math.PI * q) ** 0.65, color: streakColors, alpha: 1, glow: 0.8,
      });
    }
    fx.ribbon({
      name: 'edgeStreaks', head: (u) => Math.min(1, tail(u) + 0.03), tail: (u) => Math.max(0, tail(u) - trail * 0.82), segments: 30,
      path: (s, u) => {
        const a = a0 + sweep * s;
        const bell = Math.sin(Math.PI * clamp01(s));
        const r = reach * (0.94 + 0.07 * s) + 0.08 * billow * reach * bell * air(u);
        return arcPoint(a, r, 0.09 * billow * reach * motion * bell * Math.sin(TAU * (s * 1.6 - u * 2.2) + phase + 2.4));
      },
      width: (u) => reach * (0.04 + 0.04 * streak) * fade(u) * (0.45 + 0.55 * air(u)),
      taper: (q) => Math.sin(Math.PI * q) ** 0.7 * (0.35 + 0.65 * q),
      color: own('edgeStreaks') ? ['primary', 'accent', 'primary'] : ['accent', 'core', 'core'], alpha: 1, glow: 1,
    });

    // ---- flecks: pale motes and glints shed along the swing, spread through the depth of the tilted plane.
    const fleckColors: readonly Role[] = own('flecks') ? ['primary', 'accent', 'secondary'] : ['core', 'accent', 'primary'];
    const swingSec = done * DURATION;
    const depthOf = (p: { r: readonly [number, number, number, number]; y: number }): number => TAN_T * p.y + (p.r[3] - 0.5) * 0.5 * reach * k;
    fx.sprites({
      name: 'flecks', sprite: 'mote', count: Math.round(flecks * 0.7 * fx.intensity),
      at: 0.04, emit: Math.max(0.12, swingSec * 0.86), life: [0.34, 0.72],
      from: { shape: 'arc', r: reach * 0.85, a0: a0 + 0.12, a1: a0 + sweep * 0.92 },
      speed: [0.35 * reach, 1.15 * reach], gravity: 1.1, drag: 2.1,
      size: [0.05 * chunk, 0.095 * chunk], sizeOver: keys([0, 0.25], [0.35, 1], [1, 0.5]),
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.75], [1, 0]), color: fleckColors, glow: 0.85, depthOffset: depthOf,
    });
    fx.sprites({
      name: 'flecks', sprite: 'flare', count: Math.round(flecks * 0.45 * fx.intensity),
      at: Math.max(0, uTop * DURATION - 0.12), emit: 0.34, life: [0.16, 0.32],
      from: { shape: 'arc', r: reach * 0.92, a0: a0 + sweep * sTop - 0.42, a1: a0 + sweep * sTop + 0.42 },
      speed: [0.25 * reach, 0.8 * reach], gravity: 0.6, drag: 2.6,
      size: [0.055 * chunk, 0.105 * chunk], sizeOver: keys([0, 0.3], [0.4, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [1, 0]), color: fleckColors, glow: 1, depthOffset: depthOf,
    });

    // A soft light where the silk passes the top of the swing.
    const apex = a0 + sweep * sTop;
    fx.light({
      name: 'afterimage', at: Math.max(0, uTop * DURATION - 0.12), dur: 0.55,
      pos: [Math.cos(apex) * reach * 0.95, Math.sin(apex) * reach * 0.95 * COS_T],
      color: 'primary', intensity: keys([0, 0], [0.35, 0.8], [1, 0]), radius: 2.2 * reach,
    });

    fx.sound('sweep', { volume: 0.65 });
  },
});
