import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ripple } from '../../shapes/warp.ts';
import { creakRipple, pressurePlate, rivetSeam } from '../../shapes/water-deep-dive-pressure-creak.ts';

type Params =
  | 'creakStrength'
  | 'rippleReach'
  | 'plateWidth'
  | 'rivets'
  | 'rippleWidth'
  | 'stressBands'
  | 'bubbles'
  | 'flakes';

const UP = Math.PI / 2;
/** Two seconds: exact whole frames at both 15 fps (30) and 12 fps (24), so stepped themes loop without stuttering. */
const PERIOD = 2;
/** Opening grow-in duration so flat themes hand off solidly into the standing seam and stress plate. */
const OPEN = 0.24;
/** Release duration after stop(): the groan eases off and the last ripple fades out across the plate. */
const RELEASE = 0.6;

/** Solid collapse curve over the release: eases slightly inward then shuts cleanly to zero by 0.66 of the release. */
function closeOut(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e >= 0.66) return 0;
  return 1.04 * (1 - ease.in((e - 0.12) / 0.54));
}

/** Both normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const plateW = fx.p.plateWidth;
  const rivets = Math.round(fx.p.rivets);
  const bands = Math.round(fx.p.stressBands);
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Live reactive inputs: games can modulate creakStrength and rippleReach in real time via handle.set().
  const liveCreak = (): number => Math.max(0.2, Math.min(2.4, fx.input('creakStrength', fx.p.creakStrength)));
  const liveReach = (): number => Math.max(0.6, Math.min(3.15, fx.input('rippleReach', fx.p.rippleReach)));

  // One slow groan pulse per 2 s period: rises as outside sea pressure leans on the plate, eases back before the next.
  const groan = pulse(1);
  const closeScale = closeOut;
  const shrinkParticle = { size: keys([0, 1], [0.38, 0]) };

  const plateSize: [number, number] = [plateW * 1.24, plateW * 1.02];
  const seamSize: [number, number] = [plateW * 1.08, plateW * 0.56];
  const zShift = fx.rand.range(0.08, 0.14);
  const basePlateW = Math.max(0.052 * Math.sqrt(chunk), pix ? 0.075 : 0);
  const baseSeamW = Math.max(0.042 * Math.sqrt(chunk), pix ? 0.052 : 0);
  const baseRivetR = Math.max(0.096 * Math.sqrt(chunk), pix ? 0.108 : 0);

  // ---- 1. Bowed steel hull plate compression contours (`plateStress`) ----
  // Opening copy grows cleanly into the standing plate with zero flat-theme fade ghosting.
  const openGrow = (u: number): number => 0.45 + 0.55 * ease.outCubic(u);
  fx.shape(pressurePlate, {
    name: 'plateStress', loop: false, dur: OPEN, facing: 'upright', pos: [0, 0, -0.06],
    size: [(u) => plateSize[0] * openGrow(u), (u) => plateSize[1] * openGrow(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.55 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.35 + 0.4 * ease.out(u) : 0),
    p: {
      flex: (u) => (calm ? 0.16 : 0.32) * liveCreak() * ease.out(u),
      bands,
      width: basePlateW,
      phase: 0,
      wash: flat ? 0 : 0.24,
    },
  });
  fx.shape(pressurePlate, {
    name: 'plateStress', at: OPEN, facing: 'upright', pos: [0, 0, -0.06], size: plateSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.6 : 0,
    alpha: flat ? 1 : (u) => Math.min(0.95, (0.64 + 0.26 * groan(u)) * (0.74 + 0.26 * liveCreak())),
    p: {
      flex: (u) => (calm ? 0.16 : 0.24 + 0.34 * groan(u)) * liveCreak(),
      bands,
      width: (u) => basePlateW * (0.9 + 0.24 * groan(u)) * (0.82 + 0.18 * liveCreak()),
      phase: (u) => (calm ? 0.25 : groan(u)),
      wash: flat ? 0 : (u) => 0.2 + 0.18 * groan(u) * Math.min(1.5, liveCreak()),
    },
    close: flat
      ? { size: (e) => (closeScale(e) < 0.28 ? 0 : closeScale(e)), p: { width: closeScale } }
      : { size: closeScale, alpha: keys([0, 1], [0.66, 0]) },
  });

  // ---- 2. Flexing riveted steel seam (`rivetLine`) ----
  fx.shape(rivetSeam, {
    name: 'rivetLine', loop: false, dur: OPEN, facing: 'upright', pos: [0, 0, 0.04 + zShift * 0.4],
    size: [(u) => seamSize[0] * openGrow(u), (u) => seamSize[1] * openGrow(u)],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.78 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.45 + 0.55 * ease.out(u) : 0),
    p: {
      rivets,
      flex: (u) => (calm ? 0.08 : 0.18) * liveCreak() * ease.out(u),
      strain: (u) => 0.25 * u,
      width: baseSeamW,
      rivetSize: baseRivetR,
      span: 0.84,
    },
  });
  fx.shape(rivetSeam, {
    name: 'rivetLine', at: OPEN, facing: 'upright', pos: [0, 0, 0.04 + zShift * 0.4], size: seamSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.82 : 0,
    alpha: flat ? 1 : (u) => Math.min(1, 0.86 + 0.14 * groan(u)),
    p: {
      rivets,
      flex: (u) => (calm ? 0.1 : 0.14 + 0.3 * groan(u)) * liveCreak(),
      // Strain pulse sweeps outward from the central rivet twice per groan cycle, seamlessly wrapping at u = 0 and u = 1.
      strain: (u) => (calm ? 0.35 : (u * 2) % 1),
      width: (u) => baseSeamW * (0.94 + 0.16 * groan(u)),
      rivetSize: baseRivetR,
      span: 0.84,
    },
    close: flat
      ? { size: (e) => (closeScale(e) < 0.28 ? 0 : closeScale(e)), p: { width: closeScale, rivetSize: closeScale } }
      : { size: closeScale, alpha: keys([0, 1], [0.68, 0]) },
  });

  // Timed hull-strain light shares the `rivetLine` part name so turning `rivetLine` off removes its glow too.
  fx.light({
    name: 'rivetLine', color: 'primary', radius: plateW * 2.6,
    intensity: (u) => (0.5 + 0.45 * groan(u)) * (0.7 + 0.3 * liveCreak()),
    close: { alpha: keys([0, 1], [0.66, 0]) },
  });

  // ---- 3. Rolling displacement ripples (`ripples`) ----
  // Two phase-staggered 1 s displacement waves (at 0 s and 0.5 s) keep a ripple continuously crossing the steel plate
  // with zero dead gaps, and both wrap seamlessly (0 at both u = 0 and u = 1) every 2 s period.
  const waveWidthBase = 0.088 * fx.p.rippleWidth * (flat ? Math.sqrt(chunk) : 1);
  const rippleAlpha = (u: number): number => {
    if (flat) return 1;
    const env = keys([0, 0], [0.09, 0.96], [0.6, 0.72], [0.88, 0], [1, 0])(u);
    return Math.min(1, env * (0.76 + 0.24 * liveCreak()));
  };
  const rippleCrestW = (u: number): number => {
    const c = 0.75 + 0.25 * liveCreak();
    if (flat) {
      // Flat themes swell solid off the seam then thin completely to zero well before the end of the wave.
      return waveWidthBase * c * keys([0, 0], [0.08, 1.15], [0.5, 0.82], [0.85, 0], [1, 0])(u);
    }
    return waveWidthBase * c * keys([0, 0.6], [0.12, 1.12], [0.72, 0.45], [0.9, 0.12], [1, 0])(u);
  };
  const rippleRadius = (u: number): number => 0.15 + 0.71 * ease.outCubic(Math.min(1, u / 0.88));
  const rippleOval = (u: number): number => 0.44 * (1 - ease.out(Math.min(1, u / 0.85)));
  const rippleWobble = (): number => (calm ? 0 : 0.016 * Math.min(2, liveCreak()));

  // Primary repeating displacement wave (starts at t = 0 s, repeats every 1 s).
  fx.shape(creakRipple, {
    name: 'ripples', at: 0, dur: PERIOD / 2, facing: 'upright', pos: (u) => [0, 0, zShift + u * 0.55],
    size: () => liveReach(),
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.85 : 0,
    alpha: rippleAlpha,
    p: {
      radius: rippleRadius,
      width: rippleCrestW,
      echo: (u) => (calm ? 0.48 : 0.8) * keys([0, 0], [0.15, 1], [0.78, 0.42], [0.88, 0])(u),
      wobble: rippleWobble,
      oval: rippleOval,
      bloom: flat ? 0 : 0.85,
    },
    close: flat
      ? { size: keys([0, 1], [0.56, 1], [0.6, 0]), p: { width: keys([0, 1], [0.56, 0]) } }
      : { alpha: keys([0, 1], [0.64, 0]), p: { width: keys([0, 1], [0.64, 0.2]) } },
  });

  // Staggered companion displacement wave (starts at t = 0.5 s, repeats every 1 s), alternating accent/secondary lead.
  fx.shape(creakRipple, {
    name: 'ripples', at: PERIOD / 4, dur: PERIOD / 2, facing: 'upright', pos: (u) => [0, 0, zShift + u * 0.55],
    size: () => liveReach() * 1.03,
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.72 : 0,
    alpha: (u) => (flat ? 1 : rippleAlpha(u) * 0.88),
    p: {
      radius: rippleRadius,
      width: (u) => rippleCrestW(u) * 0.88,
      echo: (u) => (calm ? 0.3 : 0.55) * keys([0, 0], [0.16, 1], [0.76, 0.35], [0.86, 0])(u),
      wobble: () => rippleWobble() * 0.85,
      oval: rippleOval,
      bloom: flat ? 0 : 0.72,
    },
    close: flat
      ? { size: keys([0, 1], [0.52, 1], [0.56, 0]), p: { width: keys([0, 1], [0.52, 0]) } }
      : { alpha: keys([0, 1], [0.6, 0]) },
  });

  // Real scene-image displacement warps riding both rolling pressure waves when the host provides its scene picture.
  if (!calm) {
    for (const waveStart of [0, PERIOD / 4] as const) {
      fx.post(ripple, {
        name: 'ripples', anchored: true, at: waveStart, dur: PERIOD / 2, fallback: 'none',
        alpha: keys([0, 0], [0.1, 0.9], [0.78, 0.32], [0.9, 0], [1, 0]),
        p: {
          radius: (u) => liveReach() * (0.15 + 0.74 * ease.outCubic(Math.min(1, u / 0.88))),
          width: () => 0.3 * fx.p.rippleWidth,
          strength: () => 0.11 * Math.min(2, liveCreak()),
        },
        close: { alpha: keys([0, 1], [0.6, 0]) },
      });
    }
  }

  // Closing settle ripple: one last faint dissipation ring rolling off the rivet line as the groan dies away.
  fx.shape(creakRipple, {
    name: 'ripples', when: 'stop', dur: RELEASE * 0.72, facing: 'upright', pos: (u) => [0, 0, zShift + u * 0.45],
    size: (u) => liveReach() * 0.96 * (flat && u >= 0.95 ? 0 : 1),
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.65 : 0,
    alpha: flat ? 1 : keys([0, 0.78], [0.5, 0.42], [1, 0]),
    p: {
      radius: ramp(0.24, 0.85, ease.outCubic),
      width: flat ? ramp(waveWidthBase * 0.95, 0, ease.out) : ramp(waveWidthBase * 0.85, 0.015, ease.out),
      echo: flat ? 0 : ramp(0.55, 0),
      wobble: 0,
      oval: ramp(0.22, 0.02, ease.out),
      bloom: flat ? 0 : 0.65,
    },
  });

  // ---- 4. Pressurised micro-bubbles squeezed from the rivet seam (`bubbles`) ----
  // Buoyant negative gravity lets the game's gravity and wind options steer them naturally.
  const bubbleRate = fx.p.bubbles * fx.intensity * (0.75 + 0.25 * fx.p.creakStrength);
  const bubbleSizeOver = pix ? keys([0, 0.45], [0.14, 1], [0.76, 0.78], [1, 0]) : keys([0, 0.3], [0.14, 1], [0.8, 0.8], [1, 0.25]);
  const bubbleAlpha = pix ? undefined : fade(0.12, 0.3);
  const seamLine = { shape: 'line' as const, from: [-plateW * 0.72, 0] as const, to: [plateW * 0.72, 0] as const };

  fx.sprites({
    name: 'bubbles', loop: false, sprite: 'mote', count: Math.round(fx.p.bubbles * 0.5 * k), emit: 0.14,
    life: [0.4, 0.72], from: seamLine, depthOffset: (p) => zShift + (p.r[3] - 0.35) * plateW * 0.65,
    dir: UP, spread: calm ? 0.25 : 0.5,
    speed: calm ? [0.22, 0.48] : [0.35, 0.78], gravity: -1.6, drag: 0.75,
    size: [0.065, 0.112], sizeOver: bubbleSizeOver, alphaOver: bubbleAlpha,
    wobble: calm ? undefined : { amp: 0.08, freq: 2.2 },
    color: ['core', 'accent', 'secondary'], glow: soft ? 0.88 : 0,
  });
  fx.sprites({
    name: 'bubbles', sprite: 'mote', rate: bubbleRate, life: [0.55, 1],
    from: seamLine, depthOffset: (p) => zShift + (p.r[3] - 0.35) * plateW * 0.65,
    dir: UP, spread: calm ? 0.22 : 0.42,
    speed: calm ? [0.2, 0.45] : [0.3, 0.7], gravity: -1.65, drag: 0.7,
    size: [0.065, 0.115], sizeOver: bubbleSizeOver, alphaOver: bubbleAlpha,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.9 },
    color: ['core', 'accent', 'secondary'], glow: soft ? 0.88 : 0, close: shrinkParticle,
  });

  // ---- 5. Hull paint and scale flecks jarred loose from the flexing seam (`flakes`) ----
  // Real positive gravity sinks them slowly through the deep water; wind drifts them horizontally.
  const flakeRate = fx.p.flakes * fx.intensity * (0.75 + 0.25 * fx.p.creakStrength);
  const flakeSizeOver = pix ? keys([0, 0.6], [0.16, 1], [0.74, 0.75], [1, 0]) : fall(0.55);
  const flakeAlpha = pix ? undefined : fade(0.08, 0.35);

  fx.sprites({
    name: 'flakes', sprite: 'shard', rate: flakeRate, life: [0.5, 1],
    from: { shape: 'line', from: [-plateW * 0.7, -0.04], to: [plateW * 0.7, -0.04] },
    depthOffset: (p) => zShift + (p.r[3] - 0.35) * plateW * 0.55,
    dir: -UP, spread: calm ? 0.3 : 0.65, speed: calm ? [0.15, 0.35] : [0.25, 0.62],
    gravity: 1.55, drag: 0.9,
    size: pix ? [0.06, 0.095] : [0.07, 0.12], aspect: pix ? [1, 1.3] : [1.3, 2.2],
    rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-4, 4],
    sizeOver: flakeSizeOver, alphaOver: flakeAlpha,
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.35 : 0, close: shrinkParticle,
  });

  // ---- Audio and camera feel ----
  // Low metallic pressure groan repeating while held, plus a deep settling sigh when the pressure eases.
  const groanVol = Math.min(1, 0.45 + 0.25 * fx.p.creakStrength);
  fx.sound('heavy', { pitch: 0.52, volume: groanVol * 0.85 });
  fx.sound('charge', { loop: true, pitch: 0.42, volume: groanVol * 0.6 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.55, volume: groanVol * 0.55 });

  if (!calm) {
    fx.feel({ shake: Math.min(0.35, 0.09 * fx.p.creakStrength), zoom: Math.min(0.03, 0.012 * fx.p.creakStrength) });
    fx.feel({ when: 'stop', shake: Math.min(0.16, 0.045 * fx.p.creakStrength) });
  }
}

export default defineEffect({
  id: 'water.deep-dive-pressure-creak',
  title: 'Deep Dive Pressure Creak',
  category: 'water',
  kind: 'deform',
  objects: ['rivetLine'],
  use: 'A submerged steel hull plate groans under crushing deep-sea pressure, sending displacement ripples rolling outward from its flexing rivet line.',
  find: {
    en: ['pressure creak', 'hull groan', 'deep dive', 'submarine hull', 'rivet stress', 'pressure ripple', 'deep sea pressure', 'hull flex'],
    zh: ['深海船壳呻吟', '水压嘎吱', '船体应力波纹', '铆钉受压', '潜艇水压'],
  },
  events: ['world.quake', 'player.lowhealth', 'debuff.slow'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.0,
  // At max rippleReach (3.1) the outer ripple quad reaches 3.1 * 1.03 = 3.193 units.
  extentMax: 3.3,
  elemental: true,
  needs: ['scene-image'],
  source: 'deep-dive-pressure-creak/dive-hull-plate-creak-ripple',
  params: {
    creakStrength: {
      default: 1, min: 0.35, max: 2,
      about: 'How hard the steel hull groans and flexes under pressure: drives seam bow, ripple contrast and vibration. Also read live via handle.set("creakStrength", n).',
    },
    rippleReach: {
      default: 1.8, min: 0.9, max: 3.1,
      about: 'How far the displacement ripples roll out across the steel plate, in units. Also read live via handle.set("rippleReach", n).',
    },
    plateWidth: {
      default: 1.35, min: 0.75, max: 2.1,
      about: 'Half-width of the riveted hull seam and bowed compression plate, in units.',
    },
    rivets: {
      default: 5, min: 3, max: 7,
      about: 'Number of bolted rivet heads spaced along the flexing hull seam; rounded to a whole number.',
    },
    rippleWidth: {
      default: 1, min: 0.5, max: 1.8,
      about: 'Thickness of the rolling displacement wave crests: 0.5 for a fine hairline wave, 1.8 for a heavy swell.',
    },
    stressBands: {
      default: 3, min: 1, max: 4,
      about: 'Number of bowed compression contour bands flexing across the hull plate; rounded to a whole number.',
    },
    bubbles: {
      default: 14, min: 0, max: 36,
      about: 'Pressurised micro-bubbles squeezed out along the rivet seam per second, rising buoyantly; 0 for none.',
    },
    flakes: {
      default: 8, min: 0, max: 24,
      about: 'Antifoul paint and scale flecks jarred loose from the groaning seam per second, sinking in the deep; 0 for none.',
    },
  },
  variants: {
    abyssal: {
      about: 'Crushing trench depth: cold abyssal cyan ripples rolling far across a heavily stressed four-band plate.',
      colors: ['#26d0ce', '#0f4c75', '#8be9fd'],
      params: { creakStrength: 1.75, rippleReach: 2.6, stressBands: 4, rippleWidth: 1.4, bubbles: 24 },
      shake: 1.5, pitch: 0.75,
    },
    critical: {
      about: 'Hull breach warning: strained amber-red stress arcs pulsing fast along a tight seven-rivet seam with heavy flaking.',
      colors: ['#ff5a36', '#8f1d14', '#ffd166'],
      params: { creakStrength: 1.9, rivets: 7, rippleWidth: 1.5, flakes: 22, bubbles: 28 },
      speed: 1.4, shake: 1.8,
    },
    faint: {
      about: 'A distant quiet groan: a narrow three-rivet seam sending fine slow ripples with no loose flakes.',
      params: { creakStrength: 0.55, rippleReach: 1.2, plateWidth: 0.95, rivets: 3, rippleWidth: 0.65, bubbles: 6, flakes: 0 },
      parts: { plateStress: { opacity: 0.65 } }, speed: 0.75, volume: 0.55, shake: 0.3,
    },
    bulkhead: {
      about: 'A broad armoured bulkhead plate: wide seven-rivet seam with four bold compression contours and no rising bubbles.',
      colors: ['#6b9ac4', '#2c3e50', '#d9e8f5'],
      params: { plateWidth: 1.95, rivets: 7, stressBands: 4, rippleReach: 2.3, bubbles: 0, flakes: 14 },
    },
    clean: {
      about: 'Pure displacement ripples rolling from the flexing rivet seam with no stress contours or loose debris.',
      params: { creakStrength: 1.25, rippleReach: 2.2, rippleWidth: 1.2, bubbles: 0, flakes: 0 },
      parts: { plateStress: { off: true } },
    },
    quietSwell: {
      about: 'A broad blue-green swell rolls slowly through rising bubbles and fades to still water on release.',
      colors: ['#1499c9', '#165790', '#37d9c5', '#92e2f0'],
      params: { creakStrength: 0.4, rippleReach: 2.05, rippleWidth: 1.7, plateWidth: 1.65, bubbles: 8, flakes: 0 },
      parts: { plateStress: { off: true }, rivetLine: { off: true } },
      speed: 0.32, glow: 0.45, volume: 0.2, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
