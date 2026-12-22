import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { driftReticle, horizonLevel, parallaxEdge, strideWarp, viewfinderFrame } from '../../shapes/screen-handheld-wobble-shake.ts';

type Params = 'steps' | 'swayWidth' | 'stepDip' | 'horizonTilt' | 'frameSize' | 'edgeParallax' | 'reticleLag' | 'dust';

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

/** Shared builder for full handheld stride motion and reduced-motion stillness (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const steps = Math.round(fx.p.steps);
  const sway = (calm ? 0.12 : 1) * fx.p.swayWidth;
  const dip = (calm ? 0.12 : 1) * fx.p.stepDip;
  const tiltMax = calm ? 0 : fx.p.horizonTilt;
  const frameR = fx.p.frameSize;
  const edgeW = fx.p.edgeParallax;
  const retScale = fx.p.reticleLag;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;
  const chunk = fx.look.chunk;

  // Stride motion functions over loop time u in 0..1 (integer `steps` ensures seamless loop wrap at u=0 and u=1):
  // Left-right pendulum ease (1x step frequency) + cobble footfall vertical dip (2x step frequency).
  const swayX = (u: number): number => sway * Math.sin(u * TAU * steps);
  const swayY = (u: number): number => -dip * (0.5 - 0.5 * Math.cos(u * TAU * steps * 2));
  const swayTilt = (u: number): number => tiltMax * Math.sin(u * TAU * steps - 0.35);
  // Reticle lags slightly behind the camera housing, tracing a soft handheld pendulum behind the frame.
  const lagPhase = 0.08 * retScale;
  const retX = (u: number): number => sway * (0.65 + 0.35 * retScale) * Math.sin((u - lagPhase) * TAU * steps);
  const retY = (u: number): number => -dip * (0.65 + 0.35 * retScale) * (0.5 - 0.5 * Math.cos((u - lagPhase) * TAU * steps * 2));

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
        shiftX: (u) => Math.sin(u * TAU * steps) * (sway / 0.32),
        shiftY: (u) => -(0.5 - 0.5 * Math.cos(u * TAU * steps * 2)) * (dip / 0.16),
        tilt: (u) => swayTilt(u),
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
      shiftX: (u) => Math.sin(u * TAU * steps) * (sway / 0.32),
      shiftY: (u) => -(0.5 - 0.5 * Math.cos(u * TAU * steps * 2)) * (dip / 0.16),
      lean: (u) => Math.sin(u * TAU * steps) * (0.4 + 4.5 * tiltMax),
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
    size: frameR,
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
  const levelTicks = 4 + steps * 2;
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
      // Spirit-level bubble slides smoothly opposite the horizon lean & lateral stride.
      bubble: (u) => -(Math.sin(u * TAU * steps - 0.2) * (0.28 + 3.2 * tiltMax + 0.35 * sway)),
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
      speed: [0.5 + 0.6 * sway, 1.15 + 1.1 * sway],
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
      wobble: calm ? undefined : { amp: 0.16 + 0.35 * sway, freq: steps },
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
    fx.feel({ shake: Math.min(0.18, 0.04 + 0.12 * sway), zoom: 0.01 });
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
    ],
    zh: ['手持晃动', '镜头摇晃', '步行抖动', '取景框', '水平仪', '视角晃动', '屏幕晃动'],
  },
  events: ['world.quake', 'slide', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 3.1,
  extentMax: 4.5,
  elemental: true,
  needs: ['scene-image'],
  params: {
    steps: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Cobble footfalls completed per 2 s loop; rounded to a whole number so the gait loops cleanly.',
    },
    swayWidth: {
      default: 0.32,
      min: 0.08,
      max: 0.65,
      about: 'Side-to-side stride sway distance of the camera frame and viewfinder, in units.',
    },
    stepDip: {
      default: 0.16,
      min: 0.04,
      max: 0.36,
      about: 'Vertical dip and rise of the handheld frame on each cobble footfall, in units.',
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
      params: { steps: 4, swayWidth: 0.56, stepDip: 0.3, horizonTilt: 0.12, dust: 26 },
      shake: 1.8,
    },
    shipDeck: {
      about: 'A slow, deep ocean swell rolling the horizon in long sea-teal arcs with no cobble dust.',
      colors: ['#38d9c0', '#163d66', '#9efcff'],
      params: { steps: 1, swayWidth: 0.48, stepDip: 0.24, horizonTilt: 0.13, dust: 0, edgeParallax: 0.32 },
      parts: { dust: { off: true } },
      speed: 0.7,
    },
    vintageLens: {
      about: 'A warm amber cinema viewfinder with deep parallax framing, tight brackets and gentle breath sway.',
      colors: ['#f0c060', '#5c3416', '#fff0b8'],
      params: { edgeParallax: 0.38, frameSize: 2.1, swayWidth: 0.18, stepDip: 0.1, horizonTilt: 0.04, reticleLag: 1.4 },
    },
    nightScope: {
      about: 'A phosphor-green tactical optic with an enlarged lagging reticle, crisp level bar and brisk stride.',
      colors: ['#4dff7a', '#135c2a', '#c4ff6b'],
      params: { reticleLag: 1.85, steps: 3, edgeParallax: 0.28, horizonTilt: 0.08, dust: 8 },
    },
    steadyWalk: {
      about: 'A subtle, level-locked camera glide with thin brackets and minimal sway for quiet exploration.',
      params: { swayWidth: 0.12, stepDip: 0.06, horizonTilt: 0, edgeParallax: 0.12, dust: 4 },
      parts: { reticle: { off: true } },
      volume: 0.6,
      shake: 0.4,
    },
    hallwayTilt: {
      about: 'The camera gently tilts from side to side on a slow walk down a hallway.',
      colors: ['#b1c3c8', '#1b2b38', '#647b83'],
      params: { steps: 1, swayWidth: 0.08, stepDip: 0.04, horizonTilt: 0.04, edgeParallax: 0.08, dust: 0 },
      parts: { horizon: { off: true }, reticle: { off: true } },
      glow: 0.18,
      speed: 0.45,
      shake: 0,
      volume: 0,
    },
    smoothStop: {
      about: 'A quick handheld shake eases smoothly to rest when the camera stops.',
      colors: ['#c0dff3', '#203347', '#7194a6'],
      params: { steps: 4, swayWidth: 0.29, stepDip: 0.11, horizonTilt: 0.018, edgeParallax: 0.1, dust: 0 },
      parts: { horizon: { off: true }, reticle: { off: true } },
      glow: 0.28,
      speed: 0.55,
      shake: 0,
      volume: 0,
    },
    heatHaze: {
      about: 'Rising burner heat that makes the screen margins ripple in warm amber-orange bands while the view stays almost level.',
      colors: ['#ff5a1f', '#6b1408', '#ffd977'],
      params: { steps: 4, swayWidth: 0.08, stepDip: 0.04, horizonTilt: 0, edgeParallax: 0.42, dust: 0 },
      parts: { brackets: { off: true }, horizon: { off: true }, reticle: { off: true } },
      glow: 1.15,
      shake: 0,
    },
    breathingSway: {
      about: 'A slow, gentle camera breath that swells and settles in soft lavender light with no viewfinder or stride wobble.',
      colors: ['#c3b1ff', '#3c2f6e', '#f3ecff'],
      params: { steps: 1, swayWidth: 0.14, stepDip: 0.16, horizonTilt: 0, edgeParallax: 0.1, dust: 0 },
      parts: { brackets: { off: true }, horizon: { off: true }, reticle: { off: true }, dust: { off: true } },
      glow: 0.55,
      speed: 0.3,
      shake: 0,
      volume: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
