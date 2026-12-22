import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { breezeEddy, wandKnot } from '../../shapes/weather-breeze-ribbon-wands.ts';

type Params =
  | 'loopWidth'
  | 'loopHeight'
  | 'ribbonLength'
  | 'ribbonWidth'
  | 'spinRate'
  | 'ribbons'
  | 'currents'
  | 'petals'
  | 'motes'
  | 'lift';

// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so stepped themes loop cleanly without stutter.
const PERIOD = 2;
// Seconds the ribbons, eddy and lifted petals take to unwind and clear after stop().
const RELEASE = 0.6;
// Smooth entry over the opening beat so pixel and toon unfurl ribbons and wand tips together.
const ATTACK = 0.14;
// Gentle tilt of the figure-eight plane so the ribbon sweep reads as an expressive dancer's arc rather than a rigid axis.
const TILT_COS = Math.cos(0.14);
const TILT_SIN = Math.sin(0.14);

// Close curves: soft themes narrow and fade smoothly together so no hairline wire lingers; flat themes stay solid
// until they drop cleanly to zero before thinning into dotted 1-pixel hairlines or center scraps.
const CLOSE_BAND_SOFT = keys([0, 1], [0.12, 1.04], [0.66, 0]);
const CLOSE_ALPHA_SOFT = keys([0, 1], [0.18, 0.92], [0.64, 0]);
const CLOSE_BAND_FLAT = keys([0, 1], [0.12, 1.04], [0.46, 0.55], [0.56, 0]);
const CLOSE_PARTICLES = keys([0, 1], [0.32, 0]);
const CLOSE_RING_SOFT = keys([0, 1], [0.12, 1.05], [0.65, 0]);
const CLOSE_RING_FLAT = keys([0, 1], [0.1, 1.04], [0.42, 0.58], [0.52, 0]);

/** Point on the tilted figure-eight breeze path at phase angle `a`, with optional silk flutter normal to the curve. */
function figureEight(a: number, w: number, h: number, flutterAmp: number, flutterPhase: number, yShift = 0): Vec2 {
  const lx = w * Math.sin(a);
  const ly = h * Math.sin(2 * a);
  let x = lx;
  let y = ly;
  if (flutterAmp !== 0) {
    const dx = w * Math.cos(a);
    const dy = 2 * h * Math.cos(2 * a);
    const len = Math.hypot(dx, dy) || 1;
    const wave = Math.sin(flutterPhase) * flutterAmp;
    x -= (dy / len) * wave;
    y += (dx / len) * wave;
  }
  return [x * TILT_COS - y * TILT_SIN, x * TILT_SIN + y * TILT_COS + yShift];
}

