import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { syrupPool, syrupSpoon } from '../../shapes/liquid-syrup-tendril-reach.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'stirRate'
  | 'poolDepth'
  | 'glossLevel'
  | 'poolRadius'
  | 'tendrilReach'
  | 'tendrilCount'
  | 'spoonTap'
  | 'droplets';

// Two seconds: exact whole frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops close cleanly.
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.65;
const POOL_RIM_UV = 0.76;

/** Clean closing shrink curve reaching 0 before RELEASE ends, avoiding flat-theme ghosts. */
function closePool(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
    const t = clamp01((e - 0.12) / 0.66);
    const v = 1.05 * (1 - ease.in(t));
    return flat && v < 0.18 ? 0 : v;
  };
}

/** Shared builder for both normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rate = Math.round(fx.p.stirRate);
  const depth = fx.p.poolDepth;
  const gloss = fx.p.glossLevel;
  const R = fx.p.poolRadius;
  const reach = fx.p.tendrilReach;
  const tendrils = Math.round(fx.p.tendrilCount);
  const tapAmp = calm ? 0 : fx.p.spoonTap;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;

  const fanJitter = (fx.rand.next() - 0.5) * 0.55;
  const poolQuad = R / POOL_RIM_UV;
  const cycles = calm ? 0 : rate;
  const introPhase = (u: number): number => (u - 1) * cycles * (OPEN / PERIOD);
  const introAlpha = flat ? 1 : fade(0.18, 0);

  const poolClose = closePool(flat);
  const softCloseAlpha = keys([0, 1], [0.54, 1], [0.78, 0]);
  const poolCloseSpec = flat ? { size: poolClose } : { size: poolClose, alpha: softCloseAlpha };

  // Spoon lifts/closes cleanly ahead of the shrinking pool so it never floats detached in midair!
  const spoonCloseSize = (e: number): number => {
    const t = clamp01(e / 0.42);
    const v = 1 - ease.in(t);
    return flat && v < 0.2 ? 0 : v;
  };
  const spoonCloseSpec = flat ? { size: spoonCloseSize } : { size: spoonCloseSize, alpha: keys([0, 1], [0.22, 1], [0.42, 0]) };

  const ribbonCloseSize = (e: number): number => {
    const t = clamp01(e / 0.36);
    const v = 1 - ease.in(t);
    return flat && v < 0.26 ? 0 : v;
  };
  // Drop ribbon alpha to 0 once size hits 0 so ribbonLayer emits zero vertices cleanly on release.
  const ribbonCloseAlpha = (e: number): number => (e < 0.36 ? (flat ? 1 : 1 - e / 0.36) : 0);
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };
  const dropSizeOver = pix
    ? keys([0, 0.45], [0.2, 1], [0.74, 0.75], [1, 0])
    : flat
      ? keys([0, 0.35], [0.2, 1], [0.74, 0.55], [0.75, 0])
      : keys([0, 0.25], [0.18, 1], [1, 0.2]);
  const dropAlphaOver = flat ? undefined : fade(0.08, 0.32);

  // Tap point on the upper-right rim where the wooden kitchen spoon taps the syrup!
  const tapX = R * 0.54;
  const tapY = R * 0.42;
  const spoonQuad = R * 0.90;
  const spoonBasePos: Vec2 = [tapX + 0.30 * spoonQuad, tapY + 0.26 * spoonQuad];

  // =========================================================================
  // 1. OPENING (loop: false, 0..OPEN): glossy pool swells open, spoon dips to rim
  // =========================================================================

  fx.shape(syrupPool, {
    name: 'pool', loop: false, dur: OPEN,
    size: (u) => poolQuad * (0.22 + 0.78 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.24 : 0, alpha: introAlpha,
    p: { radius: POOL_RIM_UV, depth, gloss, cycles: 0, phase: introPhase, lightBg },
  });

  fx.shape(syrupSpoon, {
    name: 'spoon', loop: false, dur: OPEN,
    pos: (u) => {
      const s = 0.25 + 0.75 * ease.outCubic(u);
      return [spoonBasePos[0] * s, spoonBasePos[1] * s];
    },
    size: (u) => spoonQuad * (0.25 + 0.75 * ease.outCubic(u)),
    rot: (u) => 0.16 * (1 - ease.outCubic(u)),
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.15 : 0, alpha: introAlpha,
    p: { gloss, tap: (u) => ease.in(u) },
  });

  if (fx.p.droplets > 0) {
    fx.sprites({
      name: 'droplets', loop: false, sprite: 'mote', count: (fx.p.droplets / 14) * 8 * k, emit: 0.14, life: [0.28, 0.44],
      from: { shape: 'disc', r: R * 0.22, at: [tapX, tapY] }, dir: Math.PI / 2, spread: 1.5,
      speed: [1.0 * R, 2.0 * R], gravity: 4.8, drag: 0.9,
      size: [0.055 * Math.sqrt(R), 0.092 * Math.sqrt(R)], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.75,
    });
  }

  fx.light({
    name: 'light', loop: false, dur: OPEN, color: 'accent',
    intensity: ramp(0.15, 0.7 * Math.min(gloss, 1.5), ease.out), radius: R * 2.4,
  });

  // =========================================================================
  // 2. HELD STATE (at: OPEN, seamless 2 s loop)
  // =========================================================================

  fx.shape(syrupPool, {
    name: 'pool', at: OPEN, size: poolQuad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.24 : 0,
    p: { radius: POOL_RIM_UV, depth, gloss, cycles, phase: 0, lightBg },
    close: poolCloseSpec,
  });

  // Lush, gooey glossy syrup tendrils stretching outward from the pool rim with bulbous honey-drop tips!
  const spoonAngle = Math.atan2(tapY, tapX);
  for (let i = 0; i < tendrils; i += 1) {
    // Fan tendrils gracefully around the open 260 deg of the pool rim away from the spoon handle.
    const frac = tendrils > 1 ? i / (tendrils - 1) - 0.5 : 0;
    const slotAngle = spoonAngle + Math.PI + frac * (TAU * 0.68) + fanJitter + (fx.rand.next() - 0.5) * 0.24;
    const phaseOff = (i / tendrils) * TAU + fanJitter;
    const lenMax = R * (0.38 + 0.54 * reach);
    const makeTendril = (s: number, u: number): Vec2 => {
      const ph = calm ? 0 : u * TAU * Math.min(rate, 2) + phaseOff;
      const pulseLen = 0.78 + 0.22 * Math.sin(ph);
      const sway = (calm ? 0.10 : 0.30 * Math.sin(ph + s * 1.45)) * s * s;
      const a = slotAngle + sway;
      const dist = R * 0.66 + s * lenMax * pulseLen;
      return [Math.cos(a) * dist, Math.sin(a) * dist];
    };
    const tendrilW = R * (0.24 + 0.05 * depth);
    // Thick melted anchor inside the pool rim, slender viscous neck, swelling into a rounded syrup bead at the tip!
    const syrupTaper = (s: number): number => {
      const tipKnob = 0.42 * Math.exp(-(((s - 0.86) / 0.12) ** 2));
      const body = (1 - 0.68 * s) * Math.sin(Math.min(1, s * 1.03) * Math.PI * 0.96) ** 0.35;
      return Math.max(0, body + tipKnob) * (s > 0.96 ? (1 - s) / 0.04 : 1);
    };
    fx.ribbon({
      name: 'tendrils', at: OPEN, dur: PERIOD, path: makeTendril,
      width: tendrilW,
      taper: syrupTaper,
      color: i % 2 === 0 ? ['accent', 'accent', 'core'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.92, glow: soft ? 0.5 : 0, segments: 20,
      close: { size: ribbonCloseSize, alpha: ribbonCloseAlpha },
    });
  }

  // Concentric viscous ripples spreading outward from the rim-tap point every stir beat!
  const rippleDur = PERIOD / Math.max(1, rate);
  if (calm) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples', at: OPEN, pos: [tapX * 0.45, tapY * 0.45], size: R * 0.92,
        color: 'accent', color2: 'core', glow: 0,
        p: { radius: 0.68, width: 0.06 * chunk }, close: poolCloseSpec,
      });
    } else {
      fx.shape(ring, {
        name: 'ripples', at: OPEN, pos: [tapX * 0.45, tapY * 0.45], size: R * 0.92,
        color: 'accent', color2: 'core', glow: 0.65, alpha: 0.55,
        p: { radius: 0.68, width: 0.06, bloom: 0.65 }, close: poolCloseSpec,
      });
    }
  } else if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', at: OPEN, dur: rippleDur, pos: [tapX * 0.45, tapY * 0.45], size: R * 0.96,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.18, 0.88, ease.out), width: keys([0, 0.08 * chunk], [0.68, 0.03 * chunk], [0.85, 0]) },
      close: poolCloseSpec,
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', at: OPEN, dur: rippleDur, pos: [tapX * 0.45, tapY * 0.45], size: R * 0.96,
      color: 'accent', color2: 'core', glow: 0.75, alpha: keys([0, 0], [0.14, 0.72], [0.90, 0]),
      p: { radius: ramp(0.18, 0.88, ease.out), width: ramp(0.095, 0.022, ease.out), bloom: 0.75 },
      close: poolCloseSpec,
    });
  }

  // Wooden kitchen spoon gently tapping the syrup pool rim in rhythm with stirRate!
  const tapWave = (u: number): number => 0.5 - 0.5 * Math.cos(u * TAU * cycles);
  fx.shape(syrupSpoon, {
    name: 'spoon', at: OPEN,
    pos: (u) => {
      const dip = tapWave(u) * 0.115 * R * tapAmp;
      return [spoonBasePos[0] - dip, spoonBasePos[1] - dip * 0.85];
    },
    size: spoonQuad,
    rot: (u) => -0.17 * tapAmp * tapWave(u),
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.15 : 0,
    p: { gloss, tap: tapWave },
    close: spoonCloseSpec,
  });

  // Glossy syrup droplets splashing off the rim tap (real positive gravity) & warm lamp shimmer motes (buoyant negative gravity).
  if (fx.p.droplets > 0) {
    const dropRate = fx.p.droplets * fx.intensity;
    fx.sprites({
      name: 'droplets', at: OPEN, sprite: 'mote', rate: dropRate * 0.65, life: [0.34, 0.5],
      from: { shape: 'disc', r: R * 0.25, at: [tapX, tapY] },
      dir: Math.PI / 2, spread: calm ? 0.5 : 1.5, speed: [0.95 * R, 1.9 * R], gravity: 4.9, drag: 0.75,
      size: [0.056 * Math.sqrt(R), 0.098 * Math.sqrt(R)], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.8, close: shrinkSprites,
    });
    fx.sprites({
      name: 'droplets', at: OPEN, sprite: 'spark', rate: dropRate * 0.35, life: [0.65, 1.0],
      from: { shape: 'disc', r: R * 0.85 },
      dir: Math.PI / 2, spread: calm ? 0.2 : 0.7, speed: [0.22 * R, 0.55 * R], gravity: -0.95, drag: 0.4,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.2 },
      size: [0.048 * Math.sqrt(R), 0.085 * Math.sqrt(R)], aspect: [1.1, 1.7],
      sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.85, close: shrinkSprites,
    });
  }

  fx.light({
    name: 'light', at: OPEN, color: 'accent',
    intensity: (u) => (0.58 + (calm ? 0 : 0.22 * Math.sin(u * TAU * cycles))) * Math.min(gloss, 1.5),
    radius: R * 2.5, close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  // =========================================================================
  // 3. ENDING (when: 'stop', 0..RELEASE): closing ripple & last syrup splash
  // =========================================================================

  if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', when: 'stop', dur: RELEASE * 0.8, size: R * 1.05,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.32, 0.86, ease.outCubic), width: keys([0, 0.08 * chunk], [0.65, 0.03 * chunk], [0.82, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', when: 'stop', dur: RELEASE * 0.8, size: R * 1.05,
      color: 'accent', color2: 'core', glow: 0.75, alpha: keys([0, 0.7], [0.75, 0.2], [1, 0]),
      p: { radius: ramp(0.32, 0.86, ease.outCubic), width: ramp(0.09, 0.02, ease.out), bloom: 0.75 },
    });
  }

  if (fx.p.droplets > 0) {
    fx.sprites({
      name: 'droplets', when: 'stop', sprite: 'mote', count: (fx.p.droplets / 14) * 6 * k, emit: 0.08, life: [0.22, 0.34],
      from: { shape: 'disc', r: R * 0.45 }, dir: Math.PI / 2, spread: 1.5,
      speed: [0.9 * R, 1.8 * R], gravity: 4.9, drag: 0.8,
      size: [0.055 * Math.sqrt(R), 0.09 * Math.sqrt(R)],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]), alphaOver: flat ? undefined : fade(0.05, 0),
      color: ['core', 'accent'], glow: 0.8,
    });
  }

  fx.feel({ at: 0, shake: 0.04, zoom: 0.012 });
  fx.sound('pop', { at: 0.04, volume: 0.42, pitch: 0.92 });
  fx.sound('rain', { loop: true, volume: 0.28, pitch: 0.85 });
  fx.sound('pop', { when: 'stop', volume: 0.4, pitch: 0.78 });
}

export default defineEffect({
  id: 'liquid.syrup-tendril-reach',
  title: 'Syrup Tendril Reach',
  category: 'liquid',
  kind: 'liquid',
  objects: ['spoon'],
  source: 'syrup-tendril-reach/mirewend-pool-stir',
  use: 'A round glossy pool of syrup ripples from a tapping wooden spoon while viscous syrup tendrils stretch and sway from its rim; place on a kitchen bench, glade or sticky trap and stop when cleared.',
  find: {
    en: ['syrup pool', 'syrup tendril', 'honey pool', 'sticky puddle', 'spoon stir', 'viscous liquid', 'amber syrup', 'glossy ooze'],
    zh: ['糖浆触须', '蜂蜜池', '粘稠液体', '木勺搅拌', '琥珀糖浆', '波纹光泽'],
  },
  events: ['debuff.slow', 'slide', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  center: [0.08, 0.08],
  extentMax: 4.5,
  elemental: true,
  params: {
    stirRate: {
      default: 2, min: 1, max: 4,
      about: 'Rim-tap ripples and stir pulses per 2 s loop; rounded to a whole number so the loop has no jump.',
    },
    poolDepth: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Richness and depth shading of the thick syrup pool from pale glaze to dark treacle.',
    },
    glossLevel: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Brightness and wobble prominence of the reflected kitchen lamp sliding across the syrup gloss.',
    },
    poolRadius: {
      default: 1.25, min: 0.7, max: 1.95,
      about: 'Radius of the round glossy syrup pool in units; 1.25 suits a kitchen basin or tabletop pool.',
    },
    tendrilReach: {
      default: 1.0, min: 0.4, max: 1.75,
      about: 'How far the glossy syrup tendrils stretch and sway outward from the stirring pool rim.',
    },
    tendrilCount: {
      default: 3, min: 2, max: 5,
      about: 'Number of reaching syrup strands curling around the pool rim; rounded to a whole number.',
    },
    spoonTap: {
      default: 1.0, min: 0.25, max: 2.0,
      about: 'Amplitude of the wooden kitchen spoon tapping the syrup rim on each stir beat.',
    },
    droplets: {
      default: 14, min: 0, max: 34,
      about: 'Glossy syrup beads splashing from the rim tap and warm shimmer motes per second; 0 for none.',
    },
  },
  variants: {
    amberHoney: {
      about: 'Warm golden kitchen honey stirred gently with a deep translucent pool, wobbling lamp glow and long strands.',
      colors: ['#ffb833', '#7a3b14', '#ffe066'],
      speed: 0.8,
      params: { poolDepth: 1.45, glossLevel: 1.7, tendrilReach: 1.45, stirRate: 1, droplets: 12 },
    },
    darkTreacle: {
      about: 'Heavy dark mahogany molasses pooling deep with five thick curling tendrils and brisk rim taps.',
      colors: ['#9e471b', '#38190d', '#ff8c42'],
      params: { poolDepth: 2.0, tendrilCount: 5, tendrilReach: 1.35, stirRate: 3, spoonTap: 1.7 },
    },
    berryGlaze: {
      about: 'Vivid ruby-magenta fruit syrup bubbling quickly with high-gloss sheen, rapid ripples and lively droplets.',
      colors: ['#e8296f', '#6b1847', '#ff99cc'],
      speed: 1.25,
      params: { stirRate: 4, glossLevel: 1.85, droplets: 30, tendrilCount: 4 },
    },
    mintJelly: {
      about: 'Cool translucent emerald-mint glaze in a compact saucer pool with gentle ripples and zero droplets.',
      colors: ['#2ee6a6', '#1c5e52', '#a3ffdf'],
      params: { poolRadius: 0.85, poolDepth: 0.5, stirRate: 1, droplets: 0 },
    },
    stillBasin: {
      about: 'Quiet gleaming amber basin with the wooden kitchen spoon removed, leaving only the rippling pool and strands.',
      colors: ['#f59e0b', '#78350f', '#fde047'],
      params: { stirRate: 1, glossLevel: 1.6, tendrilReach: 1.2, droplets: 8 },
      parts: { spoon: { off: true } },
    },
    crimsonWaves: {
      about: 'Thick deep crimson syrup swells in broad slow rolling waves across a wide pool with only two short tendrils.',
      colors: ['#e01414', '#6b0b0f', '#ff6b4d'],
      speed: 0.7,
      params: { poolRadius: 1.8, poolDepth: 1.9, glossLevel: 1.2, tendrilReach: 0.4, tendrilCount: 2, stirRate: 1, spoonTap: 1.6, droplets: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
