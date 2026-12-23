import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { driftReticle, horizonLevel, parallaxEdge, strideWarp, viewfinderFrame } from '../../shapes/screen-handheld-wobble-shake.ts';

type Params =
  | 'amplitude'
  | 'frequency'
  | 'damping'
  | 'axis'
  | 'pivot'
  | 'overshoot'
  | 'noise'
  | 'repeat'
  | 'stepDip'
  | 'horizonTilt'
  | 'frameSize'
  | 'edgeParallax'
  | 'reticleLag'
  | 'dust';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Seconds the viewfinder takes to settle onto the camera lens on start. */
const OPEN = 0.28;
/** Seconds the handheld sway takes to settle back to level and retract on stop(). */
const RELEASE = 0.48;
/** Share of the release at which standing layers finish retracting cleanly to zero. */
const GONE = 0.72;

/** Smooth retract curve over the release: settles steadily to zero with no pop. */
function settleOut(e: number): number {
  const x = Math.min(1, e / GONE);
  return 1 - ease.inOut(x);
}

/** Wraps any real number smoothly into [0, 1) so lagged curves stay periodic across loop seams. */
function wrap01(v: number): number {
  return ((v % 1) + 1) % 1;
}

/** Shared builder for full handheld stride/jolt motion and reduced-motion stillness (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const cycles = Math.max(1, Math.round(fx.p.frequency * PERIOD));
  const beats = Math.max(1, Math.round(fx.p.repeat));
  const amp = (calm ? 0.12 : 1) * fx.p.amplitude;
  const dip = (calm ? 0.12 : 1) * fx.p.stepDip;
  const tiltMax = calm ? 0 : fx.p.horizonTilt;
  const damp = fx.p.damping;
  const axis = fx.p.axis;
  const pivot = (calm ? 0.12 : 1) * fx.p.pivot;
  const over = calm ? 0 : fx.p.overshoot;
  const jitter = (calm ? 0.1 : 1) * fx.p.noise;
  const frameR = fx.p.frameSize;
  const edgeW = fx.p.edgeParallax;
  const retScale = fx.p.reticleLag;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;
  const chunk = fx.look.chunk;

  // Seeded periodic harmonic phases for organic micro-tremor and gust-rock noise.
  const nP1 = fx.rand.angle();
  const nP2 = fx.rand.angle();
  const nP3 = fx.rand.angle();
  const f1 = cycles * 2 + 1;
  const f2 = cycles * 3 + 2;
  const f3 = cycles * 5 + 3;

  const ca = Math.cos(axis);
  const sa = Math.sin(axis);
  const yNorm = 0.16 + 0.16 * Math.abs(sa);
  const edgeLimit = 1.15 * (1 - edgeW * 0.45);
  const softShift = (v: number): number => Math.tanh(v / edgeLimit) * edgeLimit;
  const warpShift = (v: number): number => Math.max(-1.8, Math.min(1.8, v));

  // Periodic impulse envelope driven by `damping` and `repeat`:
  // 1 everywhere when damping=0; fast strike with exponential decay and clean seam wrap when damping>0.
  const env = (u: number): number => {
    if (damp <= 0) return 1;
    const p = wrap01(u * beats);
    const att = ease.outCubic(Math.min(1, p / 0.07));
    const tail = 1 - Math.pow(Math.max(0, (p - 0.84) / 0.16), 2);
    const pulse = att * tail * Math.exp(-damp * 4.6 * p);
    return (1 - damp) + damp * pulse;
  };

  // Seeded multi-harmonic tremor functions (integer multiples of TAU keep every loop seamless).
  const noiseX = (u: number): number =>
    jitter <= 0
      ? 0
      : jitter *
        (0.52 * Math.sin(u * TAU * f1 + nP1) +
          0.31 * Math.sin(u * TAU * f2 + nP2) +
          0.17 * Math.sin(u * TAU * f3 + nP3)) *
        env(u);
  const noiseY = (u: number): number =>
    jitter <= 0
      ? 0
      : jitter *
        (0.52 * Math.cos(u * TAU * f1 + nP2) +
          0.31 * Math.sin(u * TAU * (f2 + 1) + nP3) +
          0.17 * Math.cos(u * TAU * f3 + nP1)) *
        env(u);
  const noiseT = (u: number): number =>
    jitter <= 0
      ? 0
      : jitter *
        (0.6 * Math.sin(u * TAU * (cycles * 3 + 1) + nP3) +
          0.4 * Math.cos(u * TAU * (cycles * 4 + 3) + nP1)) *
        env(u);

  // Primary oscillation along `axis`, with optional spring overshoot harmonics and damping decay.
  const primaryWave = (u: number): number => {
    const w = u * TAU * cycles;
    const base = Math.sin(w);
    const kick = over > 0 ? over * (0.42 * Math.sin(w * 2) - 0.2 * Math.sin(w * 3)) : 0;
    return (base + kick) * env(u);
  };

  // Horizon roll combines explicit tilt, spring overshoot ring, pivot lever-arm swing, and tremor noise.
  const swayTilt = (u: number): number => {
    const w = u * TAU * cycles;
    const baseTilt = tiltMax * Math.sin(w - 0.35);
    const overTilt = over > 0 ? (tiltMax + 0.03) * 0.34 * over * Math.sin(w * 2 - 0.35) : 0;
    const pivotTilt = pivot * 0.055 * Math.sin(w);
    return (baseTilt + overTilt + pivotTilt) * env(u) + 0.045 * noiseT(u);
  };

  // Jolt motion in local axis coordinates rotated by `axis`, plus pendulum arc from `pivot` and organic `noise`.
  const rawX = (u: number): number => amp * primaryWave(u) + (0.18 * amp + 0.08) * noiseX(u);
  const rawY = (u: number): number => {
    const bw = u * TAU * beats * 2;
    const dipBeat = -dip * (0.5 - 0.5 * Math.cos(bw)) * (1 + 0.24 * over * Math.sin(bw)) * env(u);
    return dipBeat + (0.16 * amp + 0.06) * noiseY(u);
  };

  const swayX = (u: number): number => {
    const th = swayTilt(u);
    const arcX = pivot * Math.sin(th) * 1.15;
    return rawX(u) * ca - rawY(u) * sa + arcX;
  };
  const swayY = (u: number): number => {
    const th = swayTilt(u);
    const arcY = -pivot * (1 - Math.cos(th)) * 1.15;
    return rawX(u) * sa + rawY(u) * ca + arcY;
  };

  // Elastic zoom punch on the viewfinder frame during spring recoil / camera snap overshoot.
  const recoilScale = (u: number): number => (over > 0 ? 1 + over * 0.055 * Math.sin(u * TAU * cycles * 2) * env(u) : 1);

  // Reticle lags behind the camera housing, tracing a soft damped pendulum framed inside the brackets.
  const lagPhase = ((0.08 * retScale) / Math.max(1, cycles * 0.5)) * (1 + 0.35 * over);
  const retGain = (0.65 + 0.35 * retScale) * (1 + 0.08 * over);
  const retBound = frameR * 0.42;
  const capRet = (v: number): number => Math.tanh(v / retBound) * retBound;
  const retX = (u: number): number => capRet(swayX(u - lagPhase) * retGain);
  const retY = (u: number): number => capRet(swayY(u - lagPhase) * retGain);

  // Scale line thickness cleanly for flat/pixel themes so brackets, level bar and reticle read sharply at any size.
  const bracketThick = Math.max(0.052 * Math.min(chunk, 1.45), pix ? 0.072 : 0);
  const levelThick = Math.max(0.16 * Math.min(chunk, 1.35), pix ? 0.2 : 0);
  const reticleThick = Math.max(0.115 * Math.min(chunk, 1.35), pix ? 0.15 : 0);

  const shrinkOut = { size: keys([0, 1], [0.36, 0]) };
  const dustSize = pix ? keys([0, 0.55], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.75, 0.8], [1, 0.15]);
  const dustAlpha = pix ? undefined : fade(0.12, 0.34);
  const dustPaint: Paint = 'secondary';

  // ---- 1. Whole-screen handheld scene warp (`vignette`, active when host hands over sceneImage and not calm)
  if (!calm) {
    fx.post(strideWarp, {
      name: 'vignette',
      at: OPEN,
      fallback: 'none',
      p: {
        shiftX: (u) => warpShift(swayX(u) / 0.32),
        shiftY: (u) => warpShift(swayY(u) / yNorm),
        tilt: (u) => swayTilt(u),
        pivotY: pivot * 0.45,
        strength: Math.min(1.8, Math.sqrt(n)),
      },
      close: { alpha: settleOut },
    });
  }

  // ---- 2. Shifting camera edge parallax border (`vignette`, whole-screen fx.post)
  fx.post(parallaxEdge, {
    name: 'vignette',
    loop: false,
    dur: OPEN,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      width: (u) => edgeW * ease.outCubic(u),
      shiftX: 0,
      shiftY: 0,
      lean: 0,
      px,
    },
  });
  fx.post(parallaxEdge, {
    name: 'vignette',
    at: OPEN,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    p: {
      width: edgeW,
      shiftX: (u) => softShift(swayX(u) / 0.32),
      shiftY: (u) => softShift(swayY(u) / yNorm),
      lean: (u) => (swayX(u) / Math.max(0.16, amp)) * 0.4 + swayTilt(u) * 4.5,
      px,
    },
    close: {
      alpha: flat ? (e) => (settleOut(e) < 0.38 ? 0 : 1) : settleOut,
      p: { width: settleOut },
    },
  });

  // ---- 3. Swaying viewfinder framing brackets (`brackets`)
  const bracketParams = {
    span: 0.78,
    arm: 0.28,
    thick: bracketThick,
    bloom: 0.85,
  };
  fx.shape(viewfinderFrame, {
    name: 'brackets',
    loop: false,
    dur: OPEN,
    size: (u) => frameR * (1.14 - 0.14 * ease.outCubic(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.82,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(u)) : 0),
    p: { ...bracketParams, thick: (u) => bracketThick * (0.35 + 0.65 * ease.outCubic(u)) },
  });
  fx.shape(viewfinderFrame, {
    name: 'brackets',
    at: OPEN,
    pos: (u) => [swayX(u), swayY(u)],
    rot: (u) => swayTilt(u),
    size: (u) => frameR * recoilScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.82,
    p: bracketParams,
    close: flat
      ? {
          size: (e) => (settleOut(e) < 0.26 ? 0 : 1 + 0.1 * (1 - settleOut(e))),
          p: { thick: (e) => (settleOut(e) < 0.26 ? 0 : settleOut(e)) },
        }
      : {
          size: (e) => 1 + 0.1 * (1 - settleOut(e)),
          alpha: settleOut,
          p: { thick: settleOut },
        },
  });

  // ---- 4. Horizon spirit-level bar & stride lean bubble (`horizon`)
  const levelW = frameR * 0.62;
  const levelH = frameR * 0.26;
  const levelY = frameR * 0.64;
  const levelTicks = 4 + beats * 2;
  const levelParams = {
    width: 0.78,
    thick: levelThick,
    ticks: levelTicks,
    bloom: 0.9,
  };
  fx.shape(horizonLevel, {
    name: 'horizon',
    loop: false,
    dur: OPEN,
    pos: [0, levelY],
    size: [(u) => levelW * (0.45 + 0.55 * ease.outCubic(u)), levelH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.92,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(u)) : 0),
    p: { ...levelParams, bubble: 0 },
  });
  fx.shape(horizonLevel, {
    name: 'horizon',
    at: OPEN,
    pos: (u) => [swayX(u) * 0.85, levelY + swayY(u)],
    rot: (u) => swayTilt(u) * 0.85,
    size: [levelW, levelH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.92,
    p: {
      ...levelParams,
      // Spirit-level bubble slides smoothly opposite the horizon lean & jolt sway.
      bubble: (u) => -(swayTilt(u) * 3.2 + (swayX(u) / 0.32) * 0.36 + (swayY(u) / 0.32) * 0.18 * Math.abs(sa)),
    },
    close: flat
      ? {
          size: (e) => (settleOut(e) < 0.28 ? 0 : settleOut(e)),
          p: { thick: (e) => (settleOut(e) < 0.28 ? 0 : 1) },
        }
      : {
          size: settleOut,
          alpha: settleOut,
        },
  });

  // ---- 5. Lagging handheld focus reticle (`reticle`)
  const reticleSize = (0.58 + 0.28 * retScale) * (frameR / 2.55);
  const reticleParams = {
    radius: 0.56,
    thick: reticleThick,
    bloom: 0.92,
  };
  fx.shape(driftReticle, {
    name: 'reticle',
    loop: false,
    dur: OPEN,
    size: (u) => reticleSize * (0.35 + 0.65 * ease.outBack(u)),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.94,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(u)) : 0),
    p: reticleParams,
  });
  fx.shape(driftReticle, {
    name: 'reticle',
    at: OPEN,
    pos: (u) => [retX(u), retY(u)],
    rot: (u) => swayTilt(u) * 0.65,
    size: reticleSize,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.94,
    p: reticleParams,
    close: flat
      ? {
          size: (e) => (settleOut(e) < 0.28 ? 0 : settleOut(e)),
        }
      : {
          size: settleOut,
          alpha: settleOut,
        },
  });

  // ---- 6. Cobble-road grit & lens dust flecks (`dust`) kicked across the lower frame edge under real gravity
  if (fx.p.dust > 0) {
    const lowerY = -frameR * 0.45;
    // Opening grit kick-up.
    fx.sprites({
      name: 'dust',
      loop: false,
      at: 0.04,
      sprite: 'shard',
      count: Math.max(2, fx.p.dust * 0.4 * k),
      emit: 0.14,
      life: [0.34, 0.5],
      from: { shape: 'box', w: frameR * 1.4, h: 0.32, at: [0, lowerY] },
      dir: UP,
      spread: 2.0,
      speed: [0.55, 1.35],
      gravity: 3.4,
      drag: 0.55,
      size: [0.068, 0.112],
      aspect: [1, 1.4],
      rot: [0, TAU],
      spin: calm ? 0 : [-4, 4],
      sizeOver: dustSize,
      alphaOver: dustAlpha,
      color: dustPaint,
      glow: 0.68,
    });
    // Sustained cobble grit & drifting dust flecks (max life 0.5 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'dust',
      sprite: 'shard',
      rate: fx.p.dust * 0.65 * n,
      life: [0.34, 0.5],
      from: { shape: 'box', w: frameR * 1.45, h: 0.36, at: [0, lowerY] },
      dir: UP,
      spread: 2.2,
      speed: [0.5 + 0.6 * amp, 1.15 + 1.1 * amp],
      gravity: 3.2,
      drag: 0.45,
      size: [0.068, 0.114],
      aspect: [1, 1.4],
      rot: [0, TAU],
      spin: calm ? 0 : [-4, 4],
      sizeOver: dustSize,
      alphaOver: dustAlpha,
      color: dustPaint,
      glow: 0.68,
      close: shrinkOut,
    });
    // Fine airborne road dust motes drifting across the frame (max life 1 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: fx.p.dust * 0.4 * n,
      life: [0.6, 1],
      from: { shape: 'box', w: frameR * 1.5, h: frameR * 1.1, at: [0, -0.1] },
      dir: UP,
      spread: 1.4,
      speed: [0.25, 0.6],
      gravity: 1.4,
      drag: 0.8,
      wobble: calm ? undefined : { amp: 0.16 + 0.35 * amp + 0.16 * jitter, freq: cycles },
      size: [0.068, 0.118],
      sizeOver: bump(0.35),
      alphaOver: dustAlpha,
      color: dustPaint,
      glow: 0.74,
      close: shrinkOut,
    });
  }

  // ---- Audio & subtle handheld camera feel
  fx.sound('pop', { volume: 0.45, pitch: 1.25 });
  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 0.75 });
  fx.sound('sweep', { when: 'stop', volume: 0.42, pitch: 1.1 });
  if (!calm) {
    fx.feel({
      shake: Math.min(0.24, 0.04 + 0.12 * amp + 0.04 * jitter + 0.03 * over),
      zoom: 0.01 + 0.012 * over,
    });
  }
}

export default defineEffect({
  id: 'screen.handheld-wobble-shake',
  title: 'Handheld Wobble Shake',
  source: 'handheld-wobble-shake/stride-sway-cobble-road',
  category: 'screen',
  kind: 'jolt',
  objects: [],
  use: 'A handheld camera walking over cobbles or uneven ground: place at screen centre while the viewfinder brackets, edge parallax, spirit level and scene sway with each stride until stopped.',
  find: {
    en: [
      'handheld wobble shake',
      'camera sway',
      'head bob',
      'walking camera',
      'viewfinder',
      'stride sway',
      'screen shake',
      'handheld camera',
      'horizon tilt',
      'cobble road',
      'camera tremor',
      'pendulum sway',
      'spring recoil',
      'camera snap',
      'gust rock',
    ],
    zh: ['手持晃动', '镜头摇晃', '步行抖动', '取景框', '水平仪', '视角晃动', '屏幕晃动', '弹簧后坐', '镜头急甩'],
  },
  events: ['world.quake', 'slide', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 3.1,
  extentMax: 4.9,
  elemental: true,
  needs: ['scene-image'],
  params: {
    amplitude: {
      default: 0.32,
      min: 0.08,
      max: 0.65,
      about: 'Primary jolt and stride sway travel distance of the camera frame and viewfinder, in units.',
    },
    frequency: {
      default: 1,
      min: 0.5,
      max: 4,
      about: 'Oscillation frequency in cycles per second; rounded to whole cycles per 2 s loop for clean wrapping.',
    },
    damping: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Exponential decay within each jolt beat; 0 holds continuous sway and 1 snaps sharply to rest.',
    },
    axis: {
      default: 0,
      min: -1.57,
      max: 1.57,
      about: 'Primary jolt and sway direction in radians: 0 for horizontal sway, +/-1.57 for vertical kick or bounce.',
    },
    pivot: {
      default: 0,
      min: -1.2,
      max: 1.2,
      about: 'Vertical swing pivot offset in units: positive hangs like a pendulum above, negative anchors below like a recoil base.',
    },
    overshoot: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Spring recoil overshoot past target with harmonic bounce-back and elastic lens kick; 0 for pure sine sway.',
    },
    noise: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Organic multi-frequency micro-tremor and gust-rock jitter layered over the sway; 0 for smooth motion.',
    },
    repeat: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of jolt impulse beats and footfall dips per 2 s loop; rounded to a whole number.',
    },
    stepDip: {
      default: 0.16,
      min: 0,
      max: 0.36,
      about: 'Perpendicular footfall dip on each beat, in units; 0 removes the secondary bob for a single-axis jolt.',
    },
    horizonTilt: {
      default: 0.055,
      min: 0,
      max: 0.14,
      about: 'Maximum horizon roll lean in radians on each stride; 0 holds the horizon level.',
    },
    frameSize: {
      default: 2.55,
      min: 1.6,
      max: 3.3,
      about: 'Half-size of the swaying viewfinder framing brackets and level bar, in units.',
    },
    edgeParallax: {
      default: 0.22,
      min: 0.08,
      max: 0.42,
      about: 'Width of the shifting edge parallax border around the viewport perimeter.',
    },
    reticleLag: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Size and lag responsiveness of the drifting handheld center focus reticle.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Cobble grit and lens dust flecks drifting across the lower frame per second; 0 for none.',
    },
  },
  variants: {
    sprint: {
      about: 'A fast, hard-pounding run over rough stone: rapid four-step gait, wide sway, sharp tilt and heavy grit.',
      colors: ['#ff8a3d', '#6e2412', '#ffe066'],
      params: { frequency: 2, repeat: 4, amplitude: 0.56, stepDip: 0.3, horizonTilt: 0.12, noise: 0.25, dust: 26 },
      shake: 1.8,
    },
    shipDeck: {
      about: 'A slow, deep ocean swell rolling the horizon in long sea-teal pendulum arcs with no cobble dust.',
      colors: ['#38d9c0', '#163d66', '#9efcff'],
      params: { frequency: 0.5, repeat: 1, amplitude: 0.48, stepDip: 0.24, horizonTilt: 0.13, pivot: 0.9, dust: 0, edgeParallax: 0.32 },
      parts: { dust: { off: true } },
      speed: 0.7,
    },
    vintageLens: {
      about: 'A warm amber cinema viewfinder with deep parallax framing, tight brackets and gentle breath sway.',
      colors: ['#f0c060', '#5c3416', '#fff0b8'],
      params: { edgeParallax: 0.38, frameSize: 2.1, amplitude: 0.18, stepDip: 0.1, horizonTilt: 0.04, reticleLag: 1.4 },
    },
    nightScope: {
      about: 'A phosphor-green tactical optic with an enlarged lagging reticle, crisp level bar and brisk stride.',
      colors: ['#4dff7a', '#135c2a', '#c4ff6b'],
      params: { reticleLag: 1.85, frequency: 1.5, repeat: 3, edgeParallax: 0.28, horizonTilt: 0.08, dust: 8 },
    },
    steadyWalk: {
      about: 'A subtle, level-locked camera glide with thin brackets and minimal sway for quiet exploration.',
      params: { amplitude: 0.12, stepDip: 0.06, horizonTilt: 0, edgeParallax: 0.12, dust: 4 },
      parts: { reticle: { off: true } },
      volume: 0.6,
      shake: 0.4,
    },
    hallwayTilt: {
      about: 'The camera gently tilts from side to side on a slow walk down a hallway.',
      colors: ['#b1c3c8', '#1b2b38', '#647b83'],
      params: { frequency: 0.5, repeat: 1, amplitude: 0.08, stepDip: 0.04, horizonTilt: 0.04, edgeParallax: 0.08, dust: 0 },
      parts: { horizon: { off: true }, reticle: { off: true } },
      glow: 0.18,
      speed: 0.45,
      shake: 0,
      volume: 0,
    },
    smoothStop: {
      about: 'A quick handheld shake eases smoothly to rest when the camera stops.',
      colors: ['#c0dff3', '#203347', '#7194a6'],
      params: { frequency: 2, repeat: 1, amplitude: 0.29, damping: 0.72, stepDip: 0.11, horizonTilt: 0.018, edgeParallax: 0.1, dust: 0 },
      parts: { horizon: { off: true }, reticle: { off: true } },
      glow: 0.28,
      speed: 0.55,
      shake: 0,
      volume: 0,
    },
    heatHaze: {
      about: 'Rising burner heat that makes the screen margins ripple in warm amber-orange bands while the view stays almost level.',
      colors: ['#ff5a1f', '#6b1408', '#ffd977'],
      params: { frequency: 2, repeat: 4, amplitude: 0.08, stepDip: 0.04, horizonTilt: 0, noise: 0.35, edgeParallax: 0.42, dust: 0 },
      parts: { brackets: { off: true }, horizon: { off: true }, reticle: { off: true } },
      glow: 1.15,
      shake: 0,
    },
    breathingSway: {
      about: 'A slow, gentle camera breath that swells and settles in soft lavender light with no viewfinder or stride wobble.',
      colors: ['#c3b1ff', '#3c2f6e', '#f3ecff'],
      params: { frequency: 0.5, repeat: 1, amplitude: 0.14, axis: 1.57, stepDip: 0.04, horizonTilt: 0, edgeParallax: 0.1, dust: 0 },
      parts: { brackets: { off: true }, horizon: { off: true }, reticle: { off: true }, dust: { off: true } },
      glow: 0.55,
      speed: 0.3,
      shake: 0,
      volume: 0,
    },
    tremor: {
      about: 'A tight, high-frequency camera tremor with jittering micro-vibrations and alert crimson framing.',
      colors: ['#ff4d5a', '#4a141c', '#ffd166'],
      params: { amplitude: 0.18, frequency: 4, repeat: 4, damping: 0, axis: 0.35, noise: 0.95, stepDip: 0.08, horizonTilt: 0.03, dust: 16 },
      shake: 1.6,
    },
    springRecoil: {
      about: 'A punchy vertical recoil that kicks back, overshoots, and rings down on a damped spring.',
      colors: ['#ffaa33', '#3b2416', '#fff2b0'],
      params: { amplitude: 0.52, frequency: 2.5, repeat: 2, damping: 0.82, axis: 1.45, pivot: -0.75, overshoot: 0.95, noise: 0.15, stepDip: 0, horizonTilt: 0.07, reticleLag: 1.7, dust: 14 },
      shake: 1.5,
    },
    cameraSnap: {
      about: 'A crisp diagonal whip-snap jolt that jerks the lens off-axis and locks sharply back into frame.',
      colors: ['#6be6ff', '#162c44', '#ffffff'],
      params: { amplitude: 0.58, frequency: 1.5, repeat: 1, damping: 0.92, axis: -0.65, pivot: 0.65, overshoot: 0.72, noise: 0.05, stepDip: 0, horizonTilt: 0.11, edgeParallax: 0.28, dust: 0 },
      parts: { dust: { off: true } },
      shake: 1.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
