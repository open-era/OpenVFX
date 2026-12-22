import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { cylinderPost, threadBead } from '../../shapes/light-thread-wrap-post.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'turns'
  | 'strands'
  | 'threadWidth'
  | 'postWidth'
  | 'postHeight'
  | 'fuzz'
  | 'wrapSpeed'
  | 'sparks';

const DURATION = 1.38;
const WRAP_START = 0.04;
const HOLD_DUR = 1.24;
const PI = Math.PI;
const ROOM = 1.22;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Shared builder for full and reduced-motion plays (`calm` softens sway, orbit speed and burst energy). */
function make(fx: Fx<Params>, calm: boolean): void {
  const turns = Math.round(fx.p.turns);
  const strands = Math.round(fx.p.strands);
  const threadW = fx.p.threadWidth;
  const postR = fx.p.postWidth;
  const postH = fx.p.postHeight;
  const fuzz = fx.p.fuzz;
  const wrapSpeed = fx.p.wrapSpeed;
  const sparkAmt = fx.p.sparks;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Seeded organic micro-variation so repeated plays vary naturally while staying deterministic.
  const waveSeed = fx.rand.next() * TAU;
  const dirFlip = fx.rand.next() < 0.5 ? 1 : -1;

  // Cylinder dimensions: compute actual world radius & height from the clamped shader ratios so coils hug cleanly.
  const postHalfH = postH * 0.5;
  const postQuad = Math.max(postHalfH / 0.64, postR / 0.36) * 1.06;
  const uvW = clamp(postR / postQuad, 0.13, 0.44);
  const uvH = clamp(postHalfH / postQuad, 0.36, 0.74);
  const actualR = postQuad * uvW;
  const actualH = postQuad * uvH;

  const wrapMargin = actualH * 0.14;
  const yBottom = -actualH + wrapMargin;
  const yTop = actualH - wrapMargin;
  const wrapSpan = yTop - yBottom;
  const pitch = wrapSpan / turns;

  // Thread coil geometry: hugs the cylinder smoothly and matches elliptical cap foreshortening (0.34).
  const fuzzNorm = clamp01((fuzz - 0.1) / (1.35 - 0.1));
  const coilRx = actualR * 1.04 + threadW * 0.18;
  const coilRy = coilRx * 0.34;

  // Wrap timing driven by wrapSpeed: fast tight whip-wrap vs deliberate gentle coiling.
  const wrapDur = clamp(0.68 / wrapSpeed, 0.40, 0.90);
  const wrapEnd = WRAP_START + wrapDur;
  const turnDur = wrapDur / turns;

  // Shared entry/exit envelope so post and coils enter smoothly and vanish cleanly without flat-theme ghosts.
  const exitCurve = (u: number): number => {
    if (u < 0.08) return 0.55 + 0.45 * ease.out(u / 0.08);
    if (u < 0.78) return 1;
    const x = clamp01((u - 0.78) / 0.20);
    const v = Math.max(0, 1 - ease.inCubic(x));
    return flat && v < 0.24 ? 0 : v;
  };
  const exitAlpha = (u: number): number => {
    if (flat) return exitCurve(u) <= 0 ? 0 : 1;
    return keys([0, 0.25], [0.08, 1], [0.78, 1], [0.97, 0])(u);
  };

  /**
   * 3D-projected helical point around the cylinder for strand `sIdx`, turn `tIdx`, at cylinder angle `ang`.
   * Back arcs span 0..PI (sin >= 0, behind post); front arcs span PI..TAU (sin <= 0, in front of post).
   */
  const helixPoint = (
    sIdx: number,
    tIdx: number,
    ang: number,
    progAlongTurn: number,
    snap: number,
    sc: number,
    globalU: number,
  ): Vec2 => {
    const strandSpread = strands > 1 ? (sIdx / (strands - 1) - 0.5) * pitch * 0.36 : 0;
    const rMul = 1 + (sIdx % 2) * 0.04 + (sIdx === 2 ? -0.02 : 0);
    const loose = 1 + (1 - snap) * (calm ? 0.08 : 0.22);
    const swayAmt = calm ? 0 : (0.01 + 0.024 * fuzzNorm) * Math.sin(progAlongTurn * PI);
    const swayPhase = waveSeed + tIdx * 1.9 + sIdx * 2.1 + globalU * 5.0;
    const rx = coilRx * rMul * loose;
    const ry = coilRy * rMul * loose;
    const x = (Math.cos(ang) * rx + swayAmt * Math.cos(swayPhase)) * sc;
    const baseY = yBottom + (tIdx + progAlongTurn) * pitch + strandSpread;
    const clampedY = clamp(baseY, -actualH * 0.92, actualH * 0.92);
    const y = (clampedY + Math.sin(ang) * ry + swayAmt * 0.55 * Math.sin(swayPhase * 1.3)) * sc;
    return [x, y];
  };

  // ---- 1. Subtle ground halo ring framing the foot of the post (0.02 .. 0.56 s)
  const basePos: Vec2 = [0, -actualH * 0.94];
  const baseRingSize = Math.min(actualR * 1.62 * ROOM, 1.05);
  if (flat) {
    fx.shape(solidRing, {
      name: 'halo',
      space: 'ground',
      at: 0.02,
      dur: 0.54,
      pos: basePos,
      size: baseRingSize,
      color: own('halo') ? 'primary' : 'accent',
      color2: hot('halo'),
      glow: 0,
      p: {
        radius: ramp(0.32 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: keys([0, 0.14 / ROOM], [0.28, 0.10 / ROOM], [0.88, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'halo',
      space: 'ground',
      at: 0.02,
      dur: 0.58,
      pos: basePos,
      size: baseRingSize,
      color: own('halo') ? 'primary' : 'accent',
      color2: hot('halo'),
      glow: 0.82,
      alpha: keys([0, 0.3], [0.14, 0.78], [0.6, 0.45], [1, 0]),
      p: {
        radius: ramp(0.32 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: ramp(0.13 / ROOM, 0.035 / ROOM, ease.out),
        bloom: 0.78,
      },
    });
  }

  // ---- 1b. Flowing incoming thread tail curving into the first wrap at the base of the post
  const leadDur = Math.min(0.46, wrapDur * 0.78);
  fx.ribbon({
    name: 'thread',
    at: 0.01,
    dur: leadDur,
    segments: 12,
    head: (u) => ease.outCubic(clamp01(u / 0.48)),
    tail: (u) => ease.inCubic(clamp01((u - 0.32) / 0.66)),
    width: (u) => threadW * keys([0, 0.85], [0.35, 1], [0.85, 0.7], [1, 0])(u),
    taper: (q) => 0.35 + 0.65 * Math.sin(q * PI * 0.88),
    color: own('thread') ? ['secondary', 'primary', 'primary'] : onDark ? ['primary', 'accent', 'core'] : ['secondary', 'accent', 'primary'],
    alpha: flat ? 1 : keys([0, 0.5], [0.15, 1], [0.82, 0.9], [1, 0]),
    glow: soft ? lerp(0.95, 0.4, fuzzNorm) : 0,
    path: (s, u) => {
      const side = dirFlip;
      const startX = side * (coilRx * 2.15 + 0.25);
      const startY = yBottom - 0.36;
      const endX = side * coilRx;
      const endY = yBottom;
      const arc = Math.sin(s * PI);
      const wave = calm ? 0 : 0.08 * Math.sin(s * PI * 2.2 - u * 6.0) * arc;
      return [
        lerp(startX, endX, ease.out(s)) + side * 0.14 * arc,
        lerp(startY, endY, s * s * (3 - 2 * s)) - 0.12 * arc + wave,
      ];
    },
  });

  // ---- 2. Soft vertical ambient wrap glow behind the cylinder (soft themes only)
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      at: WRAP_START,
      dur: HOLD_DUR - WRAP_START,
      pos: [0, 0],
      size: [coilRx * 2.05, actualH * 1.25],
      color: own('halo') ? 'primary' : 'primary',
      color2: own('halo') ? 'secondary' : 'accent',
      glow: 0.72,
      alpha: keys([0, 0], [0.18, 0.42], [0.72, 0.38], [0.96, 0], [1, 0]),
      p: { radius: 1, power: 2.3 },
    });
  }

  // ---- 3. Back halves of every wrapping thread coil (drawn BEHIND the cylindrical post for real 3D occlusion)
  const backColors: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'secondary'],
    ['secondary', 'accent', 'secondary'],
    ['primary', 'secondary', 'accent'],
  ];

  for (let sIdx = 0; sIdx < strands; sIdx += 1) {
    const strandDir = (sIdx % 2 === 0 ? 1 : -1) * dirFlip;
    const strandDelay = sIdx * 0.032;
    const backCol: readonly Role[] = own('thread')
      ? ['secondary', 'primary', 'secondary']
      : backColors[sIdx % backColors.length]!;
    const strandWidthMul = sIdx === 0 ? 1 : 0.84;

    for (let tIdx = 0; tIdx < turns; tIdx += 1) {
      const t0 = WRAP_START + strandDelay + tIdx * turnDur;
      const dur = Math.max(0.12, HOLD_DUR - t0);
      const segDur = turnDur * 0.54;
      const backHead = (u: number): number => ease.out(clamp01((u * dur) / Math.max(0.025, segDur)));
      const backWidth = (u: number): number => {
        const gU = (t0 + u * dur) / HOLD_DUR;
        return threadW * strandWidthMul * 0.92 * exitCurve(gU);
      };
      const backAlpha = (u: number): number => exitAlpha((t0 + u * dur) / HOLD_DUR);

      fx.ribbon({
        name: 'thread',
        at: t0,
        dur,
        segments: 10,
        head: backHead,
        tail: 0,
        width: backWidth,
        taper: (q) => 0.72 + 0.28 * Math.sin(q * PI),
        color: backCol,
        alpha: backAlpha,
        glow: soft ? 0.35 : 0,
        path: (s, u) => {
          const gU = (t0 + u * dur) / HOLD_DUR;
          const snap = ease.outCubic(clamp01((u * dur) / Math.max(0.05, turnDur)));
          // Back arc curves smoothly behind the cylinder from right edge (0) to left edge (PI).
          const ang = strandDir > 0 ? lerp(0.0, PI, s) : lerp(PI, 0.0, s);
          return helixPoint(sIdx, tIdx, ang, s * 0.5, snap, exitCurve(gU), gU);
        },
      });
    }
  }

  // ---- 4. The upright cylindrical post (object part: toggled cleanly with objects: false)
  const litTopCurve = (u: number): number => {
    const t = u * HOLD_DUR;
    const p = clamp01((t - WRAP_START) / Math.max(0.08, wrapDur));
    return lerp(-uvH, uvH * 0.92, ease.inOut(p));
  };
  fx.shape(cylinderPost, {
    name: 'post',
    at: 0,
    dur: HOLD_DUR,
    pos: [0, 0],
    size: (u) => postQuad * exitCurve(u),
    color: own('post') ? 'primary' : 'secondary',
    color2: own('post') ? 'secondary' : 'primary',
    color3: 'accent',
    alpha: exitAlpha,
    glow: soft ? 0.25 : 0,
    p: {
      width: uvW,
      height: uvH,
      litTop: litTopCurve,
      litStrength: lerp(0.85, 0.35, fuzzNorm),
      bloom: soft ? lerp(0.6, 0.22, fuzzNorm) : 0,
    },
  });

  // ---- 5. Front fuzzy/luminous outer sheath ribbons (part: 'fuzz') hugging each front coil
  const fuzzCol: readonly Role[] = own('fuzz')
    ? ['primary', 'secondary', 'primary']
    : onDark
      ? ['accent', 'primary', 'secondary']
      : ['secondary', 'accent', 'primary'];

  for (let sIdx = 0; sIdx < strands; sIdx += 1) {
    const strandDir = (sIdx % 2 === 0 ? 1 : -1) * dirFlip;
    const strandDelay = sIdx * 0.032;
    const strandWidthMul = sIdx === 0 ? 1 : 0.86;

    for (let tIdx = 0; tIdx < turns; tIdx += 1) {
      const t0 = WRAP_START + strandDelay + (tIdx + 0.46) * turnDur;
      const dur = Math.max(0.12, HOLD_DUR - t0);
      const segDur = turnDur * 0.56;
      const fHead = (u: number): number => ease.out(clamp01((u * dur) / Math.max(0.025, segDur)));
      const sheathScale = 1.48 + 1.18 * fuzzNorm;
      const fWidth = (u: number): number => {
        const gU = (t0 + u * dur) / HOLD_DUR;
        return threadW * strandWidthMul * sheathScale * exitCurve(gU);
      };
      const fAlpha = (u: number): number => {
        const base = exitAlpha((t0 + u * dur) / HOLD_DUR);
        if (flat) return base;
        return base * lerp(0.36, 0.72, fuzzNorm);
      };

      fx.ribbon({
        name: 'fuzz',
        at: t0,
        dur,
        segments: 10,
        head: fHead,
        tail: 0,
        width: fWidth,
        taper: (q) => 0.45 + 0.55 * Math.sin(q * PI),
        color: fuzzCol,
        alpha: fAlpha,
        glow: soft ? lerp(0.75, 0.2, fuzzNorm) : 0,
        path: (s, u) => {
          const gU = (t0 + u * dur) / HOLD_DUR;
          const snap = ease.outCubic(clamp01((u * dur) / Math.max(0.05, turnDur)));
          const ang = strandDir > 0 ? lerp(PI, TAU, s) : lerp(TAU, PI, s);
          return helixPoint(sIdx, tIdx, ang, 0.5 + s * 0.5, snap, exitCurve(gU), gU);
        },
      });
    }
  }

  // ---- 6. Front halves of every wrapping thread coil (drawn IN FRONT of the cylinder & fuzzy sheath)
  // High-contrast roles (accent + primary + core) so the thread pops vividly off the secondary cylinder in every theme.
  const frontColors: readonly (readonly Role[])[] = onDark
    ? [
        ['accent', 'core', 'accent'],
        ['primary', 'core', 'accent'],
        ['accent', 'primary', 'core'],
      ]
    : [
        ['accent', 'primary', 'accent'],
        ['primary', 'accent', 'primary'],
        ['accent', 'secondary', 'primary'],
      ];

  for (let sIdx = 0; sIdx < strands; sIdx += 1) {
    const strandDir = (sIdx % 2 === 0 ? 1 : -1) * dirFlip;
    const strandDelay = sIdx * 0.032;
    const frontCol: readonly Role[] = own('thread')
      ? ['secondary', 'primary', 'primary']
      : frontColors[sIdx % frontColors.length]!;
    const strandWidthMul = sIdx === 0 ? 1 : 0.84;

    for (let tIdx = 0; tIdx < turns; tIdx += 1) {
      const t0 = WRAP_START + strandDelay + (tIdx + 0.46) * turnDur;
      const dur = Math.max(0.12, HOLD_DUR - t0);
      const segDur = turnDur * 0.56;
      const frontHead = (u: number): number => ease.out(clamp01((u * dur) / Math.max(0.025, segDur)));
      const frontWidth = (u: number): number => {
        const gU = (t0 + u * dur) / HOLD_DUR;
        // Subtle luminous breathing pulse once wrapped, then cleanly thins to 0.
        const breath = calm ? 1 : 1 + 0.08 * Math.sin(gU * TAU * 2.5 - tIdx * 0.9);
        return threadW * strandWidthMul * breath * exitCurve(gU);
      };
      const frontAlpha = (u: number): number => exitAlpha((t0 + u * dur) / HOLD_DUR);

      fx.ribbon({
        name: 'thread',
        at: t0,
        dur,
        segments: 10,
        head: frontHead,
        tail: 0,
        width: frontWidth,
        taper: (q) => 0.62 + 0.38 * Math.sin(q * PI),
        color: frontCol,
        alpha: frontAlpha,
        glow: soft ? lerp(0.95, 0.35, fuzzNorm) : 0,
        path: (s, u) => {
          const gU = (t0 + u * dur) / HOLD_DUR;
          const snap = ease.outCubic(clamp01((u * dur) / Math.max(0.05, turnDur)));
          // Front arc curves cleanly across the front of the cylinder from left (PI) to right (TAU).
          const ang = strandDir > 0 ? lerp(PI, TAU, s) : lerp(TAU, PI, s);
          return helixPoint(sIdx, tIdx, ang, 0.5 + s * 0.5, snap, exitCurve(gU), gU);
        },
      });
    }
  }

  // ---- 6b. Graceful short loose thread tail flicking off the final top turn once wrapped
  const topTailAt = Math.max(WRAP_START + 0.12, wrapEnd - 0.08);
  const topTailDur = Math.max(0.18, HOLD_DUR - topTailAt);
  fx.ribbon({
    name: 'thread',
    at: topTailAt,
    dur: topTailDur,
    segments: 8,
    head: (u) => ease.outCubic(clamp01(u / 0.26)),
    tail: 0,
    width: (u) => {
      const gU = (topTailAt + u * topTailDur) / HOLD_DUR;
      return threadW * 0.85 * exitCurve(gU);
    },
    taper: (q) => 1 - 0.72 * q,
    color: own('thread') ? ['primary', 'secondary'] : onDark ? ['accent', 'core'] : ['accent', 'primary'],
    alpha: (u) => exitAlpha((topTailAt + u * topTailDur) / HOLD_DUR),
    glow: soft ? lerp(0.9, 0.3, fuzzNorm) : 0,
    path: (s, u) => {
      const gU = (topTailAt + u * topTailDur) / HOLD_DUR;
      const sc = exitCurve(gU);
      const side = dirFlip;
      const flutter = calm ? 0 : (0.045 + 0.03 * fuzzNorm) * Math.sin(u * 9.0 + s * 3.2) * s;
      const startX = side * coilRx;
      const startY = clamp(yBottom + turns * pitch, -actualH * 0.9, actualH * 0.9);
      const endX = side * (coilRx + 0.28 + 0.12 * fuzzNorm);
      const endY = startY + 0.14 + 0.08 * Math.sin(s * PI);
      return [
        lerp(startX, endX, s) * sc,
        (lerp(startY, endY, s) + flutter) * sc,
      ];
    },
  });

  // ---- 7. Clinging fuzzy fiber puffs & fine stray fiber hairs along the wrapped cylinder (part: 'fuzz')
  // Emitted through the wrap and hold, finishing cleanly by ~1.14 s so no stray speck lingers past exit.
  const fuzzEmit = Math.min(0.66, HOLD_DUR - WRAP_START - 0.52);
  const puffCount = Math.max(4, Math.round(lerp(6, 34, fuzzNorm) * (0.78 + 0.22 * strands) * fx.intensity));
  const puffMin = lerp(0.052, 0.105, fuzzNorm);
  const puffMax = lerp(0.082, 0.188, fuzzNorm);
  fx.sprites({
    name: 'fuzz',
    sprite: 'puff',
    at: WRAP_START + 0.06,
    emit: fuzzEmit,
    count: calm ? Math.max(2, Math.round(puffCount * 0.6)) : puffCount,
    life: [0.24, 0.38],
    from: { shape: 'box', w: coilRx * 2.32, h: wrapSpan * 0.96, at: [0, 0] },
    dir: PI / 2,
    spread: 3.1,
    speed: [0.05, 0.24],
    gravity: -0.95,
    drag: 3.8,
    size: pix ? [Math.max(0.06, puffMin), Math.max(0.09, puffMax)] : [puffMin, puffMax],
    sizeOver: keys([0, 0.25], [0.22, 1], [0.72, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.14, 0.36),
    color: own('fuzz') ? ['primary', 'secondary', 'primary'] : ['accent', 'primary', 'secondary'],
    glow: soft ? lerp(0.55, 0.12, fuzzNorm) : 0,
  });

  // Delicate stray fiber wisps bristling gently off the threads when fuzz is raised.
  if (fuzzNorm > 0.25) {
    const hairCount = Math.max(3, Math.round(lerp(4, 30, fuzzNorm) * fx.intensity));
    fx.sprites({
      name: 'fuzz',
      sprite: 'spark',
      at: WRAP_START + 0.08,
      emit: fuzzEmit,
      count: calm ? Math.max(2, Math.round(hairCount * 0.55)) : hairCount,
      life: [0.22, 0.36],
      from: { shape: 'box', w: coilRx * 2.4, h: wrapSpan * 0.94, at: [0, 0] },
      spread: TAU,
      speed: [0.06, 0.28],
      gravity: -0.75,
      drag: 4.2,
      size: pix ? [0.048, 0.072] : [0.036, 0.06],
      aspect: pix ? [1.3, 1.8] : [2.4, 4.2],
      rot: 'velocity',
      sizeOver: keys([0, 0.3], [0.2, 1], [0.70, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.34),
      color: own('fuzz') ? ['primary', 'secondary', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: soft ? lerp(0.42, 0.12, fuzzNorm) : 0,
    });
  }

  // ---- 8. Luminous weaving-tip bead riding the leading head of strand 0 up the helix (part: 'halo')
  const beadDur = Math.min(wrapDur + 0.26, HOLD_DUR - WRAP_START);
  const beadSize = (0.19 + threadW * 1.1) * Math.min(k, 1.3);
  fx.shape(threadBead, {
    name: 'halo',
    at: WRAP_START,
    dur: beadDur,
    pos: (u) => {
      const t = u * beadDur;
      const p = ease.inOut(clamp01(t / Math.max(0.08, wrapDur)));
      const totalTurns = p * turns;
      const tIdx = Math.min(turns - 1, Math.floor(totalTurns));
      const frac = totalTurns - tIdx;
      const ang = dirFlip > 0 ? frac * TAU : (1 - frac) * TAU;
      const gU = (WRAP_START + t) / HOLD_DUR;
      return helixPoint(0, tIdx, ang, frac, 1, exitCurve(gU), gU);
    },
    size: (u) => {
      const t = u * beadDur;
      const p = ease.inOut(clamp01(t / Math.max(0.08, wrapDur)));
      const ang = (p * turns) * TAU;
      const depthScale = 0.76 + 0.28 * Math.max(0, -Math.sin(ang));
      const endPop = t > wrapDur ? 1 + 0.32 * Math.sin(clamp01((t - wrapDur) / 0.14) * PI) : 1;
      const env = keys([0, 0.35], [0.08, 1], [0.78, 1], [0.95, 0], [1, 0])(u);
      const val = beadSize * depthScale * endPop * env;
      return flat && env < 0.25 ? 0 : val;
    },
    rot: (u) => (calm ? 0.35 : u * PI * 2.2),
    color: own('halo') ? 'primary' : 'accent',
    color2: hot('halo'),
    color3: own('halo') ? 'secondary' : 'primary',
    alpha: flat ? 1 : keys([0, 0.4], [0.08, 1], [0.78, 0.95], [0.98, 0], [1, 0]),
    glow: soft ? 0.95 : 0,
    p: {
      radius: 0.38,
      rayLen: keys([0, 0.62], [0.7, 0.85], [0.85, 0.95], [1, 0.35]),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 9. Rising buoyant glowing motes shed as the thread winds up the cylinder (part: 'sparks')
  if (sparkAmt > 0) {
    const sparkCount = Math.max(1, Math.round(sparkAmt * fx.intensity));
    const sparkCol: readonly Role[] = own('sparks')
      ? ['primary', 'secondary', 'primary']
      : onDark
        ? ['core', 'accent', 'primary']
        : ['accent', 'primary', 'secondary'];

    fx.sprites({
      name: 'sparks',
      sprite: 'mote',
      at: WRAP_START + 0.05,
      emit: Math.min(0.58, wrapDur * 0.84),
      count: calm ? Math.max(1, Math.round(sparkCount * 0.55)) : sparkCount,
      life: [0.22, 0.38],
      from: { shape: 'box', w: coilRx * 2.15, h: wrapSpan * 0.88, at: [0, 0] },
      dir: PI / 2,
      spread: 0.75,
      speed: [0.25 * (calm ? 0.5 : 1), 0.95 * (calm ? 0.5 : 1)],
      gravity: -2.1,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.07, freq: 2.6 },
      size: pix ? [0.055, 0.088] : [0.055, 0.095],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.74, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: sparkCol,
      glow: soft ? 0.95 : 0,
    });
  }

  // ---- 10. Dynamic light, subtle tactile feel and audio cues
  fx.light({
    name: 'halo',
    at: WRAP_START,
    dur: HOLD_DUR - 0.08,
    pos: [0, 0],
    color: 'accent',
    intensity: keys([0, 0], [0.2, 1.05], [0.72, 1.35], [1, 0]),
    radius: actualH * 2.8,
  });
  fx.feel({ at: wrapEnd, shake: 0.06, zoom: 0.015 });
  fx.sound('whoosh', { at: WRAP_START, volume: 0.42, pitch: 1.2 });
  fx.sound('rise', { at: WRAP_START + 0.08, volume: 0.32, pitch: 1.05 });
  fx.sound('sparkle', { at: wrapEnd, volume: 0.56, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.thread-wrap-post',
  title: 'Glowing Thread Wrapping Post',
  category: 'light',
  use: 'A luminous thread spirals upward to wrap snugly around a cylindrical post with soft glow and drifting motes; place it at the center of a post, pillar or totem.',
  find: {
    en: [
      'glowing thread wrapping post',
      'thread wrap post',
      'fuzzy threads wrapping cylinder',
      'luminous thread coil',
      'yarn wrapping cylinder',
      'magic thread bind',
      'glowing cord spiral',
      'ribbon wrapping pillar',
    ],
    zh: ['发光丝线缠绕柱子', '绒毛线缠绕圆柱', '光丝绕柱', '缠绕光带', '毛线绕筒', '发光细线螺旋'],
  },
  events: ['spell.cast', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  // With all parameters at their largest together (postHeight 2.3, postWidth 0.56, turns 6, strands 3, fuzz 1.35), reaches ~2.6 units.
  extentMax: 2.75,
  elemental: true,
  kind: 'cord',
  objects: ['post'],
  params: {
    turns: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of helical wraps the thread winds up the post; rounded to a whole number.',
    },
    strands: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of threads wrapping around the cylinder together; rounded to a whole number.',
    },
    threadWidth: {
      default: 0.095,
      min: 0.05,
      max: 0.17,
      about: 'Thickness of each wrapping thread band, in units.',
    },
    postWidth: {
      default: 0.34,
      min: 0.2,
      max: 0.56,
      about: 'Radius of the cylindrical post and the coils wrapping around it, in units.',
    },
    postHeight: {
      default: 1.65,
      min: 1.05,
      max: 2.3,
      about: 'Height of the cylindrical post and wrapped coil column, in units.',
    },
    fuzz: {
      default: 0.28,
      min: 0.1,
      max: 1.35,
      about: 'Softness and fuzzy fiber coat around the threads: low for crisp glowing thread, high for plush fuzzy yarn.',
    },
    wrapSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'How quickly the thread winds up the post before holding and fading out.',
    },
    sparks: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Buoyant glowing motes shed as the thread wraps the post; 0 for none.',
    },
  },
  variants: {
    fuzzy: {
      about: 'Plush, fuzzy multi-strand threads wrapping softly around a wide cylinder with clinging woollen fluff.',
      colors: ['#ff8fab', '#4a5568', '#ffd166', '#fff5f7'],
      glow: 0.16,
      params: { strands: 3, turns: 5, threadWidth: 0.13, postWidth: 0.48, fuzz: 1.32, sparks: 6 },
      parts: { halo: { opacity: 0.45 } },
    },
    doubleHelix: {
      about: 'Twin bright glowing threads braiding rapidly up a tall, slender post with lively rising motes.',
      colors: ['#38d9ff', '#1b4965', '#ff6bcb', '#e8fcff'],
      speed: 1.22,
      params: { strands: 2, turns: 6, threadWidth: 0.078, postWidth: 0.24, postHeight: 2.15, fuzz: 0.15, sparks: 28 },
    },
    goldenSeal: {
      about: 'A thick golden binding thread coiling deliberately around a sturdy pillar with a warm base halo.',
      colors: ['#ffd43b', '#8f5b14', '#ff922b', '#fff9db'],
      speed: 0.82,
      params: { strands: 1, turns: 3, threadWidth: 0.155, postWidth: 0.5, postHeight: 1.45, fuzz: 0.45, wrapSpeed: 0.72, sparks: 22 },
    },
    violetWeave: {
      about: 'Three fine violet threads weaving closely around a post with soft mist and no loose sparks.',
      colors: ['#b197fc', '#3b1d5e', '#63e6be', '#f3f0ff'],
      params: { strands: 3, turns: 4, threadWidth: 0.068, postWidth: 0.36, fuzz: 0.78, sparks: 0 },
      parts: { halo: { delay: 0.1 } },
    },
    plantSpiral: {
      about: 'A bright spiral strand winding upward around a slender green plant stem with gentle floating pollen.',
      colors: ['#8ce99a', '#2b6e34', '#d8f5a2', '#f4fce3'],
      params: { strands: 1, turns: 5, threadWidth: 0.088, postWidth: 0.22, postHeight: 2.05, fuzz: 0.18, wrapSpeed: 0.92, sparks: 12 },
      parts: {
        post: { colors: ['#2b6e34', '#1b4322'] },
        halo: { opacity: 0.55 },
      },
    },
    glossySleeve: {
      about: 'Wide, tightly packed glossy bands forming a sleek luminous sleeve wrapping around a smooth cylinder.',
      colors: ['#66d9e8', '#343a40', '#c5f6fa', '#ffffff'],
      glow: 0.85,
      params: { strands: 3, turns: 6, threadWidth: 0.17, postWidth: 0.44, postHeight: 1.55, fuzz: 0.1, wrapSpeed: 1.12, sparks: 4 },
      parts: {
        post: { colors: ['#495057', '#212529'] },
        fuzz: { opacity: 0.35 },
      },
    },
    kelpTail: {
      about: 'A bioluminescent glowing tail coiling up a tall dark kelp stem with rising underwater motes.',
      colors: ['#20c997', '#164a38', '#63e6be', '#e6fcf5'],
      glow: 1.15,
      speed: 0.9,
      params: { strands: 1, turns: 4, threadWidth: 0.11, postWidth: 0.21, postHeight: 2.2, fuzz: 0.14, wrapSpeed: 0.88, sparks: 26 },
      parts: {
        post: { colors: ['#1b4d3e', '#0d2b22'] },
      },
    },
    gildedSilk: {
      about: 'A thin glinting gold wire spirals briskly around a soft pale silk column with a halo of fine downy fibres.',
      colors: ['#ffd257', '#c98aa6', '#ffb038', '#ffffff'],
      glow: 0.75,
      speed: 1.08,
      params: { strands: 2, turns: 4, threadWidth: 0.05, postWidth: 0.46, postHeight: 1.95, fuzz: 0.72, wrapSpeed: 1.18, sparks: 14 },
      parts: {
        post: { colors: ['#b97c99', '#e9c3d4'] },
        thread: { colors: ['#ffcf4d', '#a06a16', '#fff0b0', '#ffffff'] },
        fuzz: { colors: ['#f4c6da', '#e3a3bf', '#ffd9a8'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
