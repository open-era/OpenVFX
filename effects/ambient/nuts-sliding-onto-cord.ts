import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { hexNutSolid, nutGlint } from '../../shapes/glossy-nut-cord.ts';

/** Total length of the play: nuts thread on, settle, a gloss runs the row, then the cord shrinks away. */
const DURATION = 3;
/** Height of the cord's near end above the floor, before intensity scaling. */
const NEAR_H = 0.42;
/** Radius of the shallow arc the cord bows along in depth, so the scene stands in space. */
const ARC_R = 24;
/** Cord left clear past the outermost seated nut, each end. */
const LUG = 0.55;
/** How far inside the cord's near end a nut first appears on it. */
const ENTER = 0.3;
/** Seconds the seated row holds for its gloss sweep and the closing shrink. */
const FADE = 0.34;
/** Seconds the first nut waits before it starts to slide. */
const LEAD = 0.12;
/** Seconds the gloss sparkle takes to run the length of the cord. */
const SWEEP = 0.62;

type Controls = 'count' | 'nutSize' | 'gap' | 'slant' | 'gauge' | 'turns' | 'pace' | 'settle' | 'glints';

export default defineEffect({
  id: 'ambient.nuts-sliding-onto-cord',
  title: 'Glossy nuts sliding onto cord',
  category: 'ambient',
  use: 'Play on a prop or an empty spot when glossy hex nuts thread one after another onto a cord and slide into a neat row.',
  find: {
    en: ['glossy nuts sliding onto cord', 'hex nuts threading onto a rope', 'metal nuts strung on a cord', 'chrome nuts slide onto a line', 'socket nuts threading a wire'],
    zh: ['光泽螺母滑上绳子', '六角螺母串上绳索', '金属螺母穿进绳子', '螺母沿着细绳滑成一排'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.5,
  center: [0, 0.55],
  kind: 'cord',
  objects: ['nuts'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'How many hex nuts thread onto the cord.' },
    nutSize: { default: 0.26, min: 0.16, max: 0.32, about: 'Outer radius of each hex nut, across its corners.' },
    gap: { default: 1.22, min: 1.08, max: 1.55, about: 'Space between seated nuts as a multiple of their width; 1.08 seats them almost touching.' },
    slant: { default: 0.42, min: 0.12, max: 0.46, about: 'How much higher the far end of the cord sits than the near end.' },
    gauge: { default: 0.48, min: 0.32, max: 0.58, about: 'Thickness of the cord as a share of a nut outer radius.' },
    turns: { default: 1.5, min: 0, max: 4, about: 'Whole rolls each nut makes around the cord as it slides into place; 0 keeps it steady.' },
    pace: { default: 1, min: 0.45, max: 1.5, about: 'Seconds over which the nuts start to thread, from the first to the last.' },
    settle: { default: 4.6, min: 2.4, max: 7.5, about: 'How sharply each nut brakes into its seat; higher brakes sooner.' },
    glints: { default: 9, min: 3, max: 20, about: 'Number of sparkle glints that twinkle along the cord.' },
  },
  variants: {
    goldThread: {
      about: 'Chunky warm-gold nuts roll slowly onto a thicker cord.',
      params: { nutSize: 0.31, gap: 1.26, turns: 2.4, pace: 1.3, gauge: 0.52, settle: 3.6 },
      colors: ['#ffc94a', '#8a4a16', '#fff3c4'],
    },
    rapidRow: {
      about: 'A longer row of small nuts threads on and brakes quickly in a tight line.',
      params: { count: 6, nutSize: 0.18, gap: 1.1, turns: 0.35, pace: 0.5, settle: 6.8, slant: 0.2, glints: 12 },
    },
    heavyDrop: {
      about: 'A short row of big nuts slides down a steep cord on a long glide.',
      params: { count: 3, nutSize: 0.32, gap: 1.45, slant: 0.46, turns: 0.6, settle: 2.6, pace: 1.5, gauge: 0.52, glints: 7 },
    },
  },
  build(fx) {
    const { count, nutSize, gap, slant, gauge, turns, pace, settle, glints } = fx.p as Record<Controls, number>;
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(1, Math.round(count));
    const nr = nutSize * k;                              // seated nut outer radius, across its corners
    const halfBase = (n - 1) * nutSize * gap + LUG;      // half the cord's horizontal reach, before intensity
    const S = halfBase * k;
    const rise = slant * k;
    const yNear = NEAR_H * k;
    const cordW = gauge * nr;
    const R = ARC_R * k;
    const bowS = ARC_R - Math.sqrt(ARC_R * ARC_R - halfBase * halfBase);
    // Depth offset that lands each nut's flat projection on the cord's in both the top-down and the side view.
    const awayC = (0.268 * (NEAR_H + slant / 2) - 0.5 * bowS) * k;
    const ca = awayC + R;                                // centre of the shallow arc in (right, away)
    const X0 = -(halfBase - ENTER) * k;                  // where a nut first appears on the cord's near end
    const hAt = (x: number): number => yNear + (rise * (x + S)) / (2 * S);
    const aAt = (x: number): number => awayC + R - Math.sqrt(Math.max(0, R * R - x * x));
    const exitAt = DURATION - FADE;
    const goneBy = DURATION - 0.06;
    const reveal = (age: number): number => ease.outCubic(clamp01(age / 0.45));
    const closeNow = (age: number): number => ease.smooth(clamp01((age - exitAt) / (goneBy - exitAt)));
    const enter = (age: number): number => ease.outCubic(clamp01(age / 0.12));

    // Soft dark shadow lying on the floor under the cord, one ground ribbon; it writes on with the cord.
    fx.ribbon({
      name: 'shadow', space: 'ground', dur: DURATION, segments: 26, glow: 0, color: 'dark',
      head: (u: number) => reveal(u * DURATION) * (1 - closeNow(u * DURATION)),
      width: cordW * 1.7,
      taper: (s: number) => 0.4 + 0.6 * Math.sqrt(Math.max(0, Math.sin(Math.PI * s))),
      path: (s: number) => {
        const x = (2 * s - 1) * S;
        return [x, aAt(x), 0];
      },
    });

    // The cord itself: a world ribbon along the rising, gently bowed centreline; it extends as the first nut arrives.
    fx.ribbon({
      name: 'cord', dur: DURATION, segments: 40, glow: 0.2,
      color: 'secondary',
      head: (u: number) => reveal(u * DURATION) * (1 - closeNow(u * DURATION)),
      width: cordW,
      taper: (s: number) => 0.86 + 0.14 * Math.sin(Math.PI * s),
      path: (s: number) => {
        const x = (2 * s - 1) * S;
        return [x, hAt(x), -aAt(x)];
      },
    });

    // A bright twist strand winds around the cord body in space: the glossy highlight that reads as braid and sheen.
    const braidPhase = fx.rand.range(0, TAU);
    const braids = Math.max(3, Math.round(S * 1.5));
    const braid = (s: number): number => TAU * braids * s + braidPhase;
    fx.ribbon({
      name: 'cord', dur: DURATION, segments: 56, glow: 0.7,
      color: ['accent', 'core', 'accent'],
      head: (u: number) => reveal(u * DURATION) * (1 - closeNow(u * DURATION)),
      width: cordW * 0.5,
      taper: (s: number) => 0.22 + 0.78 * Math.abs(Math.cos(braid(s))),
      path: (s: number) => {
        const x = (2 * s - 1) * S;
        const ph = braid(s);
        return [x, hAt(x) + cordW * 0.26 * Math.cos(ph), -aAt(x) + cordW * 0.24 * Math.sin(ph)];
      },
    });

    // The nuts: solid hex nuts. The first one slides to the far seat, the next stops short of it, and so on, so
    // every nut threads on behind the one before and none catches up. Each start waits for the nut ahead to be a
    // little over a diameter clear of the entry, however short the gap between starts is set.
    const starts: number[] = [];
    let nextStart = LEAD;
    for (let i = 0; i < n; i++) {
      starts.push(nextStart);
      if (i < n - 1) {
        const remain = DURATION - nextStart;
        const seatAhead = ((n - 1) / 2 - i) * 2 * nutSize * gap;
        const travelAhead = seatAhead + halfBase - ENTER;
        const need = Math.min(0.98, (1.25 * 2 * nutSize) / travelAhead);
        const clearTime = (-Math.log(1 - need * (1 - Math.exp(-settle))) / settle) * remain;
        nextStart += Math.max(pace / (n - 1), clearTime);
      }
    }
    for (let i = 0; i < n; i++) {
      const start = starts[i]!;
      const dur = DURATION - start;
      const restX = (((n - 1) / 2 - i) * 2 * nutSize * gap) * k;
      const sin0 = X0 / R, sin1 = restX / R;
      const d = settle / dur;
      const travEnd = (1 - Math.exp(-settle)) / d;
      const lift = (rise * (restX - X0)) / (2 * S * travEnd);
      const oz = hAt(X0);
      const q = (u: number): number => (1 - Math.exp(-settle * u)) / (1 - Math.exp(-settle));
      const spin = calm ? turns * 0.12 : turns;
      const roll0 = ((i % 2) * Math.PI) / 6 + fx.rand.range(-0.1, 0.1);
      fx.mesh({
        name: 'nuts', geometry: hexNutSolid, at: start, dur,
        count: 1, variation: 0, pos: [0, ca, oz],
        radius: R,
        size: (u: number) => nr * enter(u * dur) * (1 - closeNow(start + u * dur)),
        rot: (u: number) => -Math.PI / 2 + Math.asin(sin0 + (sin1 - sin0) * q(u)),
        tilt: (u: number) => roll0 + TAU * spin * (1 - q(u)),
        color: 'accent', color2: 'primary', color3: 'core',
        rim: 1.05, emissive: flat ? 0.16 : 0.34,
        fallback: 'none',
      });
      const seat = start + dur * 0.56;
      if (seat < DURATION - FADE) fx.sound('tick', { at: seat, pitch: 1.04 + 0.085 * i, volume: 0.2 });
    }

    // Sparkle glints twinkle in the space around the cord while the nuts slide on.
    const emitAt = LEAD * 0.5;
    const emitSpan = Math.max(0.3, Math.min(DURATION - 0.66, LEAD + pace + 0.9) - emitAt);
    const glintCount = Math.max(2, Math.round(glints * fx.intensity));
    fx.field({
      name: 'glints', sprite: 'flare', at: emitAt, count: glintCount, emit: emitSpan,
      life: [0.28, 0.58],
      from3d: {
        shape: 'box', at: [0, yNear + rise / 2, -awayC],
        w: 2 * S * 0.92, h: rise + Math.max(0.24 * k, cordW * 3.4), d: cordW * 2.6 + 0.14 * k,
      },
      from: { shape: 'box', at: [0, yNear + rise / 2], w: 2 * S * 0.92, h: rise + 0.26 * k },
      speed: [0.03, 0.16], gravity: -0.14, drag: 1.5,
      size: [0.04 * k, 0.085 * k],
      sizeOver: keys([0, 0], [0.22, 1], [0.68, 0.82], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.66, 0.85], [1, 0]),
      color: ['core', 'accent', 'core'], glow: 0.92,
    });

    // A camera glint runs the length of the seated row and catches the gloss on every nut.
    const sweepAt = DURATION - FADE - SWEEP - 0.04;
    const sweepSpan = (halfBase - LUG) * k + nr * 0.72;
    fx.shape(nutGlint, {
      name: 'glints', at: sweepAt, dur: SWEEP,
      pos: (u: number): Vec3 => {
        const x = (-1 + 2 * ease.smooth(u)) * sweepSpan;
        return [x, hAt(x) + cordW * 0.2, -aAt(x) + cordW * 1.5 + 0.05];
      },
      size: (u: number) => 0.2 * k * Math.sin(Math.PI * clamp01(u)),
      color: 'core', color2: 'accent', glow: 1,
      p: { core: 0.18, rays: 0.55, sharp: 5 },
    });

    fx.sound('sweep', { at: 0.03, volume: 0.2, pitch: 0.94 });
    fx.sound('shimmer', { at: sweepAt, volume: 0.36, pitch: 1.06 });
    fx.sound('sparkle', { at: sweepAt + SWEEP * 0.45, volume: 0.32, pitch: 1.1 });
    if (!calm) fx.feel({ at: sweepAt + SWEEP * 0.35, shake: 0.03 });
  },
});
