import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { fenPool, fenReeds, wispLantern } from '../../shapes/light-will-o-wisp-lure-lights.ts';

type Params =
  | 'bobHeight'
  | 'swayPeriod'
  | 'glowDim'
  | 'swayWidth'
  | 'wispSize'
  | 'reedHeight'
  | 'companions'
  | 'motes';

// Two seconds: exact whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
const RELEASE = 0.65;
const ATTACK = 0.18;

/** Clean solid collapse curve over release (0 at stop, 1 at end): swells briefly, then shuts crisply before end. */
function shutCurve(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.12 ? 1 + 0.08 * ease.out(e / 0.12) : 1.08 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.54)));
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };
}

/** Shared builder for normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const bobH = fx.p.bobHeight;
  const swayW = fx.p.swayWidth;
  const wispR = fx.p.wispSize;
  const reedH = fx.p.reedHeight;
  const dimAmt = fx.p.glowDim;
  const companions = Math.round(fx.p.companions);
  // Integer sway cycles per 2 s period so every position, ribbon and reed closes seamlessly at u = 0 and u = 1.
  const cycles = Math.max(1, Math.round(2 / fx.p.swayPeriod));
  const phase = fx.rand.next();
  const shut = shutCurve(flat);

  // Baseline hover height just above the swaying fen reed tips.
  const baseY = -0.3 + reedH * 0.58;
  const poolY = -0.78;
  const reedQuadH = reedH * 0.74;
  const reedQuadW = Math.max(1.18, reedH * 1.18);

  /**
   * Seamless bob-and-sway trajectory over layer phase u (0..1):
   * each cycle dips toward the reed tips, rises gently, lifts a hand's width higher on the second crest, then sinks back.
   */
  const wispPos = (u: number): [number, number] => {
    if (calm) {
      return [0, baseY + bobH * 0.22 * Math.sin(u * TAU)];
    }
    const a = u * TAU * cycles;
    const x = swayW * Math.sin(a);
    // Asymmetric double-crest bob: first bob modest, second lifts higher before sinking back among the stems.
    const y = baseY + bobH * (0.58 * Math.sin(a - 0.35) + 0.34 * Math.sin(2 * a - 1.1));
    return [x, y];
  };

  /** Brightness modulation 0..1: dims as the wisp sinks low among the stems, brightens at the top of each bob. */
  const wispBright = (u: number): number => {
    const [, y] = wispPos(u);
    const liftNorm = Math.max(0, Math.min(1, (y - (baseY - bobH)) / Math.max(0.15, 2 * bobH)));
    return 1 - dimAmt * (1 - liftNorm);
  };

  const shrinkParticles = { size: keys([0, 1], [0.32, 0]) };
  const moteSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.74, 0.8], [0.9, 0.45], [0.901, 0])
    : keys([0, 0.25], [0.18, 1], [0.75, 0.85], [1, 0.15]);
  const moteAlpha = flat ? fade(0, 0) : fade(0.12, 0.32);

  // ---- 1. Still fen water pool & breathing concentric reflection rings (ground plane, wide oval water mirror)
  fx.shape(fenPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, poolY],
    size: [reedQuadW * 1.18, reedQuadW * 0.56],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    p: {
      radius: 0.7,
      cycles: calm ? 1 : cycles,
      lit: wispBright,
      solid: solidFlag,
    },
    close: { size: shut, alpha: flat ? (e) => (shut(e) > 0 ? 1 : 0) : keys([0, 1], [0.66, 0]) },
  });

  // ---- 2. Swaying dusk fen reed clusters framing the water, rim-lit from above by the bobbing wisp
  fx.shape(fenReeds, {
    name: 'reeds',
    pos: [0, poolY + reedQuadH * 0.56],
    size: [reedQuadW, reedQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.14 : 0,
    p: {
      cycles: calm ? 1 : cycles,
      sway: calm ? 0.025 : 0.085,
      wispX: (u) => wispPos(u)[0] / Math.max(0.5, reedQuadH),
      lit: wispBright,
      thick: Math.sqrt(fx.look.chunk),
      solid: solidFlag,
    },
    close: { size: shut, alpha: flat ? (e) => (shut(e) > 0 ? 1 : 0) : keys([0, 1], [0.66, 0]) },
  });

  // ---- 3. Ethereal lure ribbon trailing the wisp's sinuous bobbing curve (seamless wrap around u in 0..1)
  const tailSpan = calm ? 0.08 : 0.24;
  fx.ribbon({
    name: 'tail',
    segments: 22,
    path: (s, u) => {
      const sampleU = (u - (1 - s) * tailSpan + 1) % 1;
      return wispPos(sampleU);
    },
    width: (u) => wispR * (pix ? 0.56 : 0.48) * (0.65 + 0.35 * wispBright(u)),
    taper: (s) => s * s,
    color: lightBg ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : (u) => 0.45 + 0.42 * wispBright(u),
    glow: soft ? 0.82 : 0,
    close: { size: shut, alpha: flat ? (e) => (shut(e) > 0 ? 1 : 0) : keys([0, 1], [0.66, 0]) },
  });

  // ---- 4. Main bobbing Hinkypunk will-o-wisp lantern flame
  const wispQuad = wispR / 0.38;
  fx.shape(wispLantern, {
    name: 'wisp',
    pos: wispPos,
    size: (u) => wispQuad * (0.86 + 0.16 * wispBright(u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.88 : 0,
    alpha: flat ? 1 : (u) => 0.56 + 0.44 * wispBright(u),
    p: {
      radius: 0.38,
      cycles: calm ? 1 : cycles,
      phase,
      bright: wispBright,
      solid: solidFlag,
    },
    close: { size: shut, alpha: flat ? (e) => (shut(e) > 0 ? 1 : 0) : keys([0, 1], [0.66, 0]) },
  });

  // ---- 5. Orbiting companion lure wisps (0..3), dancing gracefully around the main lantern with clean separation
  for (let i = 0; i < companions; i += 1) {
    const offset = i / Math.max(1, companions);
    const orbitR = wispR * (1.18 + 0.24 * i) + 0.34;
    const subQuad = (wispR * (0.42 - 0.04 * i)) / 0.38;
    const satPos = (u: number): [number, number] => {
      const [wx, wy] = wispPos(u);
      const a = (u * (calm ? 1 : cycles) + offset + phase) * TAU;
      const dx = orbitR * Math.cos(a);
      const dy = orbitR * 0.45 * Math.sin(a * (calm ? 1 : 2)) + 0.08;
      return [wx + dx, wy + dy];
    };
    const satBright = (u: number): number => {
      const pulse = 0.5 + 0.5 * Math.sin((u * cycles + offset) * TAU);
      return 1 - dimAmt * (1 - pulse);
    };
    fx.shape(wispLantern, {
      name: 'satellites',
      pos: satPos,
      size: (u) => subQuad * (0.84 + 0.18 * satBright(u)),
      color: i % 2 === 0 ? 'accent' : 'secondary',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.82 : 0,
      alpha: flat ? 1 : (u) => 0.52 + 0.48 * satBright(u),
      p: {
        radius: 0.38,
        cycles: calm ? 1 : cycles,
        phase: (phase + offset * 0.37) % 1,
        bright: satBright,
        solid: solidFlag,
      },
      close: { size: shut, alpha: flat ? (e) => (shut(e) > 0 ? 1 : 0) : keys([0, 1], [0.66, 0]) },
    });
  }

  // ---- 6. Buoyant marsh-gas motes & spores lifting off the reed bed (longest life 1 s divides PERIOD = 2 s)
  const moteRate = fx.p.motes * k * (calm ? 0.5 : 1) * (pix ? 0.78 : 1);
  const moteColorsA: readonly Role[] = lightBg ? ['accent', 'secondary', 'primary'] : ['core', 'accent', 'secondary'];
  const moteColorsB: readonly Role[] = lightBg ? ['secondary', 'primary'] : ['primary', 'secondary'];

  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: moteRate * 0.62,
    life: [0.6, 1],
    from: { shape: 'box', w: Math.max(1.2, swayW * 2.1), h: reedH * 0.5, at: [0, baseY - 0.15] },
    dir: Math.PI / 2,
    spread: 0.55,
    speed: [0.35, 0.9],
    gravity: -1.15,
    drag: 0.65,
    size: pix ? [0.055, 0.095] : [0.06, 0.11],
    sizeOver: moteSizeOver,
    alphaOver: moteAlpha,
    wobble: { amp: calm ? 0.04 : 0.16, freq: 1.4 },
    color: moteColorsA,
    glow: soft ? 0.9 : 0,
    close: shrinkParticles,
  });

  // Smaller flickering fen sparks rising from around the wisp's hover band (longest life 0.5 s divides PERIOD = 2 s).
  fx.sprites({
    name: 'sparks',
    sprite: 'flare',
    rate: moteRate * 0.38,
    life: [0.32, 0.5],
    from: { shape: 'box', w: Math.max(0.8, swayW * 1.6), h: Math.max(0.4, bobH * 1.1), at: [0, baseY] },
    dir: Math.PI / 2,
    spread: 0.8,
    speed: [0.4, 1.1],
    gravity: -0.75,
    drag: 1.4,
    size: pix ? [0.065, 0.11] : [0.085, 0.15],
    sizeOver: moteSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.2, 2.2],
    alphaOver: moteAlpha,
    color: moteColorsB,
    glow: soft ? 0.95 : 0,
    close: shrinkParticles,
  });

  // ---- 7. Gentle vanishing puff of drifting motes when the wisp snuffs out on stop()
  fx.sprites({
    name: 'motes',
    when: 'stop',
    sprite: 'mote',
    count: fx.p.motes * 0.65 * k,
    emit: 0.12,
    life: [0.22, 0.34],
    from: { shape: 'disc', r: wispR * 0.9, at: [0, baseY] },
    dir: Math.PI / 2,
    spread: 1.3,
    speed: [0.7, 1.8],
    gravity: -1.3,
    drag: 1.8,
    size: pix ? [0.06, 0.095] : [0.065, 0.11],
    sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.4),
    color: moteColorsA,
    glow: soft ? 0.9 : 0,
  });

  // ---- 8. Bobbing marsh point light
  fx.light({
    name: 'light',
    pos: [0, baseY],
    color: 'primary',
    intensity: (u) => 0.45 + 0.95 * wispBright(u),
    radius: Math.max(2.2, wispR * 4.8),
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // Ethereal looping fen hum, subtle opening sparkle, and quiet snuff-out whoosh on stop.
  fx.sound('portal', { loop: true, volume: 0.4, pitch: 1.38 });
  fx.sound('sparkle', { loop: false, at: 0.06, volume: 0.48, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.will-o-wisp-lure-lights',
  title: 'Will-o-Wisp Lure Lights',
  category: 'light',
  kind: 'glow',
  objects: ['reeds'],
  use: 'A ghostly marsh lure light hovers and bobs over dusk reeds or swamp water to guide or tempt the player; play over the water surface and stop it when the wisp vanishes.',
  find: {
    en: [
      'will o wisp',
      'will-o-wisp',
      'lure light',
      'marsh light',
      'hinkypunk',
      'fen wisp',
      'swamp lantern',
      'ghost light',
      'bog fire',
    ],
    zh: ['鬼火', '沼泽诱光', '磷火', '芦苇灯火', '精灵浮灯', '湿地微光'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.45,
  center: [0, 0.15],
  // At bobHeight 1.05, swayWidth 1.25, wispSize 0.88, reedHeight 1.55, companions 3, motes 40,
  // orbiting wisps reach x ~3.3 and rising buoyant motes climb to y ~3.8.
  extentMax: 4.35,
  elemental: true,
  source: 'will-o-wisp-lure-lights/hinkypunk-bob-over-reeds',
  params: {
    bobHeight: {
      default: 0.52,
      min: 0.15,
      max: 1.05,
      about: 'How high each bob lifts the will-o-wisp above the reed tips, in units.',
    },
    swayPeriod: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'Sway rhythm across the 2 s loop: 0.5 gives four brisk bobs per loop, 1 two bobs, 2 one slow drift.',
    },
    glowDim: {
      default: 0.42,
      min: 0.05,
      max: 0.85,
      about: 'How deeply the wisp dims as it sinks low toward the reeds before brightening at the crest of each bob.',
    },
    swayWidth: {
      default: 0.58,
      min: 0.15,
      max: 1.25,
      about: 'Side-to-side horizontal drift of the hovering wisp over the fen water, in units.',
    },
    wispSize: {
      default: 0.52,
      min: 0.28,
      max: 0.88,
      about: 'Size of the main bobbing marsh-gas flame orb, in units.',
    },
    reedHeight: {
      default: 0.95,
      min: 0.45,
      max: 1.55,
      about: 'Height and spread of the swaying fen reed bed and water pool beneath the wisp, in units.',
    },
    companions: {
      default: 2,
      min: 0,
      max: 3,
      about: 'Smaller companion lure wisps orbiting around the main flame; rounded to a whole number, 0 for none.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 40,
      about: 'Buoyant marsh-gas spores and sparks rising per second; 0 for none.',
    },
  },
  variants: {
    corpseCandle: {
      about: 'A solitary pale-teal marsh lantern drifting lazily over tall reeds with deep dimming and no companions.',
      colors: ['#8ef7ff', '#1b4f61', '#baffea'],
      params: { swayPeriod: 2, bobHeight: 0.85, glowDim: 0.78, companions: 0, reedHeight: 1.35, motes: 10 },
    },
    bogFire: {
      about: 'A lively amber marsh-fire cluster: three briskly bobbing companions over wide ripples and thick rising embers.',
      colors: ['#ffae38', '#7d2a12', '#ffe066'],
      params: { swayPeriod: 0.5, bobHeight: 0.72, swayWidth: 1.05, companions: 3, motes: 36, wispSize: 0.68 },
    },
    phantomLure: {
      about: 'An eerie violet-cyan lure light weaving widely in open air with a bold trail and no reed bed.',
      colors: ['#d47aff', '#3e1a66', '#6cf2ff'],
      params: { swayWidth: 1.2, bobHeight: 0.75, wispSize: 0.64, companions: 2 },
      parts: { reeds: { off: true } },
    },
    quietFen: {
      about: 'A hushed dusk wisp hovering low among short reeds with steady brightness, narrow drift and sparse spores.',
      speed: 0.7,
      params: { bobHeight: 0.22, swayWidth: 0.24, swayPeriod: 2, glowDim: 0.12, wispSize: 0.36, reedHeight: 0.65, companions: 1, motes: 6 },
      volume: 0.6,
    },
    marshSwarm: {
      about: 'A vivid emerald fen swarm: oversized dancing flame orb with three orbiting twins and dense rising spores.',
      colors: ['#66ff9e', '#145940', '#b8ff52'],
      params: { wispSize: 0.82, companions: 3, motes: 38, bobHeight: 0.88, swayWidth: 0.95 },
    },
    gentleGhost: {
      about: 'A pale spectral ghost-light drifting slowly and gently bobbing in place over bare ground with a soft steady glow.',
      colors: ['#e6f4ff', '#9cc2e6', '#ffffff'],
      speed: 0.7,
      params: { bobHeight: 0.5, swayPeriod: 2, glowDim: 0.08, swayWidth: 0.22, wispSize: 0.66, reedHeight: 0.72, companions: 0, motes: 8 },
      parts: { reeds: { off: true } },
      volume: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
