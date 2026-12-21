import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Param = 'pulseSpeed' | 'surge' | 'traceWidth' | 'beadSpacing' | 'beads' | 'neck' | 'poolSize' | 'length' | 'sparks';
import { disc, ring } from '../../shapes/basic.ts';
import { circuitBoard } from '../../shapes/tech-board.ts';

/** One beat of the loop. 2 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const P = 2;
/** Beads are released in beats of this many. */
const BEAT = 3;
/** When the pooled charge is let through the neck, in seconds into the loop, and how long its drain takes. */
const DRAIN = 1.5;
const DRAIN_TIME = 0.28;
/** Where along the trace the neck sits, as a share of its length. */
const NECK = 0.7;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export default defineEffect({
  id: 'tech.circuits',
  title: 'Copper rush',
  category: 'tech',
  kind: 'pathpulse',
  objects: ['board'],
  use: 'Charge races along a circuit trace and bunches up behind a narrow neck: a powered machine, a hacking or wiring puzzle, a console coming alive. Place it at the middle of the board; the beads run left to right.',
  find: {
    en: ['circuit', 'circuit board', 'copper trace', 'electric current', 'data flow', 'pcb', 'charge beads', 'machine power', 'wiring'],
    zh: ['电路', '电路板', '铜线', '电流', '数据流', '充电'],
  },
  events: ['charge.release', 'ui.ready'],
  timing: 'loop',
  duration: P,
  release: 0.5,
  extent: 3.3,
  // At length 3.4 the board reaches 4 units either side of the middle; the pool and the pad stay inside it.
  extentMax: 4.4,
  elemental: true,
  source: 'circuits/copper-rush',
  params: {
    pulseSpeed: { default: 1, min: 0.7, max: 2, about: 'How fast the beads race along the trace: 0.7 an easy flow, 2 a rush.' },
    surge: { default: 0.6, min: 0, max: 1.5, about: 'How much faster each beat of beads runs than the one before; 0 runs them all at one pace.' },
    traceWidth: { default: 0.2, min: 0.1, max: 0.4, about: 'Width of the copper trace in units; the beads grow with it.' },
    beadSpacing: { default: 0.3, min: 0.18, max: 0.6, about: 'Gap between the beads as they bunch up behind the neck, in units (closer if the trace is too short to hold them).' },
    beads: { default: 9, min: 4, max: 16, about: 'How many beads of charge race along the trace.' },
    neck: { default: 0.35, min: 0.2, max: 0.8, about: 'How narrow the neck in the trace is, as a share of its width: 0.2 a thread, 0.8 hardly a pinch.' },
    poolSize: { default: 0.5, min: 0.25, max: 1, about: 'Radius of the glowing pool of charge that builds behind the neck, in units.' },
    length: { default: 2.4, min: 1.6, max: 3.4, about: 'Half the length of the trace, in units: the board is a little longer than the trace.' },
    sparks: { default: 10, min: 0, max: 24, about: 'How many sparks fly as the pool bursts through the neck; 0 for none.' },
  },
  variants: {
    overclock: {
      about: 'Overclocked: sixteen beads, each beat much faster than the last, bursting through in a shower of sparks.',
      params: { pulseSpeed: 2, surge: 1.5, beads: 16, beadSpacing: 0.18, sparks: 24 },
    },
    bottleneck: {
      about: 'A clogged line: a thread of a neck, a crowd of beads and a large glowing pool behind it.',
      params: { neck: 0.2, beads: 14, beadSpacing: 0.2, poolSize: 1, pulseSpeed: 0.8 },
    },
    fine: {
      about: 'Fine wiring: a thin long trace with a few widely spaced beads and no sparks.',
      params: { traceWidth: 0.1, beads: 6, beadSpacing: 0.55, length: 3.2, sparks: 0, surge: 0.2 },
    },
    redline: {
      about: 'A short, hot circuit: red-orange charge on a bare trace with no board under it.',
      colors: ['#ff5a2a', '#7a1010', '#ffd04a', '#fff0c0'], params: { length: 1.8, pulseSpeed: 1.6 }, parts: { board: { off: true } },
    },
    roofWirePulse: {
      about: 'A tight blue pulse follows the bend in a long roof wire and runs to the terminal.',
      colors: ['#305da6', '#214682', '#073cff', '#489aff'],
      params: { length: 3.3, traceWidth: 0.12, beads: 4, beadSpacing: 0.18, pulseSpeed: 0.7, surge: 0, neck: 0.8, sparks: 0 },
      parts: { board: { off: true }, pool: { off: true }, beads: { size: 1.7 } },
    },
  },
  build(fx) {
    circuit(fx, false);
  },
  reduced(fx) {
    circuit(fx, true);
  },
});

