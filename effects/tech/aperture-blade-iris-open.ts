import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { apertureBlades, apertureCore, apertureHousing } from '../../shapes/tech-aperture-blade-iris-open.ts';

type Params =
  | 'leafCount'
  | 'slideSpeed'
  | 'leafThickness'
  | 'radius'
  | 'twistArc'
  | 'openRatio'
  | 'glints'
  | 'dust';

// Crisp 1.45 s mechanical wake-up, overlapping leaf slide-open, detent lock flash and clean retract/exit.
const DURATION = 1.45;
const ACTIVE_DUR = 1.34;
const EXIT_U = 0.76;

/** Shared builder for both normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const leaves = Math.round(fx.p.leafCount);
  const speed = fx.p.slideSpeed;
  const thick = fx.p.leafThickness;
  const R = fx.p.radius;
  const twistArc = calm ? fx.p.twistArc * 0.25 : fx.p.twistArc;
  const openRatio = fx.p.openRatio;
  const phase = fx.rand.next();

  // Quad sizing with generous >= 0.28 margin so halos and ink never touch quad borders.
  const housingQuad = R / 0.72;
  const bladeQuad = (R * (0.61 / 0.72)) / 0.62;

  // Timing milestones controlled by slideSpeed: dark pinhole wake-up, overlapping leaf slide, detent lock, hold, exit.
  const wakeT = 0.16;
  const slideDur = Math.min(0.74, Math.max(0.28, 0.52 / speed));
  const lockT = wakeT + slideDur;

  // Normalized iris open progress 0..1 over layer time u (0..1 of ACTIVE_DUR).
  const openProgress = (u: number): number => {
    const t = u * ACTIVE_DUR;
    if (t <= wakeT) return 0;
    if (t >= lockT) return 1;
    const p = (t - wakeT) / slideDur;
    if (calm) return ease.smooth(p);
    const smooth = ease.inOut(p);
    const stepRipple = 0.025 * Math.sin(p * Math.PI * 6) * (1 - p);
    return Math.max(0, Math.min(1, smooth + stepRipple));
  };

  // Opening inradius in blade uv units: starts as a dark pinhole (0.065) and widens smoothly while keeping polygon
  // corners (rOpen / cos(PI / leaves)) neatly tucked inside the outer barrel even at 4 leaves.
  const maxOpenUv = 0.60 * Math.cos(Math.PI / leaves) * openRatio;
  const openUv = (u: number): number => 0.065 + (maxOpenUv - 0.065) * openProgress(u);
  const bladeTwist = (u: number): number => phase * 0.5 + twistArc * openProgress(u);

  // Clean exit: soft themes fade smoothly while expanding slightly; flat themes collapse crisply to 0 at full alpha.
  const layerScale = (u: number): number => {
    if (u < 0.07) return 0.84 + 0.16 * ease.outCubic(u / 0.07);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.34 ? 0 : s;
    }
    if (!flat && u > EXIT_U) {
      return 1 + 0.08 * ease.in((u - EXIT_U) / (1 - EXIT_U));
    }
    return 1;
  };
  const softAlpha = keys([0, 0.38], [0.06, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // ---- 1. Awakening polygonal optical light core: stays dark while closed at wake, then blooms as the blades slide open
  fx.shape(apertureCore, {
    name: 'coreLight',
    at: 0,
    dur: ACTIVE_DUR,
    size: (u) => bladeQuad * layerScale(u),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0,
    alpha: flat ? 1 : (u) => softAlpha(u) * ease.out(Math.min(1, openProgress(u) * 2.2)),
    p: {
      // Stays completely off (0) during the initial dark pinhole before wakeT, then grows inside the opening blades.
      open: (u) => {
        const prog = openProgress(u);
        return prog < 0.03 ? 0 : openUv(u) + 0.015;
      },
      leaves,
      twist: bladeTwist,
      bright: (u) => 0.3 + 0.7 * openProgress(u),
      solid: solidFlag,
    },
  });

  // ---- 2. N stacked overlapping metal iris leaves sliding across one another around the hole
  fx.shape(apertureBlades, {
    name: 'blades',
    at: 0,
    dur: ACTIVE_DUR,
    size: (u) => bladeQuad * layerScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: layerAlpha,
    p: {
      radius: 0.62,
      open: openUv,
      leaves,
      twist: bladeTwist,
      thick,
      sheen: (u) => phase + (calm ? 0.25 : 1.15) * u,
      solid: solidFlag,
    },
  });

  // ---- 3. Machined outer lens housing barrel with sequential detent notch ticks
  fx.shape(apertureHousing, {
    name: 'housing',
    at: 0,
    dur: ACTIVE_DUR,
    size: (u) => housingQuad * layerScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    alpha: layerAlpha,
    p: {
      outer: 0.72,
      inner: 0.59,
      rot: (u) => -0.35 * twistArc * openProgress(u),
      ticks: Math.min(18, Math.max(8, leaves * 2)),
      progress: openProgress,
      solid: solidFlag,
    },
  });

  // ---- 4. Crisp detent stop lock flash ringing the rim when the blades snap fully open
  const lockDur = Math.min(0.32, Math.max(0.22, DURATION - lockT - 0.14));
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      at: lockT,
      dur: lockDur,
      size: R * 1.32,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.68, 0.94, ease.outCubic),
        width: keys([0, 0.18], [0.65, 0.1], [0.92, 0.04], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      at: lockT,
      dur: lockDur,
      size: R * 1.38,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: keys([0, 0.85], [0.22, 0.88], [1, 0]),
      p: {
        radius: ramp(0.66, 0.94, ease.outCubic),
        width: ramp(0.11, 0.02, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 5. Metallic scratch glints snapping off the sliding blade seams as the leaves wake and travel
  const glintCount = fx.p.glints * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const glintSizeOver = flat
    ? keys([0, 0.25], [0.26, 1], [0.72, 0.55], [0.721, 0])
    : bump(0.26);
  fx.sprites({
    name: 'glints',
    at: wakeT + 0.03,
    sprite: 'flare',
    count: glintCount,
    emit: Math.min(0.45, slideDur * 0.85),
    life: [0.24, 0.44],
    from: { shape: 'ring', r: R * 0.72 },
    speed: calm ? [0.45, 0.95] : [1.2, 2.5],
    drag: 3.2,
    gravity: -0.65,
    size: pix ? [0.08, 0.13] : [0.12, 0.22],
    sizeOver: glintSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.8, 2.8],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.36),
    glow: soft ? 0.95 : 0,
  });

  // ---- 6. Fine metallic detent dust motes puffed outward from the housing notches, settling under real gravity
  const dustCount = fx.p.dust * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const dustSizeOver = flat
    ? keys([0, 0.35], [0.18, 1], [0.75, 0.8], [0.9, 0.45], [0.901, 0])
    : keys([0, 0.3], [0.18, 1], [0.75, 0.85], [1, 0.2]);
  fx.sprites({
    name: 'dust',
    at: wakeT + slideDur * 0.32,
    sprite: 'shard',
    count: dustCount,
    emit: Math.min(0.32, slideDur * 0.6),
    life: [0.36, 0.58],
    from: { shape: 'ring', r: R * 0.96 },
    speed: calm ? [0.6, 1.25] : [1.4, 2.8],
    drag: 2.1,
    gravity: calm ? 1.2 : 2.8,
    size: pix ? [0.055, 0.09] : [0.075, 0.125],
    aspect: [1.3, 2.0],
    sizeOver: dustSizeOver,
    rot: [0, Math.PI],
    spin: calm ? [-2, 2] : [-6, 6],
    color: lightBg ? ['primary', 'secondary', 'accent'] : ['primary', 'accent', 'secondary'],
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.32),
    glow: soft ? 0.7 : 0,
  });

  // ---- 7. Dynamic optical point light brightening as the aperture opens
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    color: 'primary',
    intensity: (u) => (0.15 + 1.5 * openProgress(u)) * (u > EXIT_U ? 1 - (u - EXIT_U) / (1 - EXIT_U) : 1),
    radius: R * 3.1,
  });

  // Subtle mechanical detent click feel on lock-open.
  fx.feel({ at: lockT, shake: 0.07, zoom: 0.015 });

  // Layered mechanical audio: wake sweep, detent snap pop, metallic rim sparkle.
  fx.sound('sweep', { at: wakeT, volume: 0.65, pitch: 0.88 + 0.18 * speed });
  fx.sound('pop', { at: lockT, volume: 0.78, pitch: 1.15 });
  fx.sound('sparkle', { at: lockT + 0.04, volume: 0.55, pitch: 1.25 });
}

export default defineEffect({
  id: 'tech.aperture-blade-iris-open',
  title: 'Aperture Blade Iris Open',
  category: 'tech',
  kind: 'transition',
  objects: ['blades', 'housing'],
  use: 'A mechanical camera iris, vault shutter or optical scanner wakes and opens: stacked metal leaves slide across one another around a growing polygonal beam of light.',
  find: {
    en: [
      'aperture blade',
      'iris open',
      'camera shutter',
      'mechanical iris',
      'lens aperture',
      'vault shutter',
      'blade ring',
      'sci-fi iris',
    ],
    zh: ['光圈叶片', '机械光圈展开', '镜头快门', '虹膜门', '金属叶片', '光学快门'],
  },
  events: ['ui.ready', 'chest.open', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  // At radius 2.2, housingQuad reaches 3.06 and dust puffs from ring 2.11 outward and settles to ~4.1 units.
  extentMax: 4.35,
  source: 'aperture-blade-iris-open/six-leaf-stack-slide',
  params: {
    leafCount: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of overlapping metal iris leaves arranged around the opening; rounded to a whole number.',
    },
    slideSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast the stacked blades slide open into the housing; higher values open earlier and crisper.',
    },
    leafThickness: {
      default: 1,
      min: 0.45,
      max: 1.9,
      about: 'Width of each leaf bevel highlight and overlapping step shadow.',
    },
    radius: {
      default: 1.35,
      min: 0.75,
      max: 2.2,
      about: 'Outer radius of the aperture housing and blade ring, in units.',
    },
    twistArc: {
      default: 0.85,
      min: 0.2,
      max: 1.8,
      about: 'How far the blade ring turns as the leaves slide across one another, in radians.',
    },
    openRatio: {
      default: 0.78,
      min: 0.42,
      max: 0.9,
      about: 'How wide the central polygonal hole opens at full travel, as a share of the blade ring radius.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Metallic scratch glints sparking off the sliding leaf edges; 0 for none.',
    },
    dust: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Fine metallic dust motes puffed out from the housing notches as the stops click; 0 for none.',
    },
  },
  variants: {
    brassShutter: {
      about: 'A vintage warm-brass camera shutter: eight finely bevelled leaves, deliberate travel and golden glints.',
      colors: ['#f0c05a', '#6e4518', '#ffe999'],
      speed: 0.85,
      params: { leafCount: 8, slideSpeed: 0.72, leafThickness: 0.75, twistArc: 1.2, glints: 20 },
    },
    vaultDoor: {
      about: 'A heavy industrial blast iris: four thick steel plates with deep bevels, wide reach and heavy detent dust.',
      colors: ['#9ec8e6', '#2b3d4f', '#ff9933'],
      params: { leafCount: 4, leafThickness: 1.85, radius: 1.95, slideSpeed: 0.65, dust: 32, glints: 18 },
      volume: 1.25,
    },
    opticSnap: {
      about: 'A rapid cybernetic lens snap: ten razor-thin cyan leaves whipping open with bright glints and no dust.',
      colors: ['#3ef2ff', '#103554', '#a6ff4d'],
      speed: 1.35,
      params: { leafCount: 10, slideSpeed: 1.65, leafThickness: 0.55, openRatio: 0.88, dust: 0, glints: 26 },
    },
    stealthLens: {
      about: 'A quiet, compact aperture opening: narrow reach, restrained hole and muted mechanics with no lock ring.',
      params: { radius: 0.85, openRatio: 0.5, glints: 6, dust: 4, twistArc: 0.35 },
      parts: { lockRing: { off: true } },
      volume: 0.6,
    },
    crimsonCore: {
      about: 'A high-energy weapon aperture: six wide-twisting crimson leaves exposing a blazing amber-gold optical core.',
      colors: ['#ff5c38', '#4f121e', '#ffcf4d'],
      params: { leafCount: 6, twistArc: 1.65, leafThickness: 1.4, radius: 1.65, glints: 28, dust: 22 },
      sounds: { pop: 'heavy', sparkle: 'zap' },
    },
    shadowRetract: {
      about: 'A dark collapse iris: blackened steel leaves slide back into a shadowed rim with the bright core beam, lock flash and light switched off, leaving the opening in darkness.',
      colors: ['#5f6e80', '#1c242f', '#a9b8c8'],
      params: { leafCount: 8, slideSpeed: 0.8, leafThickness: 1.3, twistArc: 1.0, glints: 10, dust: 10 },
      parts: { coreLight: { off: true }, lockRing: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
