import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Knob = 'bubbles' | 'size' | 'spread' | 'drop' | 'pace' | 'jostle' | 'pops' | 'spray' | 'slick';

const DURATION = 2.6;
const HALF = 1.8;
const TONES: readonly Role[] = ['primary', 'secondary', 'accent'];

interface Bubble {
  a: number;
  v: number;
  z: number;
  r: number;
  role: number;
  popU: number;
  endU: number;
  jA: number;
  jV: number;
  jZ: number;
  fA: number;
  fV: number;
  fZ: number;
  pA: number;
  pV: number;
  pZ: number;
  spin: number;
  seed: number;
}

const surfaceAt = (x: number, drop: number): number => drop * 0.5 * Math.max(0, 1 - x / HALF);

function glide(s: number): number {
  const x = clamp01(s);
  return 0.5 * x * x * (3 - 2 * x) + 0.5 * Math.pow(x, 1.55);
}

function draw(calm: boolean) {
  return (fx: Fx<Knob>): void => {
    const { bubbles, size, spread, drop, pace, jostle, pops, spray, slick } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const r0 = size * k;
    const count = Math.max(2, Math.round(bubbles * fx.intensity));
    const g0 = 0.04;
    const gEnd = g0 + pace;
    const cx0 = -0.6;
    const cx1 = 0.6;
    const calmJ = calm ? 0.22 : 1;
    const popDur = 0.12 / DURATION;

    // 1. The slope: a solid wedge extruded from a sloped profile, standing in the scene,
    //    with a raised wet lane inset on its top face.
    const outline: [number, number][] = [[-HALF, 0], [HALF, 0], [-HALF, drop]];
    const outerD = 0.9 + 0.4 * drop;
    const alt = (2 * HALF * drop) / Math.hypot(2 * HALF, drop);
    const f = 0.66;
    const raise = (1 - f) * (alt / 3) + 0.022;
    const nx = (raise * drop) / Math.hypot(2 * HALF, drop);
    const ny = (raise * 2 * HALF) / Math.hypot(2 * HALF, drop);
    const gx = -HALF / 3;
    const gy = drop / 3;
    const insetPt = (x: number, y: number): [number, number] => [gx + f * (x - gx) + nx, gy + f * (y - gy) + ny];
    const lane: [number, number][] = [insetPt(-HALF, 0), insetPt(HALF, 0), insetPt(-HALF, drop)];
    fx.mesh({
      name: 'slope', space: 'view',
      geometry: { kind: 'extrude', outline, depth: outerD, bevel: 0.018 },
      size: 1, pos: [0, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.38, emissive: 0.1,
      alpha: keys([0, 1], [0.87, 1], [0.97, 0]),
      fallback: 'none',
    });
    fx.mesh({
      name: 'slope', space: 'view',
      geometry: { kind: 'extrude', outline: lane, depth: outerD - 0.05, bevel: 0.012 },
      size: 1, pos: [0, 0, 0],
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.22, emissive: 0.14,
      alpha: keys([0, 1], [0.87, 1], [0.97, 0]),
      fallback: 'none',
    });

    // 2. The packed raft: bubbles sit on the slope in a hex-packed raft that glides down together.
    fx.sim({
      name: 'foamRaft',
      init(rng): Bubble[] {
        const sp = Math.max(0.04, 2 * r0 * (0.92 - 0.05 * jostle));
        const A = r0 * Math.sqrt(2.5 * count * spread);
        const B = A / spread;
        const cy = B * 0.5;
        const pts: { a: number; v: number; d: number }[] = [];
        const K = Math.ceil((A + 2 * sp) / sp) + 2;
        for (let j = 0; j * sp * 0.866 <= B + sp; j++) {
          const v = j * sp * 0.866;
          const off = ((j % 2) + 2) % 2 ? sp * 0.5 : 0;
          for (let i = -K - 1; i <= K + 1; i++) {
            const a = i * sp + off;
            const d = (a / A) ** 2 + ((v - cy) / (B * 0.5)) ** 2;
            if (d <= 1.4) pts.push({ a, v, d });
          }
        }
        pts.sort((p, q) => p.d - q.d || q.v - p.v || p.a - q.a);
        const take = Math.min(count, pts.length);
        const list: Bubble[] = [];
        for (let i = 0; i < take; i++) {
          const pt = pts[i]!;
          const r = r0 * rng.range(0.88, 1.08);
          const q = rng.next();
          list.push({
            a: pt.a + rng.range(-0.07, 0.07) * sp,
            v: pt.v + rng.range(-0.05, 0.05) * sp,
            z: rng.range(-0.42, 0.42),
            r,
            role: q < 0.34 ? 0 : q < 0.66 ? 1 : 2,
            popU: -1, endU: 0.94,
            jA: rng.next(), jV: rng.next(), jZ: rng.next(),
            fA: rng.range(0.55, 1.25), fV: rng.range(0.5, 1.1), fZ: rng.range(0.45, 1.0),
            pA: rng.next(), pV: rng.next(), pZ: rng.next(),
            spin: rng.range(-1, 1), seed: rng.next(),
          });
        }
        // Pop a share of the bubbles: half peel off mid-slide, half burst as the raft reaches the bottom.
        const order = list.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) {
          const j = rng.int(i + 1);
          const t = order[i]!;
          order[i] = order[j]!;
          order[j] = t;
        }
        const nPop = Math.min(Math.max(1, order.length - 1), Math.max(1, Math.round(pops)));
        for (let n = 0; n < nPop; n++) {
          const b = list[order[n]!]!;
          if (n < Math.ceil(nPop / 2)) b.popU = g0 + pace * (0.26 + 0.62 * rng.next());
          else {
            const lo = gEnd + 0.01;
            b.popU = lo + Math.max(0, 0.9 - lo) * rng.next();
          }
          b.endU = b.popU;
        }
        for (const b of list) if (b.popU < 0) b.endU = Math.min(0.945, gEnd + 0.02 + 0.085 * rng.next());
        list.sort((p, q) => p.z - q.z);
        return list;
      },
      step() {},
      draw(state, pen, t, io) {
        const u = t / DURATION;
        if (u >= 0.985) return;
        const cx = cx0 + (cx1 - cx0) * glide((u - g0) / pace);
        const soft = fx.look.edge > 0.2;
        const inked = !soft && fx.look.theme.pixel === 0 && fx.look.outline > 0.05;
        const outK = (0.86 + 0.14 * fx.look.chunk) / fx.look.chunk;
        const amp = jostle * calmJ * r0 * 0.42;
        const shown = Math.max(1, Math.min(state.length, Math.round(state.length * io.density)));
        for (let i = 0; i < shown; i++) {
          const b = state[i]!;
          const role = TONES[b.role]!;
          if (b.popU >= 0) {
            const pp = (u - b.popU) / popDur;
            if (pp >= 0 && pp < 1) {
              const popCx = cx0 + (cx1 - cx0) * glide((b.popU - g0) / pace);
              const px = popCx + b.a;
              const py = surfaceAt(px, drop) + b.v + b.r * 0.6;
              const rs = b.r * (1.08 + 2.1 * ease.outCubic(pp)) * (1 - ease.smooth(clamp01((pp - 0.62) / 0.38))) * outK;
              if (rs > 0.006) {
                pen.mark({ x: px, y: py, z: b.z, size: rs, sprite: 'ring', color: 'core', alpha: 1, glow: soft ? 0.55 : 0, rot: b.spin * 0.5, rand: b.seed });
              }
            }
          }
          if (u < b.endU) {
            const shrink = ease.smooth(clamp01((b.endU - u) / 0.045));
            if (shrink > 0.003) {
              const wa = TAU * (b.fA * t + b.pA);
              const wv = TAU * (b.fV * t + b.pV);
              const wz = TAU * (b.fZ * t + b.pZ);
              const a = b.a + amp * (0.45 + 0.55 * b.jA) * Math.sin(wa);
              const v = b.v + amp * (0.45 + 0.55 * b.jV) * Math.cos(wv);
              const x = cx + a;
              const y = surfaceAt(x, drop) + v + b.r * 0.55 + amp * 0.35 * Math.sin(wz);
              const z = b.z + amp * 0.7 * (0.4 + 0.6 * b.jZ) * Math.cos(wz);
              const r = b.r * shrink;
              const sizeP = r * outK;
              if (sizeP > 0.004) {
                const squash = 1 + (0.06 + 0.1 * jostle * calmJ) * Math.sin(wa * 0.7 + b.pV * TAU);
                const rot = 0.16 * b.spin * Math.sin(wv);
                if (soft) {
                  pen.mark({ x, y, z, size: sizeP * 0.94, sprite: 'disc', color: 'secondary', alpha: 0.22, aspect: squash, rot, glow: 0.2, rand: b.seed });
                  pen.mark({ x, y, z, size: sizeP, sprite: 'ring', color: role, alpha: 0.95, aspect: squash, rot, glow: 0.72, rand: b.seed });
                  if (r >= 0.09) {
                    pen.mark({ x: x + r * 0.26, y: y - r * 0.26, z, size: sizeP * 0.24, sprite: 'disc', color: role === 'accent' ? 'primary' : 'accent', alpha: 0.42, glow: 0.65, rand: b.seed });
                  }
                  pen.mark({ x: x - r * 0.33, y: y + r * 0.33, z, size: Math.max(0.03, r * 0.22) * outK, sprite: 'disc', color: 'core', alpha: 0.95, aspect: 1.5 * squash, rot: rot + 0.78, glow: 0.85, rand: b.seed });
                } else if (inked) {
                  pen.mark({ x, y, z, size: sizeP, sprite: 'disc', color: role, alpha: 1, aspect: squash, rot, glow: 0, rand: b.seed });
                  pen.mark({ x: x - r * 0.34, y: y + r * 0.34, z, size: Math.max(0.028, r * 0.15) * outK, sprite: 'disc', color: 'core', alpha: 1, aspect: 1.75, rot: 0.78, glow: 0, rand: b.seed });
                  if (r >= 0.14) {
                    pen.mark({ x: x - r * 0.08, y: y + r * 0.52, z, size: Math.max(0.024, r * 0.08) * outK, sprite: 'disc', color: 'core', alpha: 1, glow: 0, rand: b.seed });
                  }
                } else {
                  pen.mark({ x, y, z, size: sizeP, sprite: 'ring', color: role, alpha: 1, aspect: squash, rot, glow: 0, rand: b.seed });
                  pen.mark({ x: x - r * 0.33, y: y + r * 0.33, z, size: Math.max(0.032, r * 0.28) * outK, sprite: 'square', color: 'core', alpha: 1, glow: 0, rand: b.seed });
                }
              }
            }
          }
        }
      },
    });

    // 3. Loose suds shed behind the raft, spread through the scene in depth.
    const sprayAt = 0.08;
    const sprayEmit = Math.max(0.2, DURATION * pace * 0.85);
    const sprayLife = Math.max(0.16, Math.min(0.62, DURATION - sprayAt - sprayEmit - 0.08));
    fx.field({
      name: 'suds', sprite: 'ring', count: Math.max(1, Math.round(spray * fx.intensity)),
      at: sprayAt, emit: sprayEmit,
      from3d: { shape: 'box', at: [0.05, drop * 0.45 + 0.32, 0], w: 2.3, h: 0.5 + 0.5 * drop, d: 0.85 },
      dir: -Math.atan2(drop, 2 * HALF), spread: 0.7, speed: [0.12, 0.6], drag: 1.4, gravity: 0.45,
      life: [sprayLife * 0.55, sprayLife],
      size: [0.028 * k, 0.06 * k],
      sizeOver: keys([0, 0], [0.14, 1], [0.68, 0.86], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: 0.38,
    });

    // 4. A wet foam slick left on the floor under the slope as the raft passes.
    const trailAt = DURATION * g0;
    const trailEmitU = Math.min(0.86, g0 + pace * 0.95);
    const trailEmit = Math.max(0.15, DURATION * (trailEmitU - g0));
    const trailLife = Math.max(0.2, Math.min(0.72, DURATION - trailAt - trailEmit - 0.06));
    const trailK = 1 / (1 + 0.6 * Math.max(0, fx.look.chunk - 1));
    fx.sprites({
      name: 'slideTrail', space: 'ground', sprite: 'disc',
      count: Math.max(2, Math.round(34 * (0.55 + 0.6 * slick) * fx.intensity)),
      at: trailAt, emit: trailEmit,
      from: { shape: 'box', at: [0.5, 0], w: 1.1 + 1.6 * slick, h: 0.45 + 0.55 * slick },
      life: [trailLife * 0.5, trailLife], speed: 0,
      size: [(0.035 + 0.04 * slick) * k * trailK, (0.075 + 0.055 * slick) * k * trailK],
      aspect: [1.4, 3], rot: [-0.55, 0.12],
      sizeOver: keys([0, 0], [0.12, 1], [0.62, 0.92], [1, 0]),
      color: ['secondary', 'accent', 'core'], glow: 0.35,
    });

    fx.sound('water', { at: 0.12, volume: 0.3, pitch: 1.05 });
    fx.sound('bubble', { at: DURATION * (g0 + pace * 0.45), volume: 0.26, pitch: 1.1 });
    fx.sound('pop', { at: DURATION * Math.min(0.92, gEnd + 0.03), volume: 0.24, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'water.packed-bubble-glide',
  title: 'Packed bubbles gliding downhill',
  category: 'water',
  use: 'Place at the top of a slope when a packed raft of foam bubbles slides down together and spreads out at the foot.',
  find: {
    en: ['packed bubbles glide downhill together', 'foam raft sliding down a slope', 'packed bubble cluster gliding downhill', 'bubbles sliding together down an incline', 'suds raft on a ramp'],
    zh: ['密集气泡一起滑下斜坡', '气泡群顺坡滑落', '泡沫团滑下斜坡', '成团气泡下滑', '气泡滑梯'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION,
  extent: 2.1, extentMax: 2.35, center: [0, 0.85],
  kind: 'bubbles', objects: ['slope'], elemental: true,
  params: {
    bubbles: { default: 24, min: 16, max: 36, about: 'Number of bubbles packed into the sliding raft.' },
    size: { default: 0.145, min: 0.105, max: 0.175, about: 'Radius of a bubble before its share of variation.' },
    spread: { default: 1.6, min: 0.95, max: 1.95, about: 'How long and low the raft lies along the slope: 0.95 is a tall mound, 1.95 a long sheet.' },
    drop: { default: 0.85, min: 0.4, max: 1.15, about: 'Height the slope falls from its top edge to its foot.' },
    pace: { default: 0.66, min: 0.45, max: 0.82, about: 'Share of the play the raft takes to reach the bottom.' },
    jostle: { default: 0.6, min: 0.1, max: 1, about: 'How much the packed bubbles bump, press and roll against each other.' },
    pops: { default: 5, min: 1, max: 12, about: 'Bubbles that burst along the way; the rest melt away at the foot.' },
    spray: { default: 26, min: 8, max: 60, about: 'Loose suds and micro-bubbles shed behind the raft.' },
    slick: { default: 0.6, min: 0.25, max: 1, about: 'Size and reach of the wet foam trail left on the floor.' },
  },
  variants: {
    suds: {
      about: 'A dense raft of tiny bubbles crawls down a gentle slope leaving plenty of foam.',
      colors: ['#7fe3ff', '#2f6fd6', '#eaffff', '#ffffff'],
      params: { bubbles: 34, size: 0.112, spread: 1.8, drop: 0.48, pace: 0.76, jostle: 1, spray: 46, slick: 0.92, pops: 8 },
    },
    molasses: {
      about: 'A few fat slow bubbles grind down a steep chute with a heavy slick.',
      colors: ['#ffb347', '#a34a12', '#ffe4a8', '#fff7e0'],
      params: { bubbles: 16, size: 0.175, spread: 1.05, drop: 1.12, pace: 0.8, jostle: 0.85, spray: 10, slick: 1, pops: 3 },
    },
    fizzy: {
      about: 'A quick little raft skitters down and sheds a burst of fizz.',
      colors: ['#ffe066', '#ff6b9a', '#fff8c9', '#ffffff'],
      params: { bubbles: 20, size: 0.12, spread: 1.7, drop: 0.68, pace: 0.46, jostle: 1, spray: 60, slick: 0.35, pops: 11 },
    },
    glacier: {
      about: 'A wide pale raft drifts slowly down a shallow slope.',
      colors: ['#bfe9ff', '#2b5d9c', '#e9fbff', '#ffffff'],
      params: { bubbles: 32, size: 0.14, spread: 1.95, drop: 0.42, pace: 0.78, jostle: 0.22, spray: 14, slick: 0.45, pops: 2 },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
