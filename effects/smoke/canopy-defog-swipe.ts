import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  canopyAcrylicSheen,
  canopyBreathBloom,
  canopyBubbleFrame,
} from '../../shapes/smoke-canopy-defog-swipe.ts';

type Params =
  | 'fogDensity'
  | 'bloomSpread'
  | 'canopyWidth'
  | 'frameRim'
  | 'breathCount'
  | 'runwayGlow'
  | 'beadCount';

/** Crisp entrance & ghost-free retract envelope reaching 0 cleanly before duration ends. */
function canopyScale(u: number, flat: boolean): number {
  if (u <= 0 || u >= 0.94) return 0;
  if (u < 0.08) return ease.outCubic(u / 0.08);
  if (u > 0.81) {
    const t = clamp01((u - 0.81) / 0.13);
    const s = 1 - ease.in(t);
    return flat && s < 0.15 ? 0 : s;
  }
  return 1;
}

/** Two-stage condensation bloom curve: builds along frame (0.08..0.44), fills center steadily (0.44..0.78), holds. */
function bloomPhase(u: number): number {
  if (u <= 0.08) return 0;
  if (u >= 0.78) return 1;
  const t = (u - 0.08) / 0.7;
  // Steady linear-smooth progression so every frame shows visible condensation spreading inward.
  return 0.65 * t + 0.35 * ease.inOut(t);
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const halfH = 1.14;
  const halfW = fx.p.canopyWidth * 0.56;
  const archWNorm = (fx.p.canopyWidth * 0.47) / halfH;
  const rimNorm = 0.082 * fx.p.frameRim;
  const dur = fx.duration;

  // Per-seed subtle breath plume asymmetry so repeated plays look organic.
  const driftBias = (fx.rand.next() - 0.5) * 0.18;

  const bodyAlpha = flat
    ? 1
    : (u: number): number => {
        if (u >= 0.94) return 0;
        return fade(0.06, 0.15)(u / 0.94);
      };
  const sizeX = (u: number): number => halfW * canopyScale(u, flat);
  const sizeY = (u: number): number => halfH * canopyScale(u, flat);

  // 1. Curved taildragger bubble canopy housing & morning grass-strip runway horizon ahead.
  fx.shape(canopyBubbleFrame, {
    name: 'canopyFrame',
    dur,
    size: [sizeX, sizeY],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: bodyAlpha,
    glow: soft ? 0.24 : 0,
    p: {
      archW: archWNorm,
      rimW: rimNorm,
      fogCover: (u) => bloomPhase(u) * clamp01(fx.p.fogDensity * 0.85),
      runwayGlow: fx.p.runwayGlow,
    },
  });
  fx.light({
    name: 'canopyFrame',
    dur: dur * 0.88,
    pos: [0, -0.04],
    color: 'accent',
    intensity: (u) => 0.45 * fx.p.runwayGlow * fade(0.1, 0.25)(u),
    radius: fx.p.canopyWidth * 0.9,
  });

  // 2. Pale condensation breath bloom: thickens along the cold frame first, then fills the middle.
  fx.shape(canopyBreathBloom, {
    name: 'breathBloom',
    dur,
    size: [sizeX, sizeY],
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    alpha: bodyAlpha,
    glow: soft ? 0.36 : 0,
    p: {
      archW: archWNorm,
      rimW: rimNorm,
      phase: bloomPhase,
      density: fx.p.fogDensity,
      spread: fx.p.bloomSpread,
      runwayGlow: fx.p.runwayGlow,
    },
  });

  // 3. Curved acrylic specular highlight sliding gently along the dome contour.
  fx.shape(canopyAcrylicSheen, {
    name: 'acrylicSheen',
    dur,
    size: [sizeX, sizeY],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: bodyAlpha,
    glow: soft ? 0.42 : 0,
    p: {
      archW: archWNorm,
      rimW: rimNorm,
      slide: (u) => (calm ? 0.2 : ease.smooth(u)),
      fogSoft: bloomPhase,
    },
  });

  // 4. Two curling warm breath vapor ribbons rising from the pilot's exhale inside the cold canopy bows.
  const plumeW = (flat ? 0.085 : 0.145) * (0.65 + 0.35 * fx.p.fogDensity);
  const archSpanX = fx.p.canopyWidth * 0.24;
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const swaySign = side * (0.85 + 0.15 * fx.rand.next());
    fx.ribbon({
      name: 'breathPlume',
      at: (0.06 + i * 0.04) * dur,
      dur: 0.48 * dur,
      segments: 18,
      path: (s, u) => {
        const y = -0.34 + s * 0.72;
        const spreadX = swaySign * archSpanX * ease.outCubic(s) * (0.65 + 0.35 * fx.p.bloomSpread);
        const curl = (calm ? 0.02 : 0.06) * Math.sin(s * 5.2 + u * 2.5 + i * 1.9);
        return [driftBias * s + spreadX + curl, y];
      },
      head: (u) => ease.outCubic(clamp01(u * 1.2)),
      tail: (u) => ease.in(clamp01((u - 0.16) / 0.84)),
      width: (u) => {
        const env = flat
          ? keys([0, 0], [0.16, 1], [0.74, 0.8], [0.92, 0.36], [0.921, 0])(u)
          : bump(0.36)(u);
        return plumeW * env;
      },
      taper: (s) => Math.sin(s * Math.PI) * (0.45 + 0.55 * s),
      color: ['core', 'primary', 'secondary'],
      alpha: flat ? 1 : (u) => 0.68 * fade(0.12, 0.4)(u),
      glow: soft ? 0.45 : 0,
    });
  }

  // 5. Soft warm breath vapor puffs rising inside the bubble canopy under buoyant negative gravity.
  const puffSize = (flat ? 0.052 : 0.145) * (0.7 + 0.3 * fx.p.fogDensity);
  const puffSizeOver = flat
    ? keys([0, 0.45], [0.22, 1], [0.72, 0.54], [0.721, 0])
    : keys([0, 0.35], [0.28, 1.15], [1, 0.72]);
  fx.sprites({
    name: 'mistPuffs',
    at: 0.06 * dur,
    emit: 0.32 * dur,
    sprite: flat ? 'mote' : 'puff',
    count: fx.p.breathCount * fx.intensity * (pixel ? 0.75 : 1),
    life: [0.28, 0.44],
    from: { shape: 'box', w: fx.p.canopyWidth * 0.42, h: 0.2, at: [driftBias * 0.5, -0.26] },
    dir: Math.PI * 0.5,
    spread: 0.95,
    speed: calm ? [0.2, 0.55] : [0.42, 1.05],
    drag: 2.1,
    gravity: -1.15,
    wobble: calm ? undefined : { amp: 0.11, freq: 1.6 },
    size: [puffSize * 0.72, puffSize * 1.22],
    rot: pixel ? 0 : [0, TAU],
    sizeOver: puffSizeOver,
    alpha: flat ? 1 : 0.62,
    alphaOver: flat ? fade(0, 0) : fade(0.15, 0.48),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.38 : 0,
  });

  // 6. Tiny gleaming condensation beads forming along the cold canopy frame and trickling down under gravity.
  if (fx.p.beadCount >= 0.5) {
    const beadSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.72, 0.54], [0.721, 0])
      : bump(0.25);
    fx.sprites({
      name: 'condensationBeads',
      at: 0.28 * dur,
      emit: 0.34 * dur,
      sprite: 'mote',
      count: fx.p.beadCount * fx.intensity * (pixel ? 0.8 : 1),
      life: [0.24, 0.38],
      from: { shape: 'arc', r: Math.min(0.68, fx.p.canopyWidth * 0.3), a0: 0.35, a1: Math.PI - 0.35, at: [0, -0.18] },
      dir: -Math.PI * 0.5,
      spread: 0.45,
      speed: [0.1, 0.32],
      drag: 1.6,
      gravity: 2.5,
      size: [0.052, 0.084],
      sizeOver: beadSizeOver,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.78 : 0.12,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.4),
    });
  }

  fx.sound('whoosh', { at: 0.06 * dur, pitch: 0.82, volume: 0.58 });
  fx.sound('rain', { at: 0.28 * dur, pitch: 1.35, volume: 0.34 });
}

