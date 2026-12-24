import { bump, clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  practitionerSpineRoll,
  sunriseHorizonLawn,
} from '../../shapes/ambient-sunrise-training-silhouette.ts';

type Params =
  | 'dewCount'
  | 'rollSpeed'
  | 'glintSize'
  | 'foldDepth'
  | 'sunSize'
  | 'rimGlow'
  | 'ribbonWidth';

/** 2 s period = 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so loops close cleanly. */
const PERIOD = 2;
const ATTACK = 0.25;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Seamless loop-safe spine fold curve: 0 upright at u=0 and u=1, peaking smoothly at u=0.5. */
function spineFold(u: number, rollSpeed: number, foldDepth: number, calm: boolean): number {
  const depth = clamp01(foldDepth * 0.8);
  if (calm) return depth * 0.48;
  const wave = 0.5 - 0.5 * Math.cos(u * TAU);
  return Math.pow(wave, 1 / Math.max(0.45, rollSpeed)) * depth;
}

/** Closing curve reaching 0 cleanly well before RELEASE ends, avoiding ghost specks in flat themes. */
function closeDawn(e: number, flat: boolean): number {
  const s = 1 - ease.in(clamp01((e - 0.06) / 0.54));
  return flat && s < 0.16 ? 0 : s;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;

  const roll = fx.p.rollSpeed;
  const glint = fx.p.glintSize;
  const depth = fx.p.foldDepth;
  const rim = fx.p.rimGlow;
  const halfW = 1.52;
  const halfH = 1.28;
  // Subtle per-seed horizontal poise shift so repeated plays vary organically.
  const poiseX = (fx.rand.next() - 0.5) * 0.16;

  const closeFlat = { size: (e: number): number => closeDawn(e, true) };
  const closeSoft = {
    alpha: (e: number): number => closeDawn(e, false),
    size: (e: number): number => 1 - 0.1 * ease.in(clamp01((e - 0.06) / 0.54)),
  };
  const closeBody = flat ? closeFlat : closeSoft;
  const shrinkParticles = { size: keys([0, 1], [0.35, 0]) };

  const growW = (u: number): number => halfW * (0.25 + 0.75 * ease.outCubic(u));
  const growH = (u: number): number => halfH * (0.25 + 0.75 * ease.outCubic(u));

  // 1. Low rising dawn sun behind the wet training lawn strip.
  const sunParams = {
    sunSize: fx.p.sunSize,
    rimGlow: rim,
    calm: calm ? 1 : 0,
  };
  const sunZ = -0.34;
  if (flat) {
    fx.shape(sunriseHorizonLawn, {
      name: 'dawnSun',
      loop: false,
      dur: ATTACK,
      pos: [0, 0, sunZ],
      facing: 'upright',
      size: [growW, growH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: sunParams,
      close: closeFlat,
    });
  }
  fx.shape(sunriseHorizonLawn, {
    name: 'dawnSun',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [0, 0, sunZ],
    facing: 'upright',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    p: sunParams,
    close: closeBody,
  });
  fx.light({
    name: 'dawnSun',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [-0.1, -0.15],
    color: 'accent',
    intensity: (u) => (0.55 + 0.25 * pulse(1)(u)) * Math.min(1.4, rim),
    radius: 2.2 * Math.max(0.8, fx.p.sunSize),
    close: { alpha: (e) => closeDawn(e, false) },
  });

  // 2. Silhouetted practitioner folding forward on the wet lawn and rolling the spine smoothly up.
  const foldAt = (u: number): number => spineFold(u, roll, depth, calm);
  if (flat) {
    fx.shape(practitionerSpineRoll, {
      name: 'practitioner',
      loop: false,
      dur: ATTACK,
      pos: [poiseX, 0, 0],
      facing: 'upright',
      size: [growW, growH],
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: 0,
      p: { fold: 0, rimGlow: rim, calm: calm ? 1 : 0 },
      close: closeFlat,
    });
  }
  fx.shape(practitionerSpineRoll, {
    name: 'practitioner',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [poiseX, 0, 0],
    facing: 'upright',
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.32 : 0,
    p: { fold: foldAt, rimGlow: rim, calm: calm ? 1 : 0 },
    close: closeBody,
  });

  // 3. Luminous dew-light arc lifting from the wet blades along the curved back and drifting behind.
  const arcBaseW = (flat ? 0.068 : 0.095) * fx.p.ribbonWidth;
  for (let i = 0; i < 2; i += 1) {
    const liftOff = i === 0 ? 0 : 0.09;
    fx.ribbon({
      name: 'spineRibbon',
      at: i * 0.5,
      dur: 1.0,
      segments: 20,
      path: (s, u) => {
        // Quadratic Bezier: wet grass tips in front -> arch over curved back -> settle on grass behind.
        const aX = poiseX + 0.52;
        const aY = -0.54;
        const bX = poiseX + 0.06;
        const bY = 0.52 + liftOff + (calm ? 0 : 0.14 * Math.sin(u * TAU));
        const cX = poiseX - 0.84;
        const cY = -0.48;
        const inv = 1 - s;
        const x = inv * inv * aX + 2 * inv * s * bX + s * s * cX;
        const y = inv * inv * aY + 2 * inv * s * bY + s * s * cY;
        const z = 0.08 + liftOff * 0.4 + 0.16 * Math.sin(s * Math.PI);
        return [x, y, z];
      },
      head: (u) => ease.outCubic(clamp01(u * 1.15)),
      tail: (u) => ease.in(clamp01((u - 0.16) / 0.84)),
      width: (u) => {
        const env = flat
          ? keys([0, 0], [0.16, 1], [0.74, 0.82], [0.92, 0.38], [0.921, 0])(u)
          : bump(0.38)(u);
        return arcBaseW * env;
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : (u) => 0.76 * fade(0.12, 0.38)(u),
      glow: soft ? 0.78 : 0,
      close: {
        size: keys([0, 1], [0.36, 0]),
        alpha: flat ? keys([0, 1], [0.36, 1], [0.361, 0]) : keys([0, 1], [0.4, 0]),
      },
    });
  }

  // 4. Tiny dew sparks lifting off the wet grass blades along the curved back (buoyant negative gravity).
  const flareScale = glint * (pixel ? 0.72 : flat ? 0.82 : 1.12);
  const dewSizeOver = flat
    ? keys([0, 0.42], [0.2, 1], [0.72, 0.54], [0.721, 0])
    : bump(0.32);
  fx.sprites({
    name: 'dewLift',
    sprite: 'flare',
    rate: fx.p.dewCount * 0.65 * n * (pixel ? 0.8 : 1),
    life: [0.6, 1.0],
    from: { shape: 'box', w: 0.92, h: 0.18, at: [poiseX + 0.18, -0.5] },
    dir: UP + 0.24,
    spread: 0.52,
    speed: [0.36 * roll, 0.78 * roll],
    drag: 1.65,
    gravity: -1.2 * Math.min(1.5, roll),
    depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * (0.35 + 0.75 * p.u),
    wobble: calm ? undefined : { amp: 0.11, freq: 1.5 },
    size: [0.078 * flareScale, 0.135 * flareScale],
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-2.4, 2.4],
    sizeOver: dewSizeOver,
    alphaOver: flat ? fade(0, 0) : fade(0.1, 0.36),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.92 : 0.15,
    close: shrinkParticles,
  });

  // 5. Dew sparks drifting off the uncurling spine and settling gently back onto the grass behind (positive gravity).
  fx.sprites({
    name: 'dewSettle',
    sprite: 'mote',
    rate: fx.p.dewCount * 0.68 * n * (pixel ? 0.85 : 1),
    life: [0.65, 1.0],
    from: { shape: 'box', w: 0.62, h: 0.46, at: [poiseX - 0.14, 0.16] },
    dir: Math.PI * 0.86,
    spread: 0.62,
    speed: [0.58, 1.18],
    drag: 1.45,
    gravity: 1.85,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * (0.35 + 0.75 * p.u),
    wobble: calm ? undefined : { amp: 0.08, freq: 1.3 },
    size: [0.056 * glint, 0.095 * glint],
    sizeOver: dewSizeOver,
    alphaOver: flat ? fade(0, 0) : fade(0.1, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.82 : 0.12,
    close: shrinkParticles,
  });

  // Final quiet dew settle onto the grass when stopped, ending cleanly inside RELEASE.
  fx.sprites({
    name: 'dewSettle',
    when: 'stop',
    sprite: 'mote',
    count: Math.max(4, fx.p.dewCount * 0.35 * n),
    emit: 0.08,
    life: [0.18, 0.28],
    from: { shape: 'box', w: 0.95, h: 0.3, at: [poiseX - 0.1, -0.22] },
    dir: -Math.PI * 0.5,
    spread: 0.6,
    speed: [0.25, 0.65],
    drag: 1.6,
    gravity: 1.9,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * (0.35 + 0.75 * p.u),
    size: [0.05 * glint, 0.082 * glint],
    sizeOver: keys([0, 1], [0.7, 0.72], [1, 0]),
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.35),
    color: ['core', 'primary'],
    glow: soft ? 0.75 : 0.12,
  });

  fx.sound('heal', { volume: 0.34, pitch: 1.08 });
  fx.sound('sparkle', { volume: 0.38, pitch: 1.25, loop: true });
  fx.sound('pop', { when: 'stop', volume: 0.34, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.sunrise-training-silhouette',
  title: 'Sunrise Training Silhouette',
  category: 'ambient',
  kind: 'motes',
  objects: ['practitioner'],
  source: 'sunrise-training-silhouette/dew-bead-spine-roll',
  use: 'A silhouetted martial-arts practitioner folds forward slowly on a dewy lawn at dawn, lifting tiny dew sparks along the curved spine that drift off and settle on the grass behind.',
  find: {
    en: ['sunrise silhouette', 'dawn training', 'dew sparks', 'spine roll', 'morning warmup', 'martial arts lawn', 'sunrise stretch'],
    zh: ['日出剪影', '晨练', '露珠火花', '脊柱卷展', '草地晨露', '武术热身'],
  },
  events: ['heal', 'buff.regen', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.85,
  extentMax: 2.35,
  params: {
    dewCount: {
      default: 14,
      min: 4,
      max: 32,
      about: 'How many tiny dew sparks lift from the wet lawn and settle behind the practitioner each second.',
    },
    rollSpeed: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'How briskly the practitioner folds forward and rolls the spine up within each breath cycle.',
    },
    glintSize: {
      default: 1.0,
      min: 0.6,
      max: 1.75,
      about: 'Size of each lifting and settling dew glint spark; 1.75 draws bold starlike morning beads.',
    },
    foldDepth: {
      default: 1.0,
      min: 0.4,
      max: 1.3,
      about: 'How deeply the practitioner folds forward toward the dewy grass before rolling back up.',
    },
    sunSize: {
      default: 1.0,
      min: 0.6,
      max: 1.55,
      about: 'Size of the low rising dawn sun disc behind the silhouetted training figure.',
    },
    rimGlow: {
      default: 1.0,
      min: 0.4,
      max: 1.7,
      about: 'Strength of the warm sunrise rim light tracing the curved back and dewy grass tips.',
    },
    ribbonWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Thickness of the luminous dew arc sweeping up the curved spine and drifting behind.',
    },
  },
  variants: {
    amberDawn: {
      about: 'A warm golden-amber sunrise over a dark emerald lawn with generous starlike morning dew sparks.',
      colors: ['#ffb84d', '#2b3d35', '#ff6b4a', '#fff9e6'],
      params: { sunSize: 1.35, dewCount: 22, glintSize: 1.35, rimGlow: 1.45 },
    },
    mistyBlue: {
      about: 'A cool pre-dawn indigo and silver-mist warmup with slow, deep spine folds and delicate drifting dew.',
      colors: ['#7ec4ff', '#253252', '#a8f0e8', '#f5fbff'],
      speed: 0.78,
      params: { foldDepth: 1.25, rollSpeed: 0.65, glintSize: 0.75, dewCount: 18, sunSize: 0.8 },
    },
    briskWarmup: {
      about: 'An energetic coral-and-violet morning stretch with brisk spine rolls and abundant sparkling dew.',
      colors: ['#ff7597', '#3a224d', '#ffd166', '#fff7f0'],
      speed: 1.3,
      params: { rollSpeed: 1.8, dewCount: 28, glintSize: 1.25, ribbonWidth: 1.4 },
    },
    stillSilhouette: {
      about: 'A quiet, minimalist dawn silhouette with no spine ribbon and gentle dew around a shallow bow.',
      volume: 0.55,
      params: { foldDepth: 0.55, dewCount: 7, glintSize: 0.75, sunSize: 1.15 },
      parts: { spineRibbon: { off: true } },
    },
    rainbowDew: {
      about: 'Rainbow glints shimmer on dewy grass beneath a golden sunrise.',
      colors: ['#ffc75c', '#163e39', '#ff7548', '#fff8dc'],
      speed: 0.8,
      gravity: 0.14,
      glow: 0.46,
      scale: 1.22,
      density: 1.36,
      params: { sunSize: 1.04, rimGlow: 0.85, dewCount: 29, rollSpeed: 0.45, glintSize: 1.45 },
      parts: {
        practitioner: { off: true },
        spineRibbon: { off: true },
        dewLift: { colors: ['#7926ff', '#009aff', '#10e8ad', '#fff323'], offset: [-0.1, -0.17] },
        dewSettle: { colors: ['#ff8420', '#c21aff', '#ff2845', '#ff39af'], offset: [0.12, -0.7], size: 1.12 },
      },
    },
    greenDewHover: {
      about: 'Luminous green dew sparks and emerald motes hovering gently across midair on their own.',
      colors: ['#18c948', '#0c6e32', '#64e854', '#b8ffc4'],
      speed: 0.65,
      gravity: 0.12,
      glow: 1.15,
      scale: 1.5,
      density: 1.7,
      params: { dewCount: 32, rollSpeed: 0.85, glintSize: 1.45 },
      parts: {
        dawnSun: { off: true },
        practitioner: { off: true },
        spineRibbon: { off: true },
        dewLift: { offset: [-0.12, 0.44], size: 1.35 },
        dewSettle: { offset: [0.16, -0.14], speed: 0.65, size: 0.92 },
      },
    },
    pinkStageDawn: {
      about: 'A rosy pink sunrise glowing behind a deep violet stage silhouette with bold backlit rim light and a clean figure.',
      colors: ['#ff86bf', '#1a0e22', '#ff5fa8', '#ffe6f2'],
      speed: 0.9,
      glow: 0.42,
      params: { sunSize: 1.5, rimGlow: 1.6, dewCount: 16, glintSize: 1.15, foldDepth: 1.05, rollSpeed: 0.85 },
      parts: { spineRibbon: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
