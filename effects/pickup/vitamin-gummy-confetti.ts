import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { gummyOctopus, slopingCounter, tippedBowl } from '../../shapes/pickup-vitamin-gummy-confetti.ts';

const DURATION = 1.5;
const COUNTER_Y = -0.34;
const COUNTER_THICK = 0.12;
const COUNTER_HALF = 1.58;

type Params =
  | 'fallCount'
  | 'tumbleSpin'
  | 'bounceHeight'
  | 'gummySize'
  | 'tentacleFlick'
  | 'counterSlope'
  | 'confetti'
  | 'gummyGloss';

interface GummySample {
  x: number;
  y: number;
  rot: number;
  squash: number;
  wobble: number;
  flick: number;
  scale: number;
  alpha: number;
}

function buildGummy(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const count = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.fallCount)));
  const spinTurns = calm ? 0.28 : fx.p.tumbleSpin;
  const bounceH = calm ? fx.p.bounceHeight * 0.42 : fx.p.bounceHeight;
  const gummySize = fx.p.gummySize;
  const flickAmt = calm ? fx.p.tentacleFlick * 0.28 : fx.p.tentacleFlick;
  const slope = fx.p.counterSlope;
  const gloss = fx.p.gummyGloss;

  const cosS = Math.cos(-slope);
  const tanS = Math.tan(-slope);

  // Top surface height of the sloping counter at world x.
  const surfaceAt = (x: number): number => COUNTER_Y + x * tanS + COUNTER_THICK / Math.max(0.7, cosS);

  // Bowl sits near the upper-left end of the sloping counter.
  const bowlX = -1.2;
  const bowlY = surfaceAt(bowlX) + 0.42;
  const lipX = bowlX + 0.4;
  const lipY = bowlY + 0.1;

  // Timing of the hero octopus (t0=spill, t1=bounce 1, t2=bounce 2, t3=settle on side).
  const tStart0 = 0.06;
  const tB1 = 0.36;
  const tB2 = 0.72;
  const tSettle = 0.98;

  // Helper: evaluate the trajectory of octopus idx (0..count-1) at absolute time t.
  const sampleOctopus = (idx: number, t: number): GummySample => {
    const delay = idx * 0.11;
    const lt = t - (tStart0 + delay);
    const d1 = tB1 - tStart0;
    const d2 = tB2 - tB1;
    const d3 = tSettle - tB2;
    const endT = flat ? DURATION - 0.1 : DURATION - 0.05;

    // Slight per-octopus landing offsets when multiple gummies spill out together.
    const spreadX = idx === 0 ? 0 : idx === 1 ? -0.24 : 0.2;
    const x1 = -0.26 + spreadX * 0.45;
    const x2 = 0.52 + spreadX * 0.75;
    const x3 = Math.min(1.28, 1.06 + spreadX);
    const radius = gummySize * 0.46;

    const y1 = surfaceAt(x1) + radius;
    const y2 = surfaceAt(x2) + radius;
    const y3 = surfaceAt(x3) + radius * 0.86;
    const h1 = bounceH * (idx === 1 ? 0.86 : idx === 2 ? 1.08 : 1);
    const h2 = h1 * 0.48;
    const totalSpin = -spinTurns * TAU * (idx === 1 ? 0.9 : idx === 2 ? 1.12 : 1);
    const settleRot = -Math.PI * 0.48 - slope + idx * 0.14;

    // Exit scale/alpha at end of play (clean snap to 0 in flat themes, smooth fade in soft themes).
    const exitU = clamp01((t - (endT - 0.18)) / 0.18);
    const exitScale = flat ? (exitU > 0.48 ? 0 : lerp(1, 0.54, ease.in(exitU / 0.48))) : lerp(1, 0.82, exitU);
    const exitAlpha = flat ? 1 : 1 - ease.in(exitU);

    if (lt < 0) {
      // Peeking out of the bowl rim before slipping over.
      const preU = clamp01(t / Math.max(0.02, tStart0 + delay));
      return {
        x: lerp(bowlX + 0.08, lipX, ease.out(preU)),
        y: lerp(bowlY + 0.04, lipY, ease.out(preU)),
        rot: lerp(-0.25, -0.55, preU),
        squash: 0,
        wobble: preU * 2,
        flick: flickAmt * 0.4,
        scale: lerp(0.55, 0.95, ease.out(preU)),
        alpha: flat ? 1 : ease.out(preU),
      };
    }

    if (lt < d1) {
      // Phase 1: slipping off the bowl lip and tumbling down onto the sloping counter.
      const u = clamp01(lt / d1);
      const x = lerp(lipX, x1, ease.out(u));
      const y = lerp(lipY, y1, u * u) + Math.sin(u * Math.PI) * 0.18;
      const rot = lerp(-0.55, totalSpin * 0.44, u);
      const squash = u > 0.86 ? ((u - 0.86) / 0.14) * 0.9 : 0;
      return {
        x,
        y,
        rot,
        squash,
        wobble: u * 7.5 + idx * 1.4,
        flick: flickAmt,
        scale: exitScale,
        alpha: exitAlpha,
      };
    }

    if (lt < d1 + d2) {
      // Phase 2: Bounce 1 — parabolic hop down the sloping counter while spinning end over end.
      const u = clamp01((lt - d1) / d2);
      const x = lerp(x1, x2, u);
      const y = lerp(y1, y2, u) + 4 * u * (1 - u) * h1;
      const rot = lerp(totalSpin * 0.44, totalSpin * 0.82, u);
      const impactIn = u < 0.16 ? (1 - u / 0.16) * 0.95 : 0;
      const impactOut = u > 0.88 ? ((u - 0.88) / 0.12) * 0.65 : 0;
      const stretchMid = -Math.sin(u * Math.PI) * 0.22;
      return {
        x,
        y,
        rot,
        squash: Math.max(impactIn, impactOut) + stretchMid * (impactIn === 0 && impactOut === 0 ? 1 : 0),
        wobble: (1 + u) * 8.2 + idx * 1.4,
        flick: flickAmt * 1.12,
        scale: exitScale,
        alpha: exitAlpha,
      };
    }

    if (lt < d1 + d2 + d3) {
      // Phase 3: Bounce 2 — smaller playful hop before landing and rolling onto its side.
      const u = clamp01((lt - d1 - d2) / d3);
      const x = lerp(x2, x3, ease.out(u));
      const y = lerp(y2, y3, u) + 4 * u * (1 - u) * h2;
      const rot = lerp(totalSpin * 0.82, settleRot, ease.outCubic(u));
      const impactIn = u < 0.2 ? (1 - u / 0.2) * 0.68 : 0;
      const impactOut = u > 0.85 ? ((u - 0.85) / 0.15) * 0.38 : 0;
      return {
        x,
        y,
        rot,
        squash: Math.max(impactIn, impactOut),
        wobble: (2 + u) * 7.2 + idx * 1.4,
        flick: flickAmt * lerp(0.95, 0.4, u),
        scale: exitScale,
        alpha: exitAlpha,
      };
    }

    // Phase 4: Settled on its side with a gentle rubbery jiggle that calms down.
    const restT = lt - (d1 + d2 + d3);
    const settleSlide = Math.min(0.14, restT * 0.45) * Math.exp(-restT * 4.5);
    const x = x3 + settleSlide;
    const y = surfaceAt(x) + radius * 0.82;
    const jiggle = Math.exp(-restT * 9) * Math.cos(restT * 26);
    return {
      x,
      y,
      rot: settleRot + (calm ? 0 : jiggle * 0.14),
      squash: calm ? 0 : jiggle * 0.28,
      wobble: 18 + restT * 3.5 + idx * 1.4,
      flick: flickAmt * 0.22 * Math.exp(-restT * 3.5),
      scale: exitScale,
      alpha: exitAlpha,
    };
  };

  // 1. Sloping counter slab grounding the tumble and catching bounce reflections.
  const counterDur = flat ? DURATION - 0.1 : DURATION - 0.05;
  const counterOpen = flat
    ? keys([0, 0.5], [0.05, 1], [0.85, 1], [0.92, 0.48], [0.925, 0])
    : keys([0, 0.85], [0.05, 1], [0.88, 1], [1, 0.88]);
  const counterHw = COUNTER_HALF + 0.24;
  const counterHh = 0.42;

  fx.shape(slopingCounter, {
    name: 'counter',
    at: 0,
    dur: counterDur,
    pos: [0, COUNTER_Y],
    size: [counterHw, counterHh],
    rot: -slope,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.02, 0.16),
    glow: soft ? 0.35 * Math.min(1.4, gloss) : 0.05,
    p: {
      hw: counterHw,
      hh: counterHh,
      halfLen: COUNTER_HALF,
      thick: COUNTER_THICK,
      bounceX: (u) => {
        const t = u * counterDur;
        return t < (tB1 + tB2) * 0.5 ? -0.26 : 0.52;
      },
      bounceGlow: (u) => {
        const t = u * counterDur;
        const g1 = Math.exp(-(((t - tB1) / 0.11) ** 2));
        const g2 = Math.exp(-(((t - tB2) / 0.11) ** 2)) * 0.78;
        const g3 = Math.exp(-(((t - tSettle) / 0.16) ** 2)) * 0.52;
        return (g1 + g2 + g3) * gloss;
      },
      open: counterOpen,
    },
  });

  // 2. Tipped sweet bowl at the upper-left corner that tilts forward to spill the gummy octopus.
  const bowlDur = Math.min(DURATION - 0.12, 0.78 + (count - 1) * 0.14);
  const bowlRot = (u: number): number => {
    const tip = keys([0, -0.22], [0.22, -0.82], [0.6, -0.72], [1, -0.38])(u);
    return tip - slope * 0.35;
  };
  const bowlScale = (u: number): number => {
    // Flat themes snap off cleanly once shrunk to 0.58 so no tiny sliver lingers at 0.68s.
    if (flat) return keys([0, 0.72], [0.08, 1], [0.7, 1], [0.84, 0.58], [0.845, 0])(u);
    return keys([0, 0.85], [0.08, 1], [0.76, 1], [1, 0.74])(u);
  };

  fx.shape(tippedBowl, {
    name: 'bowl',
    at: 0,
    dur: bowlDur,
    pos: [bowlX, bowlY],
    size: 0.6,
    rot: bowlRot,
    color: 'secondary',
    color2: 'accent',
    color3: own('bowl') ? 'primary' : 'core',
    alpha: flat ? 1 : fade(0.02, 0.24),
    glow: soft ? 0.34 : 0.05,
    p: {
      size: bowlScale,
      gloss,
    },
  });

  // 3. Playful translucent tumble arcs tracing each smooth hop separately (no sharp V-cusp at bounce impacts).
  const trailWidthMax = (0.085 + 0.048 * Math.min(1.5, gloss)) * (flat ? 1.12 : 1);
  const trailColor: readonly Role[] = own('trail')
    ? ['secondary', 'primary', 'primary']
    : soft
      ? ['accent', 'primary', 'core']
      : ['accent', 'primary'];
  const trailHops: readonly { fromT: number; toT: number; extraDur: number; wScale: number }[] = [
    { fromT: tStart0, toT: tB1, extraDur: 0.14, wScale: 0.9 },
    { fromT: tB1, toT: tB2, extraDur: 0.16, wScale: 1.0 },
    { fromT: tB2, toT: tSettle, extraDur: 0.15, wScale: 0.78 },
  ];

  for (let h = 0; h < trailHops.length; h += 1) {
    const hop = trailHops[h];
    if (hop) {
      const span = hop.toT - hop.fromT;
      const wMax = trailWidthMax * hop.wScale;
      const rDur = Math.min(DURATION - 0.14 - hop.fromT, span + hop.extraDur);
      if (rDur > 0.06) {
        const reachU = clamp01(span / rDur);
        fx.ribbon({
          name: 'trail',
          at: hop.fromT,
          dur: rDur,
          head: keys([0, 0], [reachU, 1], [1, 1]),
          tail: keys([0, 0], [reachU * 0.25, 0], [0.92, 0.95], [1, 1]),
          width: keys([0, wMax * 0.35], [0.22, wMax], [0.74, wMax * 0.72], [0.95, 0]),
          taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 1.15,
          path: (s) => {
            const sample = sampleOctopus(0, lerp(hop.fromT, hop.toT, s));
            return [sample.x, sample.y];
          },
          color: trailColor,
          alpha: flat ? 1 : fall(0.62),
          glow: soft ? 0.74 : 0.12,
          segments: 16,
        });
      }
    }
  }

  // 4. Bounce contact rings popping on the sloping counter at Bounce 1 and Bounce 2.
  const bounceSpots = [
    { at: tB1, x: -0.26, r: 0.36 + gummySize * 0.35 },
    { at: tB2, x: 0.52, r: 0.26 + gummySize * 0.25 },
  ];
  for (let b = 0; b < bounceSpots.length; b += 1) {
    const spot = bounceSpots[b];
    if (spot) {
      const rDur = 0.28;
      const by = surfaceAt(spot.x) + 0.02;
      if (flat) {
        fx.shape(solidRing, {
          name: 'bounces',
          at: spot.at,
          dur: rDur,
          pos: [spot.x, by],
          size: [spot.r, spot.r * 0.34],
          rot: -slope,
          color: 'accent',
          color2: own('bounces') ? 'primary' : 'core',
          glow: 0.1,
          p: {
            radius: keys([0, 0.22], [1, 0.92]),
            width: keys([0, 0.24], [0.72, 0.1], [0.88, 0]),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'bounces',
          at: spot.at,
          dur: rDur,
          pos: [spot.x, by],
          size: [spot.r, spot.r * 0.34],
          rot: -slope,
          color: 'accent',
          color2: own('bounces') ? 'primary' : 'core',
          alpha: fall(0.25, ease.out),
          glow: 0.85,
          p: {
            radius: keys([0, 0.2], [1, 0.94]),
            width: keys([0, 0.2], [1, 0.04]),
            bloom: 0.9,
          },
        });
      }
    }
  }

  // 5. The tumbling vitamin-gummy octopus(es) — hero plus optional extra pieces when fallCount > 1.
  const octDur = flat ? DURATION - 0.1 : DURATION - 0.05;
  const octQuad = gummySize * (soft ? 1.48 : 1.32);
  const octGlow = soft ? 0.62 * Math.min(1.35, gloss) * Math.min(1, Math.sqrt(1.15 / count)) : 0.1;
  const octPalettes: readonly (readonly [Role, Role, Role])[] = [
    ['primary', 'secondary', 'accent'],
    ['accent', 'primary', 'secondary'],
    ['primary', 'accent', 'secondary'],
  ];

  for (let i = count - 1; i >= 0; i -= 1) {
    const pal = octPalettes[i % octPalettes.length] ?? octPalettes[0];
    if (pal) {
      const idx = i;
      fx.shape(gummyOctopus, {
        name: 'octopus',
        at: 0,
        dur: octDur,
        pos: (u) => {
          const s = sampleOctopus(idx, u * octDur);
          return [s.x, s.y];
        },
        size: octQuad,
        rot: (u) => sampleOctopus(idx, u * octDur).rot,
        color: pal[0],
        color2: pal[1],
        color3: pal[2],
        alpha: (u) => sampleOctopus(idx, u * octDur).alpha,
        glow: octGlow,
        p: {
          size: (u) => sampleOctopus(idx, u * octDur).scale,
          flick: (u) => sampleOctopus(idx, u * octDur).flick,
          wobble: (u) => sampleOctopus(idx, u * octDur).wobble,
          squash: (u) => sampleOctopus(idx, u * octDur).squash,
          gloss,
        },
      });
    }
  }

  // Cheerful soft glow light sharing the octopus part name for lit 3D/2D hosts.
  fx.light({
    name: 'octopus',
    at: tStart0,
    dur: octDur - tStart0,
    pos: [0.25, COUNTER_Y + 0.35],
    color: 'primary',
    radius: 2.8,
    intensity: (u) => 0.72 * gloss * fade(0.12, 0.28)(u),
  });

  // 6. Vitamin confetti chips and sugar sparkles spilling from the bowl and popping at each bounce (real gravity!).
  const totalConfetti = fx.p.confetti * fx.intensity * (pixel ? 0.72 : 1) * (calm ? 0.55 : 1);
  const spillCount = Math.max(3, Math.round(totalConfetti * 0.45));
  const b1Count = Math.max(2, Math.round(totalConfetti * 0.32));
  const b2Count = Math.max(2, Math.round(totalConfetti * 0.23));

  const chipSizeOver = flat
    ? keys([0, 0.45], [0.2, 1], [0.7, 0.65], [0.78, 0.48], [0.785, 0])
    : keys([0, 0.4], [0.18, 1], [0.76, 0.72], [1, 0]);
  const chipAlphaOver = flat ? fade(0, 0) : fade(0.06, 0.34);
  const chipColorA: readonly Role[] = own('confetti') ? ['primary', 'secondary'] : ['primary', 'accent'];
  const chipColorB: readonly Role[] = own('confetti') ? ['primary', 'secondary'] : ['accent', 'secondary'];
  const sugarColor: readonly Role[] = own('confetti')
    ? ['primary', 'secondary']
    : soft
      ? ['core', 'primary', 'accent']
      : ['primary', 'accent'];

  // Spill burst from the tipped bowl lip.
  fx.sprites({
    name: 'confetti',
    sprite: 'shard',
    count: spillCount,
    at: tStart0,
    emit: 0.16,
    life: [0.4, 0.72],
    from: { shape: 'disc', r: 0.14, at: [lipX, lipY] },
    dir: -0.25,
    spread: 1.15,
    speed: [1.2, 2.6],
    drag: 1.7,
    gravity: calm ? 2.4 : 4.6,
    size: pixel ? [0.058, 0.09] : [0.068, 0.115],
    aspect: pixel ? 1 : [1.15, 1.85],
    sizeOver: chipSizeOver,
    rot: pixel ? 0 : [0, TAU],
    spin: pixel || calm ? 0 : [-7, 7],
    color: chipColorA,
    alpha: soft ? 0.96 : 1,
    alphaOver: chipAlphaOver,
    glow: soft ? 0.78 : 0.12,
  });

  // Bounce 1 confetti pop & sugar sparkles.
  const b1Y = surfaceAt(-0.26) + 0.06;
  fx.sprites({
    name: 'confetti',
    sprite: 'shard',
    count: b1Count,
    at: tB1,
    emit: 0.04,
    life: [0.36, 0.62],
    from: { shape: 'disc', r: 0.12, at: [-0.26, b1Y] },
    dir: Math.PI * 0.44,
    spread: 1.55,
    speed: [1.3, 2.7],
    drag: 1.85,
    gravity: calm ? 2.2 : 4.8,
    size: pixel ? [0.055, 0.085] : [0.065, 0.108],
    aspect: pixel ? 1 : [1.15, 1.75],
    sizeOver: chipSizeOver,
    rot: pixel ? 0 : [0, TAU],
    spin: pixel || calm ? 0 : [-8, 8],
    color: chipColorB,
    alpha: soft ? 0.96 : 1,
    alphaOver: chipAlphaOver,
    glow: soft ? 0.82 : 0.12,
  });

  // Bounce 2 & settle sugar-dust twinkle sparkles.
  const b2Y = surfaceAt(0.52) + 0.06;
  const maxSparkLife = Math.max(0.2, (flat ? DURATION - 0.12 : DURATION - 0.06) - tB2 - 0.24);
  fx.sprites({
    name: 'confetti',
    sprite: 'flare',
    count: b2Count,
    at: tB2,
    emit: 0.24,
    life: [Math.min(0.26, maxSparkLife * 0.65), Math.min(0.44, maxSparkLife)],
    from: { shape: 'line', from: [0.42, b2Y], to: [1.15, surfaceAt(1.15) + 0.16] },
    dir: Math.PI * 0.5,
    spread: 1.4,
    speed: [0.6, 1.45],
    drag: 2.5,
    gravity: calm ? 1.2 : 2.6,
    size: pixel ? [0.06, 0.095] : [0.075, 0.135],
    sizeOver: flat ? keys([0, 0.28], [0.28, 1], [0.7, 0.55], [0.72, 0]) : bump(0.3),
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-3.5, 3.5],
    color: sugarColor,
    alpha: soft ? 0.95 : 1,
    alphaOver: chipAlphaOver,
    glow: soft ? 0.9 : 0.15,
  });

  // Playful audio & subtle bounce feel.
  fx.sound('whoosh', { at: tStart0, pitch: 1.25, volume: 0.44 });
  fx.sound('pop', { at: tB1, pitch: 1.05, volume: 0.62 });
  fx.sound('pop', { at: tB2, pitch: 1.32, volume: 0.5 });
  fx.sound('sparkle', { at: tSettle, pitch: 1.16, volume: 0.48 });
  fx.feel({ at: tB1, shake: 0.06, zoom: 0.015 });
  fx.feel({ at: tB2, shake: 0.035 });
}