/** Shared builder for full and reduced-motion versions (`calm` holds the figure-eight poised with gentle breathing). */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.loopWidth;
  const H = W * fx.p.loopHeight;
  const ribLen = fx.p.ribbonLength * TAU;
  const ribW = fx.p.ribbonWidth;
  const ribbonCount = Math.max(1, Math.min(3, Math.round(fx.p.ribbons)));
  // Whole cycles per period so the looping path closes seamlessly at u = 0 and u = 1.
  const turns = calm ? 0 : Math.round(fx.p.spinRate);
  const omega = (TAU * (turns === 0 ? 1 : turns)) / PERIOD;
  const currents = fx.p.currents;
  const lift = fx.p.lift;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Flat themes keep alpha 1 while narrowing and cut cleanly to 0 once width hits 0, so no degenerate 0-width ribbon
  // vertices linger on the last frame and no translucent grey/checkered fade ever appears.
  const closeBand = flat
    ? { size: CLOSE_BAND_FLAT, alpha: (e: number): number => (e < 0.56 ? 1 : 0) }
    : { size: CLOSE_BAND_SOFT, alpha: CLOSE_ALPHA_SOFT };

  // Seeded starting phase so different seeds begin at different points of the figure-eight dance.
  const basePhase = fx.rand.next() * TAU;

  // Colours: every drawn body paints primary, secondary, accent or core so recolouring reaches all of the effect.
  // When a part is recoloured on its own with a single colour, keep primary/secondary dominant so that colour fills it.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const silkColors: readonly Role[] = own('silkRibbon')
    ? ['secondary', 'primary', 'primary']
    : ['secondary', 'primary', 'core'];
  const currentColors: readonly Role[] = own('airCurrents')
    ? ['primary', 'secondary', 'primary']
    : ['secondary', 'accent', 'accent'];
  const petalColors: readonly Role[] = own('petals')
    ? ['primary', 'secondary']
    : ['accent', 'accent', 'primary'];
  const moteColors: readonly Role[] = own('breezeMotes')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'primary', 'accent']
      : ['primary', 'accent', 'secondary'];

  // Asymmetric silk taper: whip-fine trailing tail (s=0), lush billowing satin across the body, neat tuck into wand tip (s=1).
  const silkTaper = (q: number): number => Math.sin(Math.PI * q) ** 0.48 * (0.28 + 0.72 * q ** 0.55);
  const currentTaper = (q: number): number => Math.sin(Math.PI * q) ** 0.78 * (0.3 + 0.7 * q ** 0.5);

  // Subtle breathing multiplier when calm or stationary so the ribbons still feel alive like silk in air.
  const breathe = (u: number): number => 1 + (calm || turns === 0 ? 0.1 : 0.05) * Math.sin(u * TAU);

  // ---- 1. Ground-plane swirling breeze eddy beneath the figure-eight (echoes bowed meadow air currents).
  const eddyR = Math.max(0.78, W * 0.78);
  const eddyQuad = eddyR / 0.84;
  const eddyWidth = Math.max(0.055, (flat ? 0.068 : 0.062) * (pix ? 1.25 : 1));
  fx.shape(breezeEddy, {
    name: 'breezeRing',
    space: 'ground',
    pos: [0, -H * 0.44],
    size: eddyQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.55 : 0,
    alpha: soft ? 0.68 : 1,
    p: {
      radius: 0.84,
      width: eddyWidth,
      arcs: ribbonCount + 1,
      span: 0.54,
      inner: 0.6,
      spin: calm ? basePhase : (u) => basePhase + u * TAU * (turns === 0 ? 1 : turns),
    },
    close: flat
      ? { size: CLOSE_RING_FLAT, p: { width: (e) => 1 / Math.max(CLOSE_RING_FLAT(e), 0.4) } }
      : { size: CLOSE_RING_SOFT, alpha: CLOSE_ALPHA_SOFT },
  });

  // ---- 2. Luminous air-current wake ribbons trailing slightly behind and wider than the silk ribbons.
  const dirSign = turns < 0 ? -1 : 1;
  if (currents > 0) {
    const curW = ribW * (0.32 + 0.21 * currents) * (flat ? 0.92 : 0.98);
    const curSpan = Math.min(TAU * 0.76, ribLen * 0.96);
    const curWaveAmp = (calm ? 0.04 : 0.105) * W;
    const curFlutterCycles = calm ? 0 : 2;

    for (let i = 0; i < ribbonCount; i += 1) {
      // Trail behind the silk ribbon's wake so the figure-eight shows open breezy air and clear directional motion.
      const phaseOffset = basePhase + (i * TAU) / ribbonCount - dirSign * 0.36;
      const scaleW = 1.11 + 0.03 * (i % 2);
      const scaleH = 1.18 - 0.04 * (i % 2);
      const yLift = (i - (ribbonCount - 1) * 0.5) * 0.08 * H;
      fx.ribbon({
        name: 'airCurrents',
        path: (s, u) => {
          const headA = phaseOffset + u * TAU * turns;
          const a = headA - dirSign * (1 - s) * curSpan;
          const tailness = (1 - s) ** 1.3;
          const fPhase = (1 - s) * TAU * 1.8 - u * TAU * curFlutterCycles + i * 2.1;
          return figureEight(a, W * scaleW, H * scaleH, curWaveAmp * tailness, fPhase, yLift);
        },
        width: (u) => curW * breathe(u),
        taper: currentTaper,
        color: currentColors,
        alpha: soft ? 0.68 : 1,
        glow: soft ? 0.85 : 0.12,
        segments: 34,
        close: closeBand,
      });
    }
  }

  // ---- 3. Hero silky wind ribbons tracing the continuous looping figure-eight.
  const silkWaveAmp = (calm ? 0.035 : 0.12) * W;
  const silkFlutterCycles = calm ? 0 : 2;
  // Slightly wider on flat/pixel themes so the ribbon stays bold and readable at 96px thumbnail scale.
  const mainW = ribW * (pix ? 1.16 : flat ? 1.06 : 1);

  for (let i = 0; i < ribbonCount; i += 1) {
    const phaseOffset = basePhase + (i * TAU) / ribbonCount;
    const yOff = (i - (ribbonCount - 1) * 0.5) * 0.06 * H;
    fx.ribbon({
      name: 'silkRibbon',
      path: (s, u) => {
        const headA = phaseOffset + u * TAU * turns;
        const a = headA - dirSign * (1 - s) * ribLen;
        // Zero flutter at wand tip (s=1), gracefully undulating like satin cloth toward the trailing whip tail (s=0).
        const tailness = (1 - s) ** 1.35;
        const fPhase = (1 - s) * TAU * 2.2 - u * TAU * silkFlutterCycles + i * 1.7;
        return figureEight(a, W, H, silkWaveAmp * tailness, fPhase, yOff);
      },
      width: (u) => mainW * breathe(u),
      taper: silkTaper,
      color: silkColors,
      alpha: 1,
      glow: soft ? 0.78 : 0.1,
      segments: 38,
      close: closeBand,
    });

    // ---- 4. Luminous wand-tip star locked exactly onto each ribbon's leading head (stays on path under wind/lift).
    // wandKnot draws within radius 0.58 of its quad so its soft halo stays well inside the quad borders.
    const tipSize = Math.max(0.35, ribW * 1.48) * (flat ? 1.04 : 1.14);
    const tipPos = (u: number): Vec2 => figureEight(phaseOffset + u * TAU * turns, W, H, 0, 0, yOff);

    if (soft) {
      fx.shape(glow, {
        name: 'wandTips',
        pos: tipPos,
        size: (u) => tipSize * 1.35 * breathe(u),
        color: 'primary',
        color2: 'core',
        glow: 1,
        alpha: 0.6,
        p: { power: 1.75 },
        close: { size: CLOSE_BAND_SOFT, alpha: CLOSE_ALPHA_SOFT },
      });
    }
    fx.shape(wandKnot, {
      name: 'wandTips',
      pos: tipPos,
      size: (u) => tipSize * breathe(u),
      color: 'primary',
      color2: own('wandTips') ? 'secondary' : 'core',
      color3: 'accent',
      glow: soft ? 0.94 : 0.15,
      alpha: 1,
      p: {
        radius: 0.58,
        pinch: 0.30,
        spin: calm ? i * 0.7 : (u) => i * 0.7 + u * TAU * 2,
      },
      close: closeBand,
    });
  }

  // ---- 5. Swirling petals lifted by the breeze (real negative gravity for buoyancy; max life divides PERIOD = 2).
  const petalRate = fx.p.petals * fx.intensity;
  const particleSizeCurve = pix
    ? keys([0, 0.45], [0.14, 1], [0.76, 0.85], [1, 0])
    : keys([0, 0.25], [0.14, 1], [0.8, 0.85], [1, 0.2]);
  const particleAlphaCurve = pix ? undefined : fade(0.1, 0.28);

  if (petalRate > 0) {
    fx.sprites({
      name: 'petals',
      sprite: 'petal',
      rate: petalRate,
      life: [0.6, 1.0],
      from: { shape: 'box', w: W * 1.7, h: H * 1.05, at: [0, -H * 0.22] },
      dir: Math.PI / 2,
      spread: 1.4,
      speed: [0.35, 0.85],
      // Real upward buoyancy: Styling.gravity scales this (0 stops the lift, -1 pushes downward).
      gravity: -1.9 * lift,
      drag: 1.45,
      orbit: calm ? 0 : [omega * 0.2, omega * 0.4],
      wobble: { amp: calm ? 0.08 : 0.22, freq: calm ? 1.0 : 2.1 },
      size: pix ? [0.08, 0.125] : [0.095, 0.16],
      aspect: [1.3, 1.85],
      sizeOver: particleSizeCurve,
      alphaOver: particleAlphaCurve,
      rot: [0, TAU],
      spin: calm ? [-0.8, 0.8] : [-4.2, 4.2],
      color: petalColors,
      glow: soft ? 0.8 : 0,
      close: { size: CLOSE_PARTICLES },
    });

    // Opening wand-flick petal flourish, timed with the ribbons unfurling (at: 0.08 so frame 0 has no stray dots).
    fx.sprites({
      name: 'petals',
      loop: false,
      at: 0.08,
      sprite: 'petal',
      count: Math.max(4, Math.round(fx.p.petals * 0.42 * k)),
      emit: 0.18,
      life: [0.32, 0.52],
      from: { shape: 'box', w: W * 1.4, h: H * 0.6, at: [0, -H * 0.1] },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.55, 1.4],
      gravity: -1.5 * lift,
      drag: 1.8,
      size: pix ? [0.075, 0.11] : [0.085, 0.14],
      aspect: [1.3, 1.75],
      sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      rot: [0, TAU],
      spin: calm ? [-0.6, 0.6] : [-3.5, 3.5],
      color: petalColors,
      glow: soft ? 0.6 : 0,
    });

    // Closing gentle scatter as the wand lowers on stop().
    fx.sprites({
      name: 'petals',
      when: 'stop',
      sprite: 'petal',
      count: Math.max(3, Math.round(fx.p.petals * 0.35 * k)),
      emit: 0.12,
      life: [0.22, 0.32],
      from: { shape: 'box', w: W * 1.4, h: H * 0.65 },
      dir: Math.PI / 2,
      spread: 1.8,
      speed: [0.5, 1.3],
      gravity: -1.4 * lift,
      drag: 2.0,
      size: pix ? [0.075, 0.11] : [0.08, 0.13],
      aspect: [1.3, 1.7],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      rot: [0, TAU],
      spin: [-2.5, 2.5],
      color: petalColors,
      glow: soft ? 0.55 : 0,
    });
  }

  // ---- 6. Luminous breeze motes & air-sparks (themed 'mote' and 'spark' so Styling.shapes reaches them).
  const moteRate = fx.p.motes * fx.intensity;
  if (moteRate > 0) {
    fx.sprites({
      name: 'breezeMotes',
      sprite: 'mote',
      rate: moteRate * 0.65,
      life: [0.5, 1.0],
      from: { shape: 'box', w: W * 1.75, h: H * 1.15 },
      dir: Math.PI / 2,
      spread: 1.6,
      speed: [0.25, 0.7],
      gravity: -1.5 * lift,
      drag: 1.5,
      orbit: calm ? 0 : [omega * 0.25, omega * 0.48],
      wobble: { amp: calm ? 0.06 : 0.16, freq: calm ? 0.9 : 1.9 },
      size: [0.055, 0.092],
      sizeOver: particleSizeCurve,
      alphaOver: particleAlphaCurve,
      color: moteColors,
      glow: soft ? 0.95 : 0.1,
      close: { size: CLOSE_PARTICLES },
    });

    fx.sprites({
      name: 'breezeMotes',
      sprite: 'spark',
      rate: moteRate * 0.35,
      life: [0.4, 0.5],
      from: { shape: 'box', w: W * 1.55, h: H * 0.95 },
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.4, 1.1],
      gravity: -1.3 * lift,
      drag: 1.8,
      orbit: calm ? 0 : [omega * 0.32, omega * 0.55],
      size: [0.045, 0.072],
      aspect: pix ? 1 : [1.8, 3.0],
      sizeOver: particleSizeCurve,
      alphaOver: particleAlphaCurve,
      color: moteColors,
      glow: soft ? 1 : 0.15,
      close: { size: CLOSE_PARTICLES },
    });
  }

  // ---- 7. Gentle breathing ambient light centred on the figure-eight crossing.
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => 0.72 + 0.22 * Math.cos(u * TAU * 2),
    radius: W * 2.4 + 1.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Subtle camera feel and timed wind/ribbon sounds.
  fx.feel({ shake: 0.035, zoom: 0.015 });
  fx.sound('sweep', { volume: 0.45, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.1, volume: 0.32, pitch: 1.12 });
  fx.sound('whoosh', { loop: true, volume: 0.32, pitch: 1.08 });
  fx.sound('whoosh', { when: 'stop', volume: 0.36, pitch: 0.88 });
}

