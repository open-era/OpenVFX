import { bump, clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { coilRipple, energyCoil } from '../../shapes/energy-coil-pulse-ripple.ts';

type Params =
  | 'radius'
  | 'coilSize'
  | 'turns'
  | 'ripples'
  | 'rippleWidth'
  | 'wobble'
  | 'arcs'
  | 'sparks';

const DURATION = 0.96;
// Leave room inside the shape quad so outer harmonic crests and bloom never clip at quad edges.
const RIPPLE_R = 0.86;
const COIL_R = 0.76;

/** Smooth outward wave progress: crisp launch from the coil with even spacing across the field. */
const waveTravel = (u: number): number => 0.48 * u + 0.52 * ease.out(u);

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.radius;
  const coilR = fx.p.coilSize;
  const turns = Math.round(fx.p.turns);
  const rippleCount = calm ? Math.min(2, Math.round(fx.p.ripples)) : Math.round(fx.p.ripples);
  const widthMul = fx.p.rippleWidth;
  const wobbleMul = calm ? fx.p.wobble * 0.45 : fx.p.wobble;
  const arcCount = Math.round(fx.p.arcs) * (calm ? 0.5 : 1);
  const sparkCount = fx.p.sparks * (calm ? 0.5 : 1) * k;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // Per-play random choices so seeds visibly vary coil chirality, rotation, ripple phase, and arc paths.
  const coilDir = fx.rand.sign();
  const baseSpin = fx.rand.angle();
  const ripplePhase0 = fx.rand.angle();
  const arcBaseAngle = fx.rand.angle();
  const arcJitter: number[] = [];
  for (let i = 0; i < 8; i += 1) arcJitter.push(fx.rand.next());

  // Respect per-part single-colour recolouring on core-tinted parts so one colour always shows cleanly.
  const coilHot: Role = fx.recoloured('coil', true) ? 'accent' : 'core';
  const coreInner: Role = fx.recoloured('core', true) ? 'primary' : 'core';
  const rippleHot: Role = fx.recoloured('ripples', true) ? 'accent' : 'core';
  const arcTip: Role = fx.recoloured('arcs', true) ? 'primary' : 'core';

  // ====================================================================
  // 1. COIL: energized central spiral winding that surges and unwinds cleanly
  // ====================================================================
  const coilQuad = coilR / COIL_R;
  const coilDur = 0.78;
  const coilBaseW = (flat ? 0.095 * Math.sqrt(chunk) : 0.084) * ((3 / Math.max(2, turns)) * 0.44 + 0.56);
  const coilSizeCurve = (u: number): number => {
    if (u >= 0.94) return 0;
    if (u < 0.17) return coilQuad * (0.48 + 0.58 * ease.outBack(u / 0.17));
    if (u < 0.62) return coilQuad * (1.06 - 0.06 * ((u - 0.17) / 0.45));
    return coilQuad * (1 - ease.inCubic((u - 0.62) / 0.32));
  };
  const coilWidthCurve = (u: number): number => {
    if (u >= 0.9) return 0;
    const swell = u < 0.2 ? 0.7 + 0.45 * ease.out(u / 0.2) : 1.15 - 0.22 * Math.min(1, (u - 0.2) / 0.45);
    const tail = flat ? (u > 0.76 ? Math.max(0, 1 - (u - 0.76) / 0.14) : 1) : u > 0.68 ? Math.max(0, 1 - (u - 0.68) / 0.22) : 1;
    return coilBaseW * swell * tail;
  };
  const spinDelta = (calm ? 0.85 : 2.5) * coilDir;

  fx.shape(energyCoil, {
    name: 'coil',
    at: 0,
    dur: coilDur,
    pos: [0, 0, 0],
    facing: 'upright',
    size: coilSizeCurve,
    color: 'primary',
    color2: 'secondary',
    color3: coilHot,
    glow: soft ? 0.9 : 0,
    alpha: flat ? 1 : keys([0, 0.35], [0.1, 1], [0.7, 0.9], [0.95, 0]),
    p: {
      inner: 0.14,
      outer: COIL_R,
      turns,
      width: coilWidthCurve,
      spin: (u) => baseSpin + spinDelta * ease.out(u),
      dir: coilDir,
      surge: (u) => (u < 0.65 ? ease.out(u / 0.65) : 1 - (u - 0.65) * 0.4),
      glow: soft ? 1.0 : 0,
      solidMode: flat ? 1 : 0,
    },
  });

  // ====================================================================
  // 2. CORE: central discharge core, hot flash and point light
  // ====================================================================
  const coreDur = 0.44;
  const coreR = coilR * 0.42;
  if (flat) {
    fx.shape(disc, {
      name: 'core',
      at: 0.02,
      dur: coreDur,
      pos: [0, 0, 0.08 * k],
      facing: 'camera',
      size: (u) => coreR * keys([0, 0.35], [0.18, 1.15], [0.5, 0.75], [0.9, 0])(u),
      color: 'accent',
      color2: coreInner,
      glow: 0,
      alpha: 1,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(disc, {
      name: 'core',
      at: 0.02,
      dur: coreDur,
      pos: [0, 0, 0.08 * k],
      facing: 'camera',
      size: (u) => coreR * keys([0, 0.3], [0.16, 1.05], [0.55, 0.7], [1, 0.15])(u),
      color: 'accent',
      color2: coreInner,
      glow: 0.95,
      alpha: keys([0, 0.25], [0.14, 0.95], [0.5, 0.65], [1, 0]),
      p: { radius: 0.78, hole: -0.1, bloom: 0.9 },
    });
    fx.shape(glow, {
      name: 'core',
      at: 0.02,
      dur: coreDur * 1.15,
      pos: [0, 0, 0.1 * k],
      facing: 'camera',
      size: (u) => coilR * 1.35 * (0.45 + 0.65 * ease.out(u)),
      color: 'accent',
      color2: coreInner,
      glow: 1,
      alpha: (u) => (calm ? 0.55 : 0.85) * bump(0.22)(u),
      p: { radius: 1, power: 1.9 },
    });
  }
  fx.light({
    name: 'core',
    at: 0,
    dur: 0.62,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => (calm ? 0.9 : 1.55) * bump(0.18)(u),
    radius: R * 2.1 + 0.6,
  });

  // ====================================================================
  // 3. RIPPLES: staggered expanding harmonic pulse ripples radiating from the coil
  // ====================================================================
  const rippleQuad = R / RIPPLE_R;
  const baseRippleW = (flat ? 0.088 * Math.sqrt(chunk) : 0.072) * widthMul;
  const baseWake = (flat ? 0.15 : 0.19) * (0.55 + 0.45 * widthMul);
  const maxWobbleAmp = 0.014 * wobbleMul;
  const rippleStep = rippleCount > 1 ? 0.13 : 0;
  const flatRippleW = keys([0, 0.45], [0.12, 1], [0.74, 0.85], [0.92, 0]);
  const softRippleAlpha = keys([0, 0.18], [0.1, 0.98], [0.66, 0.78], [0.96, 0]);

  for (let i = 0; i < rippleCount; i += 1) {
    const startAt = 0.05 + i * rippleStep;
    const rippleDur = Math.min(0.54, DURATION - 0.06 - startAt);
    const weight = 1 - 0.13 * i;
    const wPeak = baseRippleW * weight;
    const wakePeak = baseWake * weight;
    // Spread primary, accent and secondary across the staggered waves so 3-colour lists show clearly in every theme.
    const leadCol: Role = i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'accent' : 'secondary';
    const wakeCol: Role = i % 3 === 2 ? 'primary' : 'secondary';
    const crestCol: Role = i === 0 ? rippleHot : i % 3 === 1 ? 'primary' : 'accent';
    const lobeCount = 10 + (i % 2) * 2;
    const phaseStart = ripplePhase0 + i * 1.15;
    const startFrac = Math.min(0.38, (coilR * 0.72) / rippleQuad);

    fx.shape(coilRipple, {
      name: 'ripples',
      at: startAt,
      dur: rippleDur,
      pos: [0, 0, (i - (rippleCount - 1) / 2) * 0.34 * k],
      facing: 'upright',
      size: rippleQuad,
      color: leadCol,
      color2: wakeCol,
      color3: crestCol,
      glow: soft ? 0.92 : 0,
      alpha: flat ? 1 : (u) => (calm ? 0.78 : 1) * weight * softRippleAlpha(u),
      p: {
        radius: (u) => startFrac + (RIPPLE_R - startFrac) * (calm ? 0.5 * u + 0.5 * ease.out(u) : waveTravel(u)),
        width: (u) => (flat ? wPeak * flatRippleW(u) : wPeak * (1 - 0.5 * u) * (u < 0.95 ? 1 : 0)),
        wake: (u) => (flat ? wakePeak * flatRippleW(u) : wakePeak * (0.45 + 0.55 * Math.sin(u * Math.PI))),
        wobble: (u) => maxWobbleAmp * (0.35 + 0.65 * Math.sin(u * Math.PI)),
        lobes: lobeCount,
        phase: (u) => phaseStart + (calm ? 1.2 : 3.6) * u * (i % 2 === 0 ? 1 : -1),
        bloom: soft ? 0.95 : 0,
        solidMode: flat ? 1 : 0,
      },
    });
  }

  // ====================================================================
  // 4. ARCS: helical discharge filaments whipping out from the coil perimeter
  // ====================================================================
  const nArcs = Math.round(arcCount);
  if (nArcs > 0) {
    const arcReach = Math.min(R * 0.92, coilR + 1.25);
    const arcW = (flat ? 0.08 * Math.sqrt(chunk) : 0.068) * (0.85 + 0.15 * widthMul);
    const arcDur = 0.42;

    for (let i = 0; i < nArcs; i += 1) {
      const jit = arcJitter[i % arcJitter.length] ?? 0.5;
      const baseA = arcBaseAngle + (i / nArcs) * TAU + (jit - 0.5) * 0.55;
      const twistDir = (i % 2 === 0 ? 1 : -1) * coilDir;
      const twistAmt = (0.35 + 0.25 * jit) * (calm ? 0.45 : 1);
      const startAt = 0.08 + (i % 3) * 0.04;
      const r0 = coilR * 0.65;
      const r1 = arcReach * (0.82 + 0.18 * jit);

      fx.ribbon({
        name: 'arcs',
        at: startAt,
        dur: arcDur,
        segments: 14,
        head: ramp(0.15, 1, ease.outCubic),
        tail: ramp(0, 0.98, ease.in),
        width: (u) => arcW * keys([0, 0.3], [0.22, 1], [0.7, 0.78], [0.94, 0])(u),
        taper: (s) => Math.sin(clamp01(s) * Math.PI) * 0.85 + 0.15,
        color: [arcTip, 'accent', 'primary'],
        alpha: flat ? 1 : keys([0, 0.6], [0.15, 1], [0.75, 0.82], [1, 0]),
        glow: soft ? 0.95 : 0,
        path: (s, u) => {
          const rad = r0 + (r1 - r0) * s;
          const kink = Math.sin(s * Math.PI * 3.5 + u * 9 + i * 1.9) * 0.11 * Math.sin(s * Math.PI) * (calm ? 0.4 : 1);
          const a = baseA + twistDir * twistAmt * s + kink;
          const z = Math.sin(s * Math.PI) * 0.52 * (i % 2 === 0 ? 1 : -1) + (i % 3 - 1) * 0.22 * s;
          return [Math.cos(a) * rad, Math.sin(a) * rad, z];
        },
      });
    }
  }

  // ====================================================================
  // 5. SPARKS: electromagnetic discharge sparks under real gravity + wind
  // ====================================================================
  if (sparkCount > 0) {
    const sparkSizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [1, 0.2]);
    const sparkAlphaOver = pix ? undefined : fade(0.08, 0.35);

    fx.sprites({
      name: 'sparks',
      at: 0.07,
      sprite: 'spark',
      count: sparkCount,
      emit: 0.09,
      life: [0.24, 0.42],
      from: { shape: 'ring', r: coilR * 0.88 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1,
      spread: 0.42,
      speed: calm ? [1.3, 2.3] : [2.1, 3.8],
      gravity: 4.4,
      drag: 3.1,
      size: [0.075, 0.12],
      aspect: [1.8, 3.0],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: [arcTip, 'accent', 'primary'],
      glow: soft ? 0.95 : 0,
    });
  }

  // ====================================================================
  // 6. MOTES: buoyant ionized field motes drifting upward from the ripple field
  // ====================================================================
  const moteCount = Math.round((calm ? 7 : 13) * k);
  const moteSizeOver = pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.85], [1, 0]) : bump(0.32);
  const moteAlphaOver = pix ? undefined : fade(0.14, 0.36);

  fx.sprites({
    name: 'motes',
    at: 0.09,
    sprite: 'mote',
    count: moteCount,
    emit: 0.16,
    life: [0.32, 0.54],
    from: { shape: 'ring', r: Math.max(coilR * 0.8, R * 0.52) },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.3,
    spread: 0.6,
    speed: calm ? [0.45, 0.85] : [0.75, 1.45],
    // Buoyant ionized motes drift upward under negative gravity (responds to io.gravity and io.wind).
    gravity: -1.15,
    drag: 2.2,
    wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
    size: [0.07, 0.125],
    sizeOver: moteSizeOver,
    alphaOver: moteAlphaOver,
    color: ['accent', 'secondary', 'primary'],
    glow: soft ? 0.88 : 0,
  });

  // ====================================================================
  // SOUNDS & FEEL
  // ====================================================================
  fx.sound('charge', { at: 0, volume: 0.35, pitch: 1.25 });
  fx.sound('zap', { at: 0.09, volume: 0.55, pitch: 1.12 });
  fx.sound('sweep', { at: 0.14, volume: 0.42, pitch: 1.18 });

  if (!calm) {
    fx.feel({ at: 0.09, shake: 0.12, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'energy.coil-pulse-ripple',
  title: 'Coil Pulse Ripple',
  category: 'energy',
  kind: 'rings',
  objects: [],
  use: 'An energized spiral coil surges and radiates harmonic pulse ripples with crackling arcs and sparks; place at an energy emitter, EMP node, gadget trigger or spell cast.',
  find: {
    en: [
      'blue coil pulse ripple',
      'coil pulse ripple',
      'coil ripple',
      'energy coil pulse',
      'spiral coil wave',
      'inductive coil ripple',
      'spark coil pulse',
      'electromagnetic pulse ripple',
      'pulse coil shockwave',
      'electric coil rings',
    ],
    zh: ['线圈脉冲波纹', '蓝色线圈波纹', '电磁线圈脉冲', '螺旋线圈扩散', '能量线圈涟漪', '感应脉冲环'],
  },
  events: ['charge.release', 'spell.cast', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  // At radius 2.7, coilSize 1.15, rippleWidth 1.75, wobble 2.0, the ripple quad (2.7 / 0.82 = 3.29) and sparks stay inside 3.5.
  extentMax: 3.5,
  elemental: true,
  params: {
    radius: {
      default: 1.9,
      min: 1.0,
      max: 2.7,
      about: 'Outer reach of the expanding pulse ripples in units; 1.9 covers a wide burst around the coil.',
    },
    coilSize: {
      default: 0.82,
      min: 0.45,
      max: 1.18,
      about: 'Radius of the central energized spiral coil winding in units.',
    },
    turns: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of spiral windings in the central energy coil; rounded to a whole number.',
    },
    ripples: {
      default: 3,
      min: 1,
      max: 4,
      about: 'Number of concentric pulse ripples emitted per discharge; rounded to a whole number.',
    },
    rippleWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'Thickness of the expanding pulse ripple rings and their trailing wakes.',
    },
    wobble: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Harmonic undulation amplitude along each expanding pulse ripple ring.',
    },
    arcs: {
      default: 4,
      min: 0,
      max: 7,
      about: 'Crackling energy arc filaments whipping out from the coil; 0 for none. Rounded to a whole number.',
    },
    sparks: {
      default: 16,
      min: 0,
      max: 32,
      about: 'Electromagnetic sparks kicked outward from the coil discharge; 0 for none.',
    },
  },
  variants: {
    cobalt: {
      about: 'A vivid electric-blue coil pulse with crisp cyan ripples, bright cobalt arcs and dense sparks.',
      colors: ['#1e90ff', '#0b3d91', '#6ef3ff'],
      params: { turns: 4, ripples: 3, arcs: 5, sparks: 22 },
    },
    overload: {
      about: 'A heavy overcharged surge with wide violet-magenta ripples, strong undulation and frantic crackling arcs.',
      colors: ['#b44dff', '#4b117a', '#ff5cc8'],
      params: { radius: 2.3, coilSize: 0.95, ripples: 4, rippleWidth: 1.45, wobble: 1.7, arcs: 6, sparks: 28 },
      volume: 1.2,
    },
    sonar: {
      about: 'A clean, slow emerald-teal harmonic ping with smooth concentric ripples and no arcing filaments or sparks.',
      colors: ['#18e0b8', '#085e54', '#9effe8'],
      speed: 0.72,
      params: { turns: 2, ripples: 4, rippleWidth: 0.75, wobble: 0.35, arcs: 0, sparks: 0 },
      parts: { arcs: { off: true }, sparks: { off: true } },
      volume: 0.7,
    },
    solar: {
      about: 'A tight golden-amber dynamo burst with thick rapid shock ripples and hot ember sparks.',
      colors: ['#ffaa22', '#8f3400', '#fff08a'],
      speed: 1.25,
      params: { radius: 1.35, coilSize: 0.6, turns: 3, ripples: 2, rippleWidth: 1.5, arcs: 3, sparks: 24 },
    },
    compact: {
      about: 'A small, fast personal coil pulse scaled for quick gadgets or single-target triggers.',
      speed: 1.2,
      params: { radius: 1.1, coilSize: 0.48, turns: 2, ripples: 2, rippleWidth: 0.85, arcs: 2, sparks: 8 },
      volume: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