export default defineEffect({
  id: 'pickup.vitamin-gummy-confetti',
  title: 'Vitamin Gummy Confetti',
  category: 'pickup',
  kind: 'debris',
  objects: ['counter', 'bowl', 'octopus'],
  use: 'A playful gummy octopus slips from a tipped sweet bowl, tumbles end over end down a sloping counter with flicking tentacles and bounces twice before settling on its side. Use for cheerful pickups, sweet treats or loot drops.',
  find: {
    en: [
      'vitamin gummy confetti', 'gummy octopus', 'candy spill', 'sweet pickup',
      'bouncing treat', 'gummy tumble', 'confetti spill', 'jelly candy',
    ],
    zh: ['维生素软糖', '软糖章鱼', '糖果洒落', '弹跳软糖', '彩屑拾取', '水果软糖'],
  },
  events: ['pickup.item', 'pickup.powerup', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  // At bounceHeight 1.35, gummySize 0.62, counterSlope 0.42, fallCount 3, confetti 52.
  extentMax: 3.1,
  elemental: true,
  source: 'vitamin-gummy-confetti/gummy-octopus-tumble-spill',
  params: {
    fallCount: {
      default: 1,
      min: 1,
      max: 3,
      about: 'How many gummy octopuses spill from the tipped bowl and tumble down the counter (rounded to a whole number).',
    },
    tumbleSpin: {
      default: 2.2,
      min: 0.6,
      max: 4.5,
      about: 'How many end-over-end turns each gummy octopus spins while tumbling and bouncing.',
    },
    bounceHeight: {
      default: 0.78,
      min: 0.35,
      max: 1.35,
      about: 'Peak height of the first bounce off the sloping counter in units; the second bounce rises half as high.',
    },
    gummySize: {
      default: 0.52,
      min: 0.34,
      max: 0.68,
      about: 'Size of each glossy translucent gummy octopus in units.',
    },
    tentacleFlick: {
      default: 1,
      min: 0.25,
      max: 1.9,
      about: 'How loosely and widely the tentacles whip and curl as the gummy spins.',
    },
    counterSlope: {
      default: 0.24,
      min: 0.1,
      max: 0.42,
      about: 'Downward angle of the sloping counter in radians.',
    },
    confetti: {
      default: 26,
      min: 6,
      max: 52,
      about: 'How many tiny vitamin confetti chips and sugar sparkles spill with the tumble.',
    },
    gummyGloss: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Strength of the translucent gummy glow, wet highlight and counter catch-light.',
    },
  },
  variants: {
    jarSpill: {
      about: 'Three lively gummy octopuses spilling out in rapid succession with high springy bounces and extra confetti.',
      params: { fallCount: 3, bounceHeight: 1.15, tumbleSpin: 3.2, confetti: 44, tentacleFlick: 1.5 },
    },
    citrus: {
      about: 'Bright tangerine and lime vitamin gummies with extra glossy shine and a brisk, energetic tumble.',
      colors: ['#ff9c2a', '#ff5436', '#c8f53b', '#fff9d6'],
      params: { gummyGloss: 1.65, confetti: 34, bounceHeight: 0.95 },
      speed: 1.15,
    },
    berryPop: {
      about: 'Plump raspberry and grape gummies tumbling slowly down a steeper slope with loose tentacles and no motion trail.',
      colors: ['#ff3d7f', '#7b38d8', '#6ee7ff', '#ffeef6'],
      params: { gummySize: 0.56, counterSlope: 0.36, tentacleFlick: 1.75, tumbleSpin: 1.4 },
      parts: { trail: { off: true } },
      speed: 0.85,
    },
    miniTreat: {
      about: 'A tiny, nimble single vitamin gummy with a quick low hop and a light sprinkle of sugar dust.',
      scale: 0.78,
      speed: 1.35,
      params: { gummySize: 0.36, bounceHeight: 0.48, confetti: 12, tumbleSpin: 2.8 },
    },
    pinataBurst: {
      about: 'A festive shower of three spinning gummy octopuses bursting out with high bright bounces and a dense flutter of candy confetti.',
      colors: ['#ff4fa3', '#ffb52e', '#34d6ff', '#fff3d9'],
      params: { fallCount: 3, bounceHeight: 1.35, tumbleSpin: 4.5, gummySize: 0.62, tentacleFlick: 1.9, confetti: 52, gummyGloss: 1.45, counterSlope: 0.42 },
      speed: 1.15,
    },
  },
  build(fx) {
    buildGummy(fx, false);
  },
  reduced(fx) {
    buildGummy(fx, true);
  },
});
