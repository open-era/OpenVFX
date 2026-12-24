import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { barShimmer, ironBar, lodestone } from '../../shapes/energy-lodestone-magnetising.ts';

const DURATION = 1.5;
const BAR_Y = -0.2;
const BAR_THICK = 0.19;
const RETURN_WEIGHT = 0.35;
const SPECK_SLICES = 6;

function smoothstep01(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / Math.max(1e-5, b - a));
  return t * t * (3 - 2 * t);
}

type Params =
  | 'strokeCount'
  | 'strokeSpeed'
  | 'glowStrength'
  | 'barLength'
  | 'stoneSize'
  | 'specks'
  | 'speckDrift'
  | 'shimmerSpread';

interface PassSpan {
  start: number;
  end: number;
  returnEnd: number;
  baseCharge: number;
  passCharge: number;
}

function buildLodestone(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const strokes = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.strokeCount)));
  const speed = fx.p.strokeSpeed;
  const glow = fx.p.glowStrength;
  const barLength = fx.p.barLength;
  const halfLen = barLength * 0.5;
  const stoneSize = fx.p.stoneSize;
  const speckDrift = fx.p.speckDrift;
  const shimmerSpread = fx.p.shimmerSpread;

  // Timing layout across the 1.5 s play:
  // 1. Touch-down (0 .. startT)
  // 2. One or more unidirectional strokes left-to-right (startT .. strokeEnd), with high return hops between passes
  // 3. Stone lifts away while the charged iron bar holds a dim, even shimmer, then closes cleanly before DURATION.
  const startT = 0.08;
  const baseSpan = 0.72 + (strokes - 1) * 0.14;
  const strokeSpan = Math.min(1.02, Math.max(0.38, baseSpan / speed ** 0.72));
  const strokeEnd = startT + strokeSpan;
  const liftDur = 0.22;
  const stoneDur = Math.min(DURATION - 0.06, strokeEnd + liftDur);

  const totalWeight = strokes + (strokes - 1) * RETURN_WEIGHT;
  const passes: PassSpan[] = [];
  for (let i = 0; i < strokes; i += 1) {
    const start = startT + (strokeSpan * (i * (1 + RETURN_WEIGHT))) / totalWeight;
    const end = start + (strokeSpan * 1) / totalWeight;
    const returnEnd = i < strokes - 1 ? end + (strokeSpan * RETURN_WEIGHT) / totalWeight : end;
    passes.push({
      start,
      end,
      returnEnd,
      baseCharge: i / strokes,
      passCharge: (i + 1) / strokes,
    });
  }

  const barTop = BAR_Y + BAR_THICK;
  const xLeft = -halfLen * 0.9;
  const xRight = halfLen * 0.9;
  const stoneContactY = barTop + stoneSize * 0.42;

  // Helper: evaluate active pass and normalised stroke progress at absolute time t.
  const strokeState = (t: number): { sweep: number; baseCharge: number; passCharge: number; contact: number; x: number; y: number; rot: number } => {
    if (t < startT) {
      const k = ease.outCubic(clamp01(t / startT));
      return {
        sweep: 0,
        baseCharge: 0,
        passCharge: 1 / strokes,
        contact: k * 0.65,
        x: xLeft - (1 - k) * 0.14,
        y: lerp(stoneContactY + 0.34, stoneContactY, k),
        rot: lerp(-0.22, -0.06, k),
      };
    }
    for (let i = 0; i < passes.length; i += 1) {
      const ps = passes[i];
      if (ps) {
        if (t <= ps.end) {
          const p = clamp01((t - ps.start) / Math.max(0.01, ps.end - ps.start));
          const e = calm ? ease.smooth(p) : ease.inOut(p);
          return {
            sweep: e,
            baseCharge: ps.baseCharge,
            passCharge: ps.passCharge,
            contact: 1,
            x: lerp(xLeft, xRight, e),
            y: stoneContactY - (calm ? 0 : Math.sin(p * Math.PI) * 0.025),
            rot: lerp(-0.08, 0.1, e),
          };
        }
        if (i < passes.length - 1 && t <= ps.returnEnd) {
          const r = clamp01((t - ps.end) / Math.max(0.01, ps.returnEnd - ps.end));
          const er = ease.inOut(r);
          const hopH = 0.5 + stoneSize * 0.35;
          return {
            sweep: 1,
            baseCharge: ps.passCharge,
            passCharge: ps.passCharge,
            contact: 0,
            x: lerp(xRight, xLeft, er),
            y: stoneContactY + Math.sin(r * Math.PI) * hopH,
            rot: lerp(0.14, -0.18, er),
          };
        }
      }
    }
    const liftU = clamp01((t - strokeEnd) / Math.max(0.05, stoneDur - strokeEnd));
    const liftE = ease.outCubic(liftU);
    return {
      sweep: 1,
      baseCharge: 1,
      passCharge: 1,
      contact: Math.max(0, 1 - liftU * 3.2),
      x: xRight + liftE * 0.24,
      y: stoneContactY + liftE * (0.44 + stoneSize * 0.35),
      rot: lerp(0.1, 0.26, liftE),
    };
  };

  // 1. The soft iron bar: lies horizontally along the bench, taking on a smooth even magnetic shimmer.
  const barHw = halfLen + 0.38;
  const barHh = Math.max(0.5, BAR_THICK + 0.38 * glow);
  const barDur = flat ? DURATION - 0.1 : DURATION - 0.06;
  const barOpen = flat
    ? keys([0, 0.5], [0.05, 1], [0.84, 1], [0.92, 0.45], [0.925, 0])
    : keys([0, 0.85], [0.05, 1], [0.88, 1], [1, 0.88]);

  fx.shape(ironBar, {
    name: 'bar',
    at: 0,
    dur: barDur,
    pos: [0, BAR_Y],
    size: [barHw, barHh],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.03, 0.16),
    glow: soft ? 0.55 * Math.min(1.4, glow) : 0.1,
    p: {
      hw: barHw,
      hh: barHh,
      barHalf: halfLen,
      barThick: BAR_THICK,
      sweep: (u) => strokeState(u * barDur).sweep,
      baseCharge: (u) => strokeState(u * barDur).baseCharge,
      passCharge: (u) => strokeState(u * barDur).passCharge,
      glow,
      phase: (u) => (calm ? u * 0.25 : u * 1.65),
      open: barOpen,
    },
  });

  // 2. The dim, even magnetic shimmer veil and dipole field arcs hovering around the charged iron bar.
  const shimStart = startT + 0.06;
  const shimDur = Math.max(0.3, (flat ? DURATION - 0.12 : DURATION - 0.07) - shimStart);
  const shimHw = halfLen + 0.52;
  const shimHh = BAR_THICK + shimmerSpread + 0.3;
  const shimStrength = (u: number): number => {
    const t = shimStart + u * shimDur;
    const st = strokeState(t);
    const charge = lerp(st.baseCharge, st.passCharge, st.sweep);
    const settled = smoothstep01(strokeEnd - 0.15, strokeEnd + 0.08, t);
    const env = flat
      ? keys([0, 0.25], [0.16, 0.85], [0.78, 1], [0.91, 0])(u)
      : keys([0, 0], [0.14, 0.72], [0.68, 1], [0.82, 0.92], [1, 0])(u);
    const calmFactor = calm ? 0.72 : 1;
    return glow * calmFactor * (0.28 + 0.44 * charge + 0.28 * settled) * env;
  };
  const shimReveal = (u: number): number => {
    const t = shimStart + u * shimDur;
    const first = passes[0];
    if (!first) return 1;
    if (t >= first.end) return 1;
    return strokeState(t).sweep;
  };

  fx.shape(barShimmer, {
    name: 'shimmer',
    at: shimStart,
    dur: shimDur,
    pos: [0, BAR_Y],
    size: [shimHw, shimHh],
    color: 'primary',
    color2: 'accent',
    color3: own('shimmer') ? 'primary' : 'core',
    alpha: flat ? 1 : fade(0.08, 0.18),
    glow: soft ? 0.82 : 0.12,
    p: {
      hw: shimHw,
      hh: shimHh,
      barHalf: halfLen,
      spread: calm ? shimmerSpread * 0.75 : shimmerSpread,
      reveal: shimReveal,
      strength: shimStrength,
      phase: (u) => (calm ? u * 0.2 : u * 1.45),
    },
  });

  // Soft point light sharing the shimmer part name so hosts with lighting illuminate the magnetised bar.
  fx.light({
    name: 'shimmer',
    at: shimStart,
    dur: shimDur,
    pos: [0, BAR_Y + 0.1],
    color: 'primary',
    radius: barLength * 1.15,
    intensity: (u) => 0.72 * glow * fade(0.18, 0.28)(u),
  });

  // 3. The directional magnetic wake ribbon gliding along the iron bar behind the lodestone on each stroke.
  const wakeWidthMax = (0.055 + 0.038 * Math.min(1.5, glow)) * (flat ? 1.1 : 1);
  const wakeHead = ramp(0, 1, calm ? ease.smooth : ease.inOut);
  const wakeTail = keys([0, 0], [0.22, 0], [0.82, 0.78], [1, 1]);
  const wakeWidth = keys([0, wakeWidthMax * 0.35], [0.14, wakeWidthMax], [0.72, wakeWidthMax * 0.8], [0.95, 0]);
  const wakeColor: readonly Role[] = own('wake')
    ? ['secondary', 'primary', 'primary']
    : soft
      ? ['accent', 'primary', 'core']
      : ['accent', 'primary'];

  for (const ps of passes) {
    const wDur = Math.max(0.12, (ps.end - ps.start) * 1.12);
    fx.ribbon({
      name: 'wake',
      at: ps.start,
      dur: Math.min(wDur, DURATION - 0.1 - ps.start),
      head: wakeHead,
      tail: wakeTail,
      width: wakeWidth,
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 1.35,
      path: (s, u) => [lerp(xLeft, xRight, s), barTop + 0.012 + Math.sin(s * Math.PI) * 0.02 * (1 - u)],
      color: wakeColor,
      alpha: flat ? 1 : fall(0.68),
      glow: soft ? 0.92 : 0.15,
      segments: 20,
    });
  }

  // 4. The dark faceted lodestone stroking left-to-right across the iron bar.
  const stoneQuad = stoneSize * (soft ? 1.38 : 1.2);
  const stoneScale = (u: number): number => {
    const t = u * stoneDur;
    if (t < startT) return lerp(0.72, 1, ease.outCubic(clamp01(t / startT)));
    if (t <= strokeEnd) return 1;
    const liftU = clamp01((t - strokeEnd) / Math.max(0.04, stoneDur - strokeEnd));
    // Flat themes snap cleanly off once shrunk to half-size so no tiny ink pebble lingers.
    return flat ? (liftU > 0.48 ? 0 : lerp(1, 0.55, ease.in(liftU / 0.48))) : lerp(1, 0.68, liftU);
  };
  const stoneAlpha = (u: number): number => {
    if (flat) return 1;
    const t = u * stoneDur;
    if (t < startT) return lerp(0.55, 1, ease.out(clamp01(t / startT)));
    if (t <= strokeEnd) return 1;
    const liftU = clamp01((t - strokeEnd) / Math.max(0.04, stoneDur - strokeEnd));
    return Math.max(0, 1 - ease.in(clamp01(liftU / 0.88)));
  };

  fx.shape(lodestone, {
    name: 'stone',
    at: 0,
    dur: stoneDur,
    pos: (u) => {
      const st = strokeState(u * stoneDur);
      return [st.x, st.y];
    },
    size: stoneQuad,
    rot: (u) => strokeState(u * stoneDur).rot,
    color: own('stone') ? 'primary' : 'core',
    color2: 'secondary',
    color3: 'accent',
    alpha: stoneAlpha,
    glow: soft ? 0.65 * Math.min(1.4, glow) : 0.1,
    p: {
      size: stoneScale,
      contact: (u) => strokeState(u * stoneDur).contact,
      glow,
      veins: 0.7 + 0.3 * Math.min(1.5, glow),
    },
  });

  // 5. Faint magnetic specks sliding off the lodestone and settling down into the iron bar (with real gravity!).
  const totalSpecks = fx.p.specks * fx.intensity * (pixel ? 0.75 : 1) * (calm ? 0.6 : 1);
  const perPassSpecks = Math.max(4, totalSpecks / strokes);
  const speckSizeMin = (pixel ? 0.05 : 0.062) * Math.min(1.25, 0.8 + stoneSize * 0.5);
  const speckSizeMax = (pixel ? 0.08 : 0.112) * Math.min(1.25, 0.8 + stoneSize * 0.5);
  const speckSizeOver = flat
    ? keys([0, 0.5], [0.22, 1], [0.68, 0.7], [0.78, 0.5], [0.785, 0])
    : keys([0, 0.4], [0.2, 1], [0.72, 0.75], [1, 0]);
  const speckAlphaOver = flat ? fade(0, 0) : fade(0.06, 0.32);

  const speckMainColor: readonly Role[] = own('specks')
    ? ['primary', 'secondary']
    : soft
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary'];
  const speckDeepColor: readonly Role[] = own('specks')
    ? ['primary', 'secondary']
    : ['accent', 'secondary'];

  const share = (total: number, idx: number, slices: number): number =>
    Math.round((total * (idx + 1)) / slices) - Math.round((total * idx) / slices);

  for (const ps of passes) {
    const pDur = ps.end - ps.start;
    for (let i = 0; i < SPECK_SLICES; i += 1) {
      const nSlice = share(perPassSpecks, i, SPECK_SLICES);
      if (nSlice > 0) {
        const s0 = i / SPECK_SLICES;
        const s1 = (i + 1) / SPECK_SLICES;
        const x0 = lerp(xLeft, xRight, s0);
        const x1 = lerp(xLeft, xRight, s1);
        const sliceAt = ps.start + pDur * s0;
        const sliceEmit = Math.max(0.02, pDur / SPECK_SLICES);
        const remain = Math.max(0.14, (flat ? DURATION - 0.12 : DURATION - 0.07) - sliceAt - sliceEmit);
        const lifeMin = Math.min(0.28, remain * 0.58);
        const lifeMax = Math.min(0.52, remain);

        const nDeep = Math.max(0, Math.floor(nSlice * 0.35));
        const nMain = Math.max(1, nSlice - nDeep);

        // Primary bright specks sliding off the stone's flanks and settling down into the iron bar under gravity.
        fx.sprites({
          name: 'specks',
          sprite: 'mote',
          count: nMain,
          at: sliceAt,
          emit: sliceEmit,
          life: [lifeMin, lifeMax],
          from: { shape: 'line', from: [x0, barTop + 0.14], to: [x1, barTop + 0.28] },
          dir: -0.45,
          spread: calm ? 0.45 : 1.05 * speckDrift,
          speed: [0.55 * speckDrift, 1.55 * speckDrift],
          drag: 2.8,
          gravity: calm ? 1.5 : 3.4,
          size: [speckSizeMin, speckSizeMax],
          sizeOver: speckSizeOver,
          color: speckMainColor,
          alpha: soft ? 0.95 : 1,
          alphaOver: speckAlphaOver,
          glow: soft ? 0.95 : 0.15,
        });

        if (nDeep > 0) {
          fx.sprites({
            name: 'specks',
            sprite: 'mote',
            count: nDeep,
            at: sliceAt + 0.015,
            emit: sliceEmit,
            life: [lifeMin, lifeMax],
            from: { shape: 'line', from: [x0, barTop + 0.08], to: [x1, barTop + 0.18] },
            dir: -0.6,
            spread: calm ? 0.4 : 0.9 * speckDrift,
            speed: [0.4 * speckDrift, 1.15 * speckDrift],
            drag: 3.1,
            gravity: calm ? 1.3 : 3.0,
            size: [speckSizeMin * 0.95, speckSizeMax * 1.05],
            sizeOver: speckSizeOver,
            color: speckDeepColor,
            alpha: soft ? 0.88 : 1,
            alphaOver: speckAlphaOver,
            glow: soft ? 0.78 : 0.1,
          });
        }
      }
    }
  }

  // 6. Settling pole glints & subtle luminous shimmer flares twinkling along the magnetised iron bar.
  const glintAt = Math.min(DURATION - 0.5, startT + strokeSpan * 0.44);
  const glintEmit = Math.max(0.18, strokeEnd - glintAt + 0.12);
  const glintRemain = Math.max(0.16, (flat ? DURATION - 0.14 : DURATION - 0.08) - glintAt - glintEmit);
  const glintCount = Math.max(4, Math.round((8 + 6 * glow) * fx.intensity * (pixel ? 0.7 : 1) * (calm ? 0.55 : 1)));
  const glintSizeMin = (pixel ? 0.055 : soft ? 0.085 : 0.068) * Math.min(1.3, 0.75 + glow * 0.3);
  const glintSizeMax = (pixel ? 0.095 : soft ? 0.15 : 0.115) * Math.min(1.3, 0.75 + glow * 0.3);
  const glintColor: readonly Role[] = own('glints')
    ? ['primary', 'secondary']
    : soft
      ? ['core', 'primary', 'accent']
      : ['primary', 'accent'];

  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    count: glintCount,
    at: glintAt,
    emit: glintEmit,
    life: [Math.min(0.2, glintRemain * 0.65), Math.min(0.36, glintRemain)],
    from: { shape: 'line', from: [-halfLen * 0.88, BAR_Y + 0.04], to: [halfLen * 0.88, BAR_Y + 0.06] },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: [0.18 * speckDrift, 0.55 * speckDrift],
    drag: 2.8,
    gravity: calm ? -0.45 : -1.15,
    size: [glintSizeMin, glintSizeMax],
    sizeOver: flat
      ? keys([0, 0.25], [0.3, 1], [0.7, 0.55], [0.72, 0])
      : bump(0.32),
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-1.8, 1.8],
    color: glintColor,
    alpha: soft ? 0.9 : 1,
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.35),
    glow: soft ? 0.9 : 0.15,
  });

  // Audio and tactile feel: a steady sweep on each pass, a soft charge hum, and a settle sparkle.
  for (let i = 0; i < passes.length; i += 1) {
    const ps = passes[i];
    if (ps) {
      fx.sound('sweep', {
        at: ps.start,
        pitch: 0.74 + 0.16 * speed + i * 0.08,
        volume: 0.52,
      });
    }
  }
  fx.sound('charge', {
    at: startT + 0.06,
    pitch: 1.05 + 0.1 * glow,
    volume: 0.42,
  });
  fx.sound('sparkle', {
    at: Math.min(DURATION - 0.15, strokeEnd),
    pitch: 1.08,
    volume: 0.48,
  });
  fx.feel({
    at: Math.min(DURATION - 0.15, strokeEnd),
    shake: 0.05,
    zoom: 0.014,
  });
}