function circuit(fx: Fx<Param>, calm: boolean): void {
  {
    const n = fx.intensity;
    // Everything shuts to nothing over the release, so a flat theme shows no ghost.
    const shut = fall(0);
    const L = fx.p.length;
    const tw = fx.p.traceWidth;
    const count = Math.max(1, Math.round(fx.p.beads / (calm ? 2 : 1)));
    const groups = Math.ceil(count / BEAT);

    // The trace: left along the board, a bend up, then straight to the pad. All parts stay flush on the ground
    // plane (z = 0) so the WebGL2 2D ortho clip never drops the simulated beads while three.js lays the board in depth.
    const padScale = fx.rand.range(0.97, 1.03);
    const sparkLift = fx.rand.range(0.16, 0.24);
    const pts: Vec3[] = [
      [-L, -0.6, 0],
      [-0.35 * L, -0.6, 0],
      [-0.35 * L + 0.6, 0, 0],
      [L, 0, 0],
    ];
    const cum = [0];
    for (let i = 1; i < pts.length; i += 1) {
      cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1], pts[i]![2] - pts[i - 1]![2]));
    }
    const total = cum[cum.length - 1]!;
    const along = (s: number): Vec3 => {
      const d = clamp(s) * total;
      let k = 1;
      while (k < cum.length - 1 && cum[k]! < d) k += 1;
      const f = (d - cum[k - 1]!) / Math.max(1e-6, cum[k]! - cum[k - 1]!);
      const a = pts[k - 1]!;
      const b = pts[k]!;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };

    // The board lying flat on the floor beneath the trace.
    const bw = L + 0.7;
    const Sb = Math.max(bw, 0.95) / 0.95;
    fx.shape(circuitBoard, {
      name: 'board', space: 'ground', close: { size: shut }, pos: [0, -0.3, 0], size: Sb, color: 'secondary', color2: 'accent', alpha: 1, glow: 0.4,
      p: { wide: bw / Sb, tall: 0.95 / Sb, round: 0.12, dots: 0.9 * Sb * 5, edge: 0.07 },
    });

    // The copper trace, pinched at the neck.
    const neckW = fx.p.neck;
    fx.ribbon({
      name: 'trace', space: 'ground', close: { size: shut, alpha: shut }, path: (s): Vec3 => along(s), head: 1, tail: 0, width: tw,
      taper: (s) => 1 - (1 - neckW) * Math.exp(-(((s - NECK) / 0.07) ** 2)), color: ['primary', 'secondary', 'primary'], alpha: 1, glow: 0.5, segments: 60,
    });
    const padAt = along(1);
    fx.shape(ring, {
      name: 'trace', space: 'ground', close: { size: shut }, pos: padAt, size: (u) => padScale * keys([0, 0.45], [0.8, 0.45], [0.88, 0.6], [1, 0.45])(u), color: 'primary', color2: 'core',
      alpha: 1, glow: 0.5, p: { radius: 0.6, width: 0.16, bloom: 0.4 },
    });

    // Beads: released in beats, each beat quicker than the one before, bunching behind the neck and then let through it.
    const r = 0.6 * tw + 0.08;
    const spaceS = Math.min(fx.p.beadSpacing, (NECK * total - 0.3) / count) / total;
    const gstep = 0.7 / groups;
    const info = (i: number) => {
      const g = Math.floor(i / BEAT);
      const t0 = 0.05 + g * gstep + (i % BEAT) * 0.04;
      const T = 0.5 / fx.p.pulseSpeed / (1 + fx.p.surge * 0.3 * g);
      const slot = Math.max(0.03, NECK - (i + 1) * spaceS);
      const dS = DRAIN + 0.02 * i;
      return { t0, T, slot, dS };
    };
    const sAt = (i: number, t: number): number => {
      const { t0, T, slot, dS } = info(i);
      let s = slot * ease.out(clamp((t - t0) / T));
      if (t > dS) s = slot + (1 - slot) * ease.in(clamp((t - dS) / DRAIN_TIME));
      return s;
    };
    const sizeAt = (i: number, t: number): number => {
      const { t0, dS } = info(i);
      if (t < t0) return 0;
      const q = clamp((t - dS) / DRAIN_TIME);
      return r * clamp((t - t0) / 0.06) * (1 - clamp((q - 0.7) / 0.3));
    };
    // One sim draws every bead along the trace, each with a streak behind it as long as its pace (none while it
    // waits), so the trace costs one draw item however many beads run. Everything is a function of the time in the loop.
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    fx.sim<Record<string, never>>({
      name: 'beads', space: 'ground', init: () => ({}), step: () => undefined,
      draw: (_s, pen, t) => {
        const tt = t % P;
        for (let i = 0; i < count; i += 1) {
          const size = sizeAt(i, tt);
          const s = sAt(i, tt);
          const here = along(s);
          const v = Math.abs(s - sAt(i, Math.max(0, tt - 0.03)));
          const len = Math.min(0.12, v * 2.6) * total;
          if (size > 0.001 && len > 0.05 && !pix) {
            const back = along(Math.max(0, s - len / total));
            pen.mark({
              x: (here[0] + back[0]) / 2, y: (here[1] + back[1]) / 2, z: (here[2] + back[2]) / 2,
              size: size * 0.55, sprite: 'spark', color: 'accent',
              rot: Math.atan2(here[1] - back[1], here[0] - back[0]), aspect: Math.max(1, len / (size * 1.1)), glow: 0.9,
            });
          }
          if (size > 0.001) {
            pen.mark({ x: here[0], y: here[1], z: here[2], size: size * (soft ? 1.9 : 1.45), sprite: soft ? 'glow' : 'mote', color: 'accent', alpha: soft ? 0.55 : 1, glow: 1 });
            pen.mark({ x: here[0], y: here[1], z: here[2], size, sprite: 'mote', color: 'core', glow: 1 });
          }
        }
      },
    });

    // The pool of charge behind the neck: it swells with every bead that arrives and drains as they go through.
    const arrived = (t: number): number => {
      let sum = 0;
      for (let i = 0; i < count; i += 1) {
        const { t0, T } = info(i);
        sum += clamp((t - t0) / T);
      }
      return sum / count;
    };
    fx.shape(disc, {
      name: 'pool', space: 'ground', close: { size: shut }, pos: along(NECK - 0.07), size: (u) => fx.p.poolSize * (0.15 + 0.85 * arrived(u * P)) * (1 - clamp((u * P - DRAIN) / 0.3)) * 2.4,
      color: 'accent', color2: 'core', alpha: 0.6, glow: 0.9, p: { radius: 0.4, bloom: 0.5 },
    });

    // Sparks as the pool bursts through the neck. They may be blown about.
    if (!calm && fx.p.sparks >= 1) {
      const neckAt = along(NECK);
      fx.sprites({
        name: 'sparks', space: 'ground', close: { size: shut }, sprite: 'spark', at: DRAIN, count: fx.p.sparks * n, emit: 0.25, life: [0.12, 0.22],
        depthOffset: (p) => sparkLift + (0.15 + 1.1 * p.u) * p.r[3],
        from: { shape: 'disc', r: 0.1, at: [neckAt[0], neckAt[1]] },
        speed: [1.5, 4], drag: 4, size: [0.04, 0.08], aspect: [1.5, 3], sizeOver: keys([0, 1], [1, 0.2]), color: ['core', 'accent', 'primary'], glow: 1,
      });
    }

    fx.sound('zap', { volume: 0.4, loop: true });
  }
}
