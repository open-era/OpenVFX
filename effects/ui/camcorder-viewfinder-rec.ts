import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  camcorderBrackets,
  camcorderLockWave,
  camcorderRecTally,
  camcorderReticle,
} from '../../shapes/ui-camcorder-viewfinder-rec.ts';

type Params =
  | 'bracketLength'
  | 'frameInset'
  | 'lockSpeed'
  | 'bracketWidth'
  | 'flashStrength'
  | 'reticleScale'
  | 'tallyScale'
  | 'lockSparks';

/** Total one-shot duration: brisk slide-in, crisp lock flash, steady viewfinder hold, clean shutter exit. */
const DURATION = 1.45;
/** 4:3 classic camcorder eyepiece aspect ratio. */
const ASPECT_43 = 0.75;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const armLen = fx.p.bracketLength;
  const insetW = fx.p.frameInset;
  const speed = fx.p.lockSpeed;
  const widthMul = fx.p.bracketWidth;
  const flashGain = calm ? fx.p.flashStrength * 0.25 : fx.p.flashStrength;
  const retScale = fx.p.reticleScale;
  const tallyMul = fx.p.tallyScale;
  const sparks = fx.p.lockSparks;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // Lock moment shifts cleanly with lockSpeed (0.14 s at speed 2 -> 0.44 s at speed 0.5; 0.26 s at default 1).
  const lockAt = Math.max(0.12, Math.min(0.46, 0.26 / speed));
  const lockU = lockAt / DURATION;

  // Frame quad sized with generous headroom around the 4:3 frame (halfW = 0.62 inside quad).
  const quadX = insetW / 0.62;
  const quadY = quadX; // Square quad keeps uv distances isotropic; 4:3 height is 0.62 * 0.75 = 0.465!
  const uvHalfW = 0.62;
  const uvHalfH = uvHalfW * ASPECT_43;

  // Exit finishes cleanly by u = 0.85 (1.23 s) so even 12 fps pixel art is 100% spotless before 1.31 s and 1.45 s.
  const exitCurve = (u: number, startU = 0.72, endU = 0.84): number => {
    if (u <= startU) return 1;
    if (u >= endU) return 0;
    const v = 1 - ease.in((u - startU) / (endU - startU));
    return flat && v < 0.24 ? 0 : v;
  };

  // ---- 1. Four L-shaped viewfinder corner brackets (part: 'brackets')
  // Slide smoothly inward from the eyepiece rim onto the 4:3 corners, flash on lock, hold, then thin cleanly out.
  fx.shape(camcorderBrackets, {
    name: 'brackets',
    dur: DURATION,
    size: [quadX, quadY],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.55,
    alpha: (u) => (u >= 0.86 ? 0 : 1),
    p: {
      halfW: uvHalfW,
      halfH: uvHalfH,
      arm: armLen,
      thick: (u) => {
        const enter = u < 0.05 ? ease.out(u / 0.05) : 1;
        return widthMul * enter * exitCurve(u, 0.72, 0.84);
      },
      slide: (u) => {
        if (calm) return u < lockU ? 0.24 * (1 - ease.outCubic(u / lockU)) : 0;
        if (u < lockU) return 1 - ease.outBack(u / lockU);
        return 0;
      },
      flash: (u) => {
        if (u < lockU) return 0;
        const p = (u - lockU) / 0.16;
        return p >= 1 ? 0 : flashGain * (1 - ease.out(p));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Top-left REC tally lamp, timecode bars & top-right battery cells (part: 'recTally')
  // Snaps ON right as the corner brackets lock, pulses once during hold, then shrinks cleanly out.
  fx.shape(camcorderRecTally, {
    name: 'recTally',
    at: lockAt * 0.85,
    dur: DURATION - lockAt * 0.85,
    size: [quadX, quadY],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.72,
    alpha: (u) => (u >= 0.85 ? 0 : 1),
    p: {
      halfW: uvHalfW,
      halfH: uvHalfH,
      scale: (u) => {
        const pop = u < 0.12 ? 0.35 + 0.65 * ease.outBack(u / 0.12) : 1;
        return tallyMul * pop * exitCurve(u, 0.70, 0.82);
      },
      pulse: (u) => (calm ? 0.85 : 0.6 + 0.4 * Math.cos(u * TAU * 1.5)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Central focus reticle & inner focus box ticks (part: 'crosshair')
  const retQuad = insetW * 0.78;
  fx.shape(camcorderReticle, {
    name: 'crosshair',
    at: lockAt * 0.35,
    dur: DURATION - lockAt * 0.35,
    size: [retQuad, retQuad],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.5,
    alpha: (u) => (u >= 0.85 ? 0 : 1),
    p: {
      scale: (u) => {
        const settle = u < 0.22 ? 1.24 - 0.24 * ease.outCubic(u / 0.22) : 1;
        return retScale * settle * exitCurve(u, 0.71, 0.83);
      },
      flash: (u) => {
        const lockRel = (lockAt * 0.65) / (DURATION - lockAt * 0.35);
        if (u < lockRel) return 0;
        const p = (u - lockRel) / 0.18;
        return p >= 1 ? 0 : flashGain * (1 - ease.out(p));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Pale 4:3 rectangular lock-confirmation wave & brief light pulse (part: 'lockFlash')
  const waveDur = 0.28;
  const waveQuad = quadX * 1.15;
  fx.shape(camcorderLockWave, {
    name: 'lockFlash',
    at: lockAt,
    dur: waveDur,
    size: [waveQuad, waveQuad],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : calm ? keys([0, 0.48], [0.25, 0.35], [1, 0]) : keys([0, 0.95], [0.25, 0.8], [1, 0]),
    p: {
      halfW: (u) => (uvHalfW + (0.14 * flashGain + 0.04) * ease.outCubic(u)) / 1.15,
      halfH: (u) => ((uvHalfW + (0.14 * flashGain + 0.04) * ease.outCubic(u)) * ASPECT_43) / 1.15,
      width: (u) => {
        const baseW = (0.036 + 0.024 * flashGain) * (flat ? 1.15 : 1);
        return u >= 0.88 ? 0 : baseW * (1 - ease.out(u / 0.88));
      },
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'lockFlash',
    at: lockAt,
    dur: 0.32,
    color: 'core',
    intensity: (u) => 0.85 * flashGain * bump(0.18)(u),
    radius: insetW * 2.2 + 1,
  });

  // ---- 5. Crisp optical lock sparks & buoyant eyepiece dust glints at the four corners (part: 'cornerSparks')
  if (sparks > 0) {
    const cornerCount = Math.max(1, Math.round(sparks * 0.25 * k));
    const insetH = insetW * ASPECT_43;
    const corners: readonly (readonly [number, number, number])[] = [
      [-insetW, insetH, (3 * Math.PI) / 4],
      [insetW, insetH, Math.PI / 4],
      [-insetW, -insetH, (-3 * Math.PI) / 4],
      [insetW, -insetH, -Math.PI / 4],
    ];

    for (const [cx, cy, ang] of corners) {
      // Crisp lock sparks flicking diagonally off each locked corner with real positive gravity.
      fx.sprites({
        name: 'cornerSparks',
        at: lockAt,
        sprite: 'spark',
        count: cornerCount,
        emit: 0.03,
        life: [0.22, 0.38],
        from: { shape: 'point', at: [cx, cy] },
        dir: ang,
        spread: 0.65,
        speed: [0.9 * (0.7 + 0.3 * flashGain), 1.85 * (0.7 + 0.3 * flashGain)],
        drag: 2.8,
        gravity: 3.8,
        size: [0.055, 0.088],
        aspect: pix ? [1, 1.4] : [2.0, 3.4],
        sizeOver: keys([0, 0.8], [0.18, 1], [0.75, 0.6], [1, 0]),
        alphaOver: pix ? undefined : fade(0.05, 0.4),
        color: ['core', 'accent', 'primary'],
        glow: flat ? 0 : 0.9,
      });
    }

    // Subtle buoyant optical dust glints drifting gently upward across the eyepiece after lock (negative gravity).
    fx.sprites({
      name: 'cornerSparks',
      at: lockAt + 0.04,
      sprite: 'mote',
      count: Math.max(2, Math.round(sparks * 0.45 * k)),
      emit: 0.24,
      life: [0.32, 0.56],
      from: { shape: 'box', w: insetW * 1.75, h: insetH * 1.5, at: [0, 0] },
      dir: Math.PI / 2,
      spread: 0.7,
      speed: [0.18, 0.45],
      drag: 1.4,
      gravity: -1.0,
      size: [0.052, 0.082],
      sizeOver: pix ? keys([0, 0.4], [0.25, 1], [0.75, 0.65], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.12, 0.45),
      color: ['core', 'secondary'],
      glow: flat ? 0 : 0.75,
    });
  }

  // ---- Audio, signal & crisp shutter feel
  fx.signal('locked', lockAt);
  fx.sound('whoosh', { volume: 0.32, pitch: 1.35 });
  fx.sound('pop', { at: lockAt, volume: 0.58, pitch: 1.3 });
  fx.sound('sparkle', { at: lockAt + 0.02, volume: 0.34, pitch: 1.45 });
  if (!calm) {
    fx.feel({ at: lockAt, shake: 0.045, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'ui.camcorder-viewfinder-rec',
  title: 'Camcorder Viewfinder Rec',
  category: 'ui',
  kind: 'hud',
  objects: [],
  source: 'camcorder-viewfinder-rec/corner-bracket-frame-lock',
  use: 'A retro camcorder viewfinder snaps onto a target or shot: four corner brackets slide inward, lock with a pale flash and light the corner REC tally before clearing.',
  find: {
    en: [
      'camcorder',
      'viewfinder',
      'rec',
      'corner brackets',
      'camera lock',
      'record frame',
      'vhs hud',
      'focus lock',
      'recording overlay',
      'eyepiece',
    ],
    zh: ['摄像机取景框', '录像框', '四角边框', '对焦锁定', '录制指示灯', '复古录像', '取景器'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  extentMax: 4.1,
  params: {
    bracketLength: {
      default: 0.4,
      min: 0.18,
      max: 0.56,
      about: 'Arm length of each L-shaped corner bracket as a share of the viewfinder edge.',
    },
    frameInset: {
      default: 1.55,
      min: 0.95,
      max: 2.2,
      about: 'Half-width of the locked 4:3 camcorder viewfinder frame, in units.',
    },
    lockSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'How quickly the four corner brackets slide inward and snap to lock; 2 locks twice as fast.',
    },
    bracketWidth: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'Stroke thickness of the four viewfinder corner brackets and inner framing ticks.',
    },
    flashStrength: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Brightness and spread of the pale lock flash and rectangular lock wave on snap.',
    },
    reticleScale: {
      default: 1,
      min: 0.45,
      max: 1.7,
      about: 'Scale of the central viewfinder focus crosshair and four focus-box corner ticks.',
    },
    tallyScale: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Size of the top-left REC tally lamp, timecode bars and top-right battery cells.',
    },
    lockSparks: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Crisp corner lock sparks and floating eyepiece glints emitted on lock; 0 for none.',
    },
  },
  variants: {
    vhsRec: {
      about: 'Classic 1980s home-video viewfinder with pale silver-white brackets, vivid red REC lamp and crisp lock flash.',
      colors: ['#e2e8f0', '#64748b', '#ff2e3b', '#ffffff'],
      params: { bracketLength: 0.38, lockSpeed: 1.2, flashStrength: 1.35, tallyScale: 1.35 },
    },
    amberHandycam: {
      about: 'Warm amber-gold vintage tape eyepiece with thick brackets, bold focus crosshair and glowing lock sparks.',
      colors: ['#ffb84d', '#8c5318', '#ffe88a', '#fff6d6'],
      params: { bracketWidth: 1.45, reticleScale: 1.3, tallyScale: 1.2, lockSparks: 14 },
    },
    nightVision: {
      about: 'Phosphor-green low-light camcorder viewfinder with wide framing, long slim brackets and subtle sparks.',
      colors: ['#42f584', '#1b7a42', '#d2ff5c', '#ecfff2'],
      params: { frameInset: 1.95, bracketLength: 0.48, bracketWidth: 0.75, lockSpeed: 0.85, lockSparks: 6 },
    },
    macroLock: {
      about: 'A tight, rapid close-up focus lock with an oversized central crosshair and no record tally.',
      colors: ['#52d4ff', '#2a5aa8', '#ff5cc4', '#ffffff'],
      params: { frameInset: 1.05, lockSpeed: 1.85, reticleScale: 1.55, lockSparks: 16 },
      parts: { recTally: { off: true } },
      pitch: 1.2,
    },
    cleanSlate: {
      about: 'Minimal broadcast framing brackets locking quietly without sparks or center crosshair, for clean cuts.',
      colors: ['#cbd5e1', '#475569', '#38bdf8', '#ffffff'],
      params: { bracketLength: 0.28, flashStrength: 0.55, lockSparks: 0 },
      parts: { crosshair: { off: true }, cornerSparks: { off: true } },
      shake: 0,
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