export default defineEffect({
  id: 'energy.lodestone-magnetising',
  title: 'Lodestone Magnetising',
  category: 'energy',
  kind: 'sweep',
  objects: ['bar', 'stone'],
  use: 'A dark lodestone strokes along a soft iron bar in one direction, shedding luminous specks that settle into an even magnetic shimmer. Use for enchanting, imbuing, charging tools or compass needles.',
  find: {
    en: [
      'lodestone magnetising', 'magnetise iron', 'lodestone stroke', 'magnetic charge',
      'iron bar enchant', 'imbue metal', 'compass needle charge', 'magnetite shimmer',
    ],
    zh: ['磁石磁化', '天然磁石', '磁化铁棒', '金属附魔', '磁场微光', '磁性充能'],
  },
  events: ['charge.release', 'pickup.powerup', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  // At barLength 3.6, stoneSize 0.62, speckDrift 1.5, shimmerSpread 0.75, glowStrength 1.8.
  extentMax: 3.4,
  elemental: true,
  source: 'lodestone-magnetising/single-touch-stroke-bar',
  params: {
    strokeCount: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of unidirectional passes the lodestone makes along the iron bar (rounded to a whole number).',
    },
    strokeSpeed: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'How briskly the lodestone sweeps across the bar; faster strokes leave a longer even shimmer hold.',
    },
    glowStrength: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Brightness of the magnetised bar sheen, dipole shimmer veil and settling glints.',
    },
    barLength: {
      default: 2.6,
      min: 1.6,
      max: 3.6,
      about: 'Length of the soft iron bar in units.',
    },
    stoneSize: {
      default: 0.48,
      min: 0.3,
      max: 0.66,
      about: 'Size of the dark faceted lodestone ore chunk in units.',
    },
    specks: {
      default: 26,
      min: 8,
      max: 60,
      about: 'How many luminous specks slide off the lodestone and settle down into the iron bar.',
    },
    speckDrift: {
      default: 0.75,
      min: 0.3,
      max: 1.5,
      about: 'How widely the sliding specks scatter and drift before settling into the iron.',
    },
    shimmerSpread: {
      default: 0.42,
      min: 0.2,
      max: 0.75,
      about: 'Vertical reach of the dipole shimmer arcs and luminous veil around the magnetised bar.',
    },
  },
  variants: {
    triplePass: {
      about: 'Three brisk unidirectional strokes that build a vivid magnetic charge with dense sliding specks and wide dipole arcs.',
      params: { strokeCount: 3, strokeSpeed: 1.45, glowStrength: 1.6, specks: 48, shimmerSpread: 0.6 },
    },
    cobalt: {
      about: 'A cool deep-blue magnetite enchantment with a tall luminous veil and slower, calmer settling.',
      colors: ['#47b8ff', '#2a45a8', '#78f0ff', '#eef9ff'],
      params: { glowStrength: 1.45, shimmerSpread: 0.62, speckDrift: 0.55 },
      speed: 0.8,
    },
    amberForge: {
      about: 'A heavy forge-tempered amber and copper magnetisation with a larger lodestone, longer bar and no wake ribbon.',
      colors: ['#ffb347', '#9c431f', '#ffe066', '#fff8e1'],
      params: { stoneSize: 0.58, barLength: 3.2, strokeSpeed: 0.75, specks: 38 },
      parts: { wake: { off: true } },
    },
    needleTouch: {
      about: 'A delicate, compact single stroke suited to magnetising a compass needle or small iron pin.',
      scale: 0.75,
      speed: 1.3,
      params: { barLength: 1.8, stoneSize: 0.3, specks: 16, shimmerSpread: 0.28, glowStrength: 1.15 },
    },
  },
  build(fx) {
    buildLodestone(fx, false);
  },
  reduced(fx) {
    buildLodestone(fx, true);
  },
});
