import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hingeGlint, pramFrame } from '../../shapes/ambient-stroller-fold-collapse.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'frameSize'
  | 'hingeSpeed'
  | 'foldSteps'
  | 'glintStrength'
  | 'tubeWidth'
  | 'bounce'
  | 'sparks'
  | 'puffs';

const DURATION = 1.4;
const FRAME_END = 0.93;
const UP = Math.PI / 2;

/** Builds both normal and reduced-motion versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const D = fx.duration;
  const S = fx.p.frameSize;
  const k = Math.sqrt(fx.intensity);
  const speed = fx.p.hingeSpeed;
  const steps = calm ? 2 : Math.max(2, Math.round(fx.p.foldSteps));
  const glint = fx.p.glintStrength;
  const tube = fx.p.tubeWidth;
  const bounceH = calm ? 0.04 : fx.p.bounce;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Total active folding window scales inversely with hingeSpeed so faster hinges lock sooner.
  const foldSpan = Math.min(0.68, Math.max(0.32, 0.56 / speed));
  const stepWin = foldSpan / steps;
  const lockU = foldSpan;
  const lockTime = lockU * D;

  // Smooth stepped joint progress for canopy (s1), pushbar (s2), and scissor legs (s3).
  const seg = (u: number, start: number, len: number): number => {
    if (u <= start) return 0;
    if (u >= start + len) return 1;
    return ease.outBack(Math.min(1, (u - start) / len)) * 0.92 + 0.08 * ease.out((u - start) / len);
  };
  const s1Curve = (u: number): number => Math.min(1, seg(u, 0.02, stepWin * 0.85));
  const s2Curve = (u: number): number => Math.min(1, seg(u, 0.02 + stepWin * (steps >= 3 ? 0.95 : 0.45), stepWin * 0.85));
  const s3Curve = (u: number): number => Math.min(1, seg(u, Math.max(0.08, foldSpan - stepWin), stepWin * 0.92));

  // Periodic sheen pulse across the frame on each joint click.
  const sheenCurve = (u: number): number => {
    if (u > lockU + 0.16) return Math.max(0, 1 - (u - (lockU + 0.16)) / 0.18) * 0.5;
    const p = (u / Math.max(0.1, foldSpan)) * steps;
    const f = p - Math.floor(p);
    return 0.25 + 0.75 * ease.out(1 - Math.min(1, f * 1.4));
  };

  // Settle bounce on the wheels once the last joint locks, then shrink cleanly to 0 before the end.
  const framePos = (u: number): Vec2 => {
    if (u < lockU) {
      const p = (u / Math.max(0.1, foldSpan)) * steps;
      const clickNudge = calm ? 0 : Math.sin((p - Math.floor(p)) * Math.PI) * 0.05 * S;
      return [0, 0.08 * S + clickNudge];
    }
    const after = u - lockU;
    const hopDur = 0.22;
    const hop = after < hopDur ? Math.sin((after / hopDur) * Math.PI) * bounceH : 0;
    return [0, 0.06 * S + hop];
  };
  const frameScale = (u: number): number => {
    if (u >= FRAME_END) return 0;
    if (u < 0.06) return 0.55 + 0.45 * ease.outBack(u / 0.06);
    if (u < 0.76) return 1;
    const t = (u - 0.76) / (FRAME_END - 0.76);
    const v = (1 - t) * (1 - t);
    return flat && v < 0.16 ? 0 : v;
  };

  // ---- 1. Sleek horizontal pavement settle ring & small comic dust puffs behind the folded bundle's wheels.
  const settleAt = Math.min(lockTime * 0.95, 0.62 * D);
  const settleDur = Math.min(0.32, D - settleAt - 0.14);
  const settleW = 0.84 * S * k;
  const settleH = 0.26 * S * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing', at: settleAt, dur: settleDur, pos: [0, -0.48 * S], size: [settleW, settleH],
      color: 'secondary', color2: 'primary', glow: 0,
      p: { radius: ramp(0.24, 0.92, ease.outCubic), width: ramp(0.18 * Math.min(chunk, 1.3), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing', at: settleAt, dur: settleDur, pos: [0, -0.48 * S], size: [settleW, settleH],
      color: 'secondary', color2: 'primary', glow: 0.55, alpha: fall(0.22, ease.out),
      p: { radius: ramp(0.24, 0.92, ease.outCubic), width: ramp(0.18, 0.04, ease.out), bloom: 0.65 },
    });
  }

  const puffSize = pix ? keys([0, 0.45], [0.2, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.76, 0.85], [1, 0]);
  fx.sprites({
    name: 'puffs', sprite: 'puff', at: Math.min(lockTime * 0.88, 0.56 * D), emit: 0.12,
    count: fx.p.puffs * fx.intensity, life: [0.22, 0.34],
    from: { shape: 'box', w: 0.68 * S, h: 0.12 * S, at: [0, -0.44 * S] },
    dir: UP, spread: 2.3, speed: [0.65 * S, 1.45 * S], drag: 2.5, gravity: -1.4,
    size: [0.095 * S, 0.165 * S], sizeOver: puffSize, alphaOver: flat ? undefined : fade(0.1, 0.34),
    color: ['secondary', 'primary'], glow: soft ? 0.28 : 0,
  });

  // ---- 2. Articulated comic pram frame folding in stepped moves around its central silver hinge.
  fx.shape(pramFrame, {
    name: 'frame', at: 0, dur: D, pos: framePos, size: (u) => S * k * frameScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.52 : 0,
    alpha: flat ? 1 : keys([0, 0.3], [0.06, 1], [0.82, 1], [FRAME_END, 0]),
    p: { s1: s1Curve, s2: s2Curve, s3: s3Curve, tube, sheen: sheenCurve },
  });

  // ---- 3. Comic fold motion speed arcs tracing the inward swing of the canopy, pushbar and legs.
  const arcDefs: readonly { atShare: number; r: number; a0: number; a1: number; ox: number; oy: number }[] = [
    { atShare: 0.03, r: 0.64, a0: 0.35, a1: 1.85, ox: 0.05, oy: 0.22 },
    { atShare: 0.03 + stepWin * 0.85, r: 0.72, a0: 2.35, a1: 0.65, ox: -0.04, oy: 0.14 },
    { atShare: Math.max(0.1, foldSpan - stepWin * 0.95), r: 0.58, a0: -0.55, a1: -1.45, ox: 0.04, oy: -0.18 },
  ];
  const arcCount = calm ? 1 : Math.min(arcDefs.length, steps);
  for (let i = 0; i < arcCount; i += 1) {
    const a = arcDefs[i];
    if (a) {
      const tAt = a.atShare * D;
      const aDur = Math.min(Math.max(0.24, stepWin * 1.15 * D), D - tAt - 0.14);
      fx.ribbon({
        name: 'arcs', at: tAt, dur: aDur,
        path: (s, u) => {
          const ang = a.a0 + (a.a1 - a.a0) * s;
          const rad = a.r * S * (1.02 - 0.14 * ease.out(u));
          return [a.ox * S + Math.cos(ang) * rad, a.oy * S + Math.sin(ang) * rad];
        },
        head: ramp(0.12, 1, ease.outCubic),
        tail: keys([0, 0], [0.24, 0], [1, 1]),
        width: (u) => 0.11 * S * k * keys([0, 0.45], [0.24, 1], [0.78, 0.7], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['accent', 'core', 'accent'], alpha: 1, glow: soft ? 0.82 : 0.12, segments: 14,
      });
    }
  }

  // ---- 4. Bright comic-style metallic hinge glints flashing on every stepped joint click.
  const glintSpots: readonly Vec2[] = [
    [0.24 * S, 0.34 * S],
    [-0.28 * S, 0.40 * S],
    [0.02 * S, 0.04 * S],
    [0.16 * S, -0.26 * S],
  ];
  for (let i = 0; i < steps; i += 1) {
    const isLast = i === steps - 1;
    const tAt = Math.min((0.06 + (i / steps) * foldSpan * 0.92) * D, 0.72 * D);
    const gDur = Math.min(isLast ? 0.38 : 0.28, D - tAt - 0.1);
    const spot = isLast ? ([0, 0.02 * S] as const) : (glintSpots[i % glintSpots.length] ?? ([0, 0.05 * S] as const));
    const gSize = (isLast ? 0.56 : 0.42) * S * (0.55 + 0.45 * glint) * k;
    fx.shape(hingeGlint, {
      name: 'glints', at: tAt, dur: gDur, pos: spot,
      size: (u) => gSize * keys([0, 0.2], [0.24, 1.05], [0.72, 0.85], [1, 0])(u),
      rot: calm ? 0.1 : ramp(-0.2 + i * 0.35, 0.55 + i * 0.35, ease.out),
      color: 'accent', color2: 'core', alpha: flat ? 1 : fall(0.45, ease.out), glow: soft ? 0.95 : 0.18,
      p: { radius: 0.84, width: 0.22 },
    });
  }

  // Final crisp lock-click ring right around the central silver hinge when the last joint locks.
  const lockRingAt = Math.min(lockTime * 0.9, 0.62 * D);
  const lockRingDur = Math.min(0.28, D - lockRingAt - 0.16);
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing', at: lockRingAt, dur: lockRingDur, pos: [0, 0.02 * S], size: 0.72 * S * k,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.16 * Math.min(chunk, 1.3), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing', at: lockRingAt, dur: lockRingDur, pos: [0, 0.02 * S], size: 0.72 * S * k,
      color: 'accent', color2: 'core', glow: 0.9, alpha: fall(0.24, ease.out),
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: 0.85 },
    });
  }

  // ---- 5. Metallic click sparks snapping off the locking lever & hinge and arcing down with gravity.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: 0.06, emit: Math.min(0.52 * D, Math.max(0.24, foldSpan * 0.8 * D)),
    count: fx.p.sparks * fx.intensity, life: [0.22, 0.42],
    from: { shape: 'ring', r: 0.26 * S, at: [0, 0.04 * S] },
    dir: UP, spread: 3.4, speed: [1.9 * S, 3.6 * S], drag: 2.2, gravity: 11.5,
    size: [0.055, 0.1], aspect: [2.2, 4.0],
    sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.45], [0.18, 1], [1, 0]),
    alphaOver: flat ? undefined : fade(0.06, 0.3),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.16,
  });

  // ---- Light, subtle click feel, and comic mechanical fold sounds (all kept in reduced motion).
  fx.light({
    name: 'light', at: 0, dur: 0.88 * D, pos: [0, 0.04 * S], color: 'accent',
    intensity: (u) => (0.5 + 0.55 * glint) * sheenCurve(u) * keys([0, 0.4], [0.15, 1], [0.85, 0.5], [1, 0])(u),
    radius: 2.8 * S,
  });

  fx.feel({ at: lockTime, shake: 0.11 });
  fx.sound('whoosh', { at: 0, volume: 0.48, pitch: 1.15 });
  for (let i = 0; i < steps; i += 1) {
    const tAt = Math.min((0.06 + (i / steps) * foldSpan * 0.92) * D, 0.72 * D);
    fx.sound('pop', { at: tAt, volume: 0.48, pitch: 1.05 + 0.14 * i });
  }
  fx.sound('hit', { at: lockTime, volume: 0.54, pitch: 1.25 });
  fx.sound('sparkle', { at: lockTime, volume: 0.42, pitch: 1.2 });
}

export default defineEffect({
  id: 'ambient.stroller-fold-collapse',
  title: 'Stroller Fold Collapse',
  category: 'ambient',
  kind: 'jolt',
  objects: ['frame'],
  use: 'A travel pushchair or collapsible prop folds down in crisp comic steps around its central hinge, flashing glints at each click before settling into a compact bundle.',
  find: {
    en: ['stroller fold', 'pram collapse', 'hinge click', 'comic fold', 'pushchair', 'folding frame', 'mechanical click', 'compact pack'],
    zh: ['婴儿车折叠', '铰链折叠', '咔哒收起', '推车收合', '漫画折迭'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0, 0.05],
  // At frameSize 1.9, glintStrength 1.9, bounce 0.5 and sparks 36, the folding frame, glints and sparks reach ~2.6 units.
  extentMax: 2.9,
  elemental: true,
  source: 'stroller-fold-collapse/pram-hinge-fold-ladder',
  params: {
    frameSize: { default: 1.35, min: 0.7, max: 1.9, about: 'Overall size of the folding pushchair frame in units.' },
    hingeSpeed: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'How briskly the hinged joints swing shut: 0.55 is deliberate, 1.75 snaps together rapidly.',
    },
    foldSteps: {
      default: 3, min: 2, max: 4,
      about: 'Number of stepped mechanical fold clicks and comic glints before the frame locks; rounded to a whole number.',
    },
    glintStrength: { default: 1.0, min: 0.35, max: 1.9, about: 'Size and brightness of the comic-style metallic glints flashing at each joint click.' },
    tubeWidth: { default: 1.0, min: 0.6, max: 1.6, about: 'Thickness of the aluminium frame tubes, hinge pin and wheel rims.' },
    bounce: { default: 0.22, min: 0.05, max: 0.5, about: 'How high the compact folded bundle hops when it settles onto its wheels, in units.' },
    sparks: { default: 16, min: 0, max: 36, about: 'Metallic click sparks popping from the hinge and locking lever; 0 for none.' },
    puffs: { default: 10, min: 0, max: 24, about: 'Small comic dust puffs rising from under the wheels on settle; 0 for none.' },
  },
  variants: {
    silverPram: {
      about: 'A classic silver-and-navy travel pushchair snapping shut in three crisp clicks with golden comic glints.',
      colors: ['#dce4ee', '#364d73', '#ffcf33', '#ffffff'],
      params: { glintStrength: 1.35, foldSteps: 3, sparks: 22 },
    },
    turboSnap: {
      about: 'A compact crimson stroller collapsing rapidly in two brisk clicks with bright sparks and no settle dust.',
      colors: ['#ff5a5f', '#422038', '#ffe64d', '#fff8d6'],
      speed: 1.35,
      params: { frameSize: 0.95, hingeSpeed: 1.65, foldSteps: 2, puffs: 0, sparks: 28 },
    },
    vintageCarriage: {
      about: 'A large brass-and-emerald vintage pram folding slowly through four deliberate clicks with a playful wheel hop.',
      colors: ['#e0b85c', '#205946', '#66ffd6', '#fffbe6'],
      speed: 0.78,
      params: { frameSize: 1.65, hingeSpeed: 0.62, foldSteps: 4, tubeWidth: 1.35, bounce: 0.36 },
    },
    blueprintFold: {
      about: 'A crisp cyan-and-indigo mechanical blueprint fold with slender tubes, bright glints and no sparks or dust.',
      colors: ['#5ce1ff', '#1c3b7a', '#ff70e0', '#e8ffff'],
      params: { tubeWidth: 0.72, glintStrength: 1.5, sparks: 0, puffs: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