export default defineEffect({
  id: 'smoke.canopy-defog-swipe',
  title: 'Canopy Defog Swipe',
  category: 'smoke',
  kind: 'creep',
  objects: ['canopyFrame'],
  source: 'canopy-defog-swipe/taildragger-breath-fog-bloom',
  use: 'A pilot exhales against a cold aircraft bubble canopy, spreading a pale condensation bloom from the frame inward until the runway ahead softens to a gentle glow.',
  find: {
    en: ['canopy fog', 'breath fog', 'cockpit mist', 'bubble canopy', 'defog', 'condensation bloom', 'aircraft windshield'],
    zh: ['座舱起雾', '呼气起雾', '气泡座舱盖', '玻璃冷凝', '除雾', '跑道微光'],
  },
  events: ['ui.select', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: 1.25,
  extent: 1.85,
  extentMax: 2.5,
  params: {
    fogDensity: {
      default: 0.82,
      min: 0.3,
      max: 1.25,
      about: 'How thick and opaque the pale breath-fog bloom builds up across the curved acrylic.',
    },
    bloomSpread: {
      default: 0.85,
      min: 0.35,
      max: 1.25,
      about: 'How far inward from the cold canopy frame the condensation bloom spreads toward the middle.',
    },
    canopyWidth: {
      default: 2.45,
      min: 1.75,
      max: 3.3,
      about: 'Width of the curved taildragger bubble canopy arch, in units.',
    },
    frameRim: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'Thickness of the arched metal canopy frame and lower cockpit sill.',
    },
    breathCount: {
      default: 12,
      min: 3,
      max: 26,
      about: 'How many soft breath vapor wisps curl upward from the pilot toward the glass.',
    },
    runwayGlow: {
      default: 0.85,
      min: 0.25,
      max: 1.4,
      about: 'Brightness of the morning runway horizon glow shining softly through the curved acrylic.',
    },
    beadCount: {
      default: 10,
      min: 0,
      max: 24,
      about: 'How many tiny condensation beads form along the cold frame and trickle down; 0 for none.',
    },
  },
  variants: {
    frostMorning: {
      about: 'A crisp ice-blue winter strip exhale with heavy condensation closing all the way across a wide bubble canopy.',
      colors: ['#7dd8ff', '#2a4670', '#ffe3a3', '#f4fbff'],
      params: { fogDensity: 1.18, bloomSpread: 1.2, canopyWidth: 3.0, beadCount: 20, breathCount: 20 },
    },
    amberDawn: {
      about: 'A warm sunrise runway glow diffusing softly through a thinner golden-rose breath bloom.',
      colors: ['#f5a45b', '#523440', '#ffe066', '#fff5e4'],
      speed: 0.85,
      params: { fogDensity: 0.62, bloomSpread: 0.72, runwayGlow: 1.35, breathCount: 16, beadCount: 8 },
    },
    cockpitQuick: {
      about: 'A compact, brisk puff on a narrow canopy with thick frame bowing and quick condensation.',
      speed: 1.35,
      params: { canopyWidth: 1.85, frameRim: 1.45, fogDensity: 0.95, bloomSpread: 0.95, breathCount: 8, beadCount: 14 },
    },
    dryGlass: {
      about: 'A light, bead-free breath haze with no curved sheen streak, keeping only the subtle frame bloom and runway glow.',
      volume: 0.6,
      params: { fogDensity: 0.48, bloomSpread: 0.52, beadCount: 0, runwayGlow: 1.1 },
      parts: { acrylicSheen: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