export default defineEffect({
  id: 'weather.breeze-ribbon-wands',
  title: 'Breeze Ribbon Wands',
  category: 'weather',
  kind: 'trail',
  objects: ['wandTips'],
  use: 'Silky wind ribbons sweep a continuous figure-eight breeze in the air, lifting petals and luminous air currents around a caster, dancer or meadow shrine.',
  find: {
    en: ['breeze ribbon', 'wind ribbons', 'ribbon wand', 'figure eight breeze', 'swirling petals', 'wind magic', 'air currents', 'silk wind'],
    zh: ['微风丝带', '风之丝带', '丝带法杖', '八字微风', '花瓣旋风', '风系魔法'],
  },
  events: ['buff.speed', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.5,
  // At loopWidth 2.8, loopHeight 0.9, currents 2, lift 1.8 and spinRate 3, orbiting petals and outer air currents reach ~4.9 units.
  extentMax: 5.0,
  elemental: true,
  source: 'breeze-ribbon-wands/clearing-ribbon-wand-figure-eight',
  params: {
    loopWidth: {
      default: 1.85, min: 0.9, max: 2.8,
      about: 'Horizontal half-width of the figure-eight breeze path in units.',
    },
    loopHeight: {
      default: 0.56, min: 0.32, max: 0.92,
      about: 'Vertical height of the figure-eight lobes as a share of loopWidth.',
    },
    ribbonLength: {
      default: 0.36, min: 0.18, max: 0.72,
      about: 'Length of each trailing silk ribbon as a share of the full figure-eight loop.',
    },
    ribbonWidth: {
      default: 0.29, min: 0.12, max: 0.48,
      about: 'Width of the main silk wind ribbons in units.',
    },
    spinRate: {
      default: 1, min: -2, max: 3,
      about: 'Complete figure-eight cycles swept per 2 s period; negative reverses direction, 0 holds the ribbons gently fluttering in place. Rounded to a whole number.',
    },
    ribbons: {
      default: 2, min: 1, max: 3,
      about: 'Number of intertwined silk ribbons sweeping the figure-eight; rounded to a whole number.',
    },
    currents: {
      default: 1, min: 0, max: 2,
      about: 'Strength and width of the luminous air-current wake ribbons; 0 for none.',
    },
    petals: {
      default: 16, min: 0, max: 40,
      about: 'Swirling petals lifted by the breeze per second; 0 for none.',
    },
    motes: {
      default: 14, min: 0, max: 36,
      about: 'Luminous air motes and sparkles drifting through the currents per second; 0 for none.',
    },
    lift: {
      default: 1, min: 0.35, max: 1.8,
      about: 'Upward buoyancy of the breeze lifting petals and air motes.',
    },
  },
  variants: {
    sakura: {
      about: 'A slow cherry-blossom breeze with soft pink silk ribbons and a lush flurry of swirling petals.',
      colors: ['#ff8fb8', '#d9487b', '#ffe2ee'],
      speed: 0.8,
      params: { petals: 34, loopHeight: 0.72, ribbonWidth: 0.32, lift: 1.3 },
    },
    zephyr: {
      about: 'A brisk electric-cyan triple-ribbon gale with rapid spins, broad air currents and bright motes.',
      colors: ['#4be8ff', '#1677c7', '#c2ff70'],
      params: { spinRate: 2, ribbons: 3, ribbonWidth: 0.16, ribbonLength: 0.56, currents: 1.8, motes: 28, petals: 4 },
    },
    festival: {
      about: 'A grand golden-and-crimson meadow dance with wide billowing butterfly loops and rich trailing silk.',
      colors: ['#ffbe3b', '#e04238', '#fff0a6'],
      params: { loopWidth: 2.35, loopHeight: 0.82, ribbonWidth: 0.4, ribbonLength: 0.62, petals: 28 },
    },
    whisper: {
      about: 'A quiet, minimal breeze of one slender silk ribbon with no air-current wake or ground eddy.',
      speed: 0.65,
      params: { ribbons: 1, loopWidth: 1.35, ribbonLength: 0.34, currents: 0, petals: 6, motes: 8 },
      parts: { breezeRing: { off: true } },
    },
    gale: {
      about: 'A fierce emerald counter-whirl spinning in reverse with high upward lift and dense swirling petals.',
      colors: ['#47f09a', '#158a6b', '#d9ff66'],
      params: { spinRate: -2, loopWidth: 1.45, loopHeight: 0.76, lift: 1.7, petals: 32, currents: 1.5 },
    },
    icingSwirl: {
      about: 'Thick white buttercream piped in plump overlapping figure-eight loops with a strawberry-pink swirl and a light dusting of sugar.',
      colors: ['#fff2e2', '#ffa9cb', '#ff3d86'],
      speed: 0.75,
      params: { loopWidth: 1.7, loopHeight: 0.9, ribbonWidth: 0.46, ribbonLength: 0.7, ribbons: 3, currents: 1.4, petals: 0, motes: 5, lift: 0.8 },
      parts: { silkRibbon: { size: 1.28 }, airCurrents: { size: 1.15 }, wandTips: { size: 0.8 }, breezeRing: { size: 1.15 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
