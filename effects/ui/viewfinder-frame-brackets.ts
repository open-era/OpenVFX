import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  viewfinderBrackets,
  viewfinderCrosshair,
  viewfinderScaleTicks,
} from '../../shapes/ui-viewfinder-frame-brackets.ts';

type Param =
  | 'bracketSize'
  | 'snapSpeed'
  | 'armLength'
  | 'thickness'
  | 'overshoot'
  | 'aspect'
  | 'rulerMarks'
  | 'glints'
  | 'sparks';

const DURATION = 0.98;
// All layers close cleanly before this share so stepped themes (12 fps pixel, 15 fps toon) end spotless with no pop.
const END_SHARE = 0.85;
// Target locked box sits at 0.48 of its quad so initial fly-in (0.76) + overshoot + halo never clip the quad border.
const BOX_LOCK = 0.48;
const BOX_START = 0.76;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildViewfinder(fx: Fx<Param>, calm: boolean): void {
  const { bracketSize, snapSpeed, armLength, thickness, overshoot, aspect, rulerMarks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const endTime = DURATION * END_SHARE;
  const lockAt = DURATION * snapSpeed;
  const holdEnd = Math.max(lockAt + 0.34, DURATION * 0.72);

  // Frame quad half-extents scaled by bracketSize and aspect (keeping geometric mean near bracketSize).
  const ax = Math.sqrt(aspect);
  const ay = 1 / ax;
  const frameW = (bracketSize / BOX_LOCK) * ax * (0.88 + 0.12 * k);
  const frameH = (bracketSize / BOX_LOCK) * ay * (0.88 + 0.12 * k);
  // World-space locked corner half-coordinates for particles and diagonal snap trails.
  const lockX = frameW * BOX_LOCK;
  const lockY = frameH * BOX_LOCK;
  const startX = frameW * BOX_START;
  const startY = frameH * BOX_START;

  // 1. Four L-shaped corner brackets flying in from the frame edges, settling with a crisp overshoot, then releasing.
  const bracketDur = endTime;
  const uLock = lockAt / bracketDur;
  const uSettle = Math.min(0.95, (lockAt + 0.13) / bracketDur);
  const uHoldEnd = Math.min(0.84, holdEnd / bracketDur);
  const baseThick = thickness * (flat ? Math.min(1.4, fx.look.chunk) : 1);

  const boxCurve = (u: number): number => {
    if (calm) return BOX_LOCK;
    if (u < uLock) {
      const p = ease.outCubic(u / Math.max(0.01, uLock));
      return lerp(BOX_START, BOX_LOCK - overshoot * 0.14, p);
    }
    if (u < uSettle) {
      const p = (u - uLock) / Math.max(0.01, uSettle - uLock);
      return lerp(BOX_LOCK - overshoot * 0.14, BOX_LOCK, ease.outCubic(p));
    }
    if (u < uHoldEnd) return BOX_LOCK;
    const p = Math.min(1, (u - uHoldEnd) / Math.max(0.01, 1 - uHoldEnd));
    return lerp(BOX_LOCK, BOX_LOCK + 0.16, ease.in(p));
  };

  const thickCurve = (u: number): number => {
    if (u < uHoldEnd) return baseThick;
    const p = Math.min(1, (u - uHoldEnd) / Math.max(0.01, 0.92 - uHoldEnd));
    const w = baseThick * (1 - ease.in(p));
    return flat && w < 0.028 ? 0 : Math.max(0, w);
  };

  const lockPulse = keys([0, 0], [Math.max(0.01, uLock - 0.02), 0], [uLock + 0.02, 1], [uSettle + 0.08, 0.25], [uHoldEnd, 0]);

  fx.shape(viewfinderBrackets, {
    name: 'brackets',
    dur: bracketDur,
    size: [frameW, frameH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.82 : 0.1,
    alpha: flat ? 1 : keys([0, calm ? 0 : 0.72], [Math.min(0.1, uLock * 0.45), 1], [uHoldEnd, 1], [0.95, 0]),
    p: {
      box: boxCurve,
      arm: armLength * 1.45,
      thick: thickCurve,
      lock: calm ? 0.25 : lockPulse,
      px,
    },
  });

  // 2. Diagonal snap-in motion trails racing inward behind the four corner brackets (short, crisp, gone at lock).
  const trailDur = Math.max(0.16, lockAt + 0.09);
  const trailW = Math.min(0.28, Math.max(0.1, bracketSize * thickness * 2.0));
  const corners: readonly [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [sx, sy] of corners) {
    fx.ribbon({
      name: 'snapTrails',
      dur: trailDur,
      path: (s) => [lerp(sx * startX, sx * lockX, s), lerp(sy * startY, sy * lockY, s)],
      head: calm ? 0.85 : ramp(0.08, 1, ease.outCubic),
      tail: calm ? 0.15 : keys([0, 0], [0.35, 0], [0.9, 1]),
      width: keys([0, trailW * 0.9], [0.35, trailW], [0.88, 0]),
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55,
      color: own('snapTrails') ? ['secondary', 'primary', 'primary'] : soft ? ['secondary', 'primary', 'accent'] : 'secondary',
      alpha: flat ? 1 : fall(0.6),
      glow: soft ? 0.8 : 0.1,
      segments: 12,
    });
  }

  // 3. Central crosshair ticks & inner autofocus confirmation square snapping on at focus lock.
  const crossAt = Math.max(0.02, lockAt - 0.03);
  const crossDur = Math.max(0.28, endTime - crossAt - 0.04);
  const crossHoldU = Math.min(0.8, Math.max(0.45, (holdEnd - crossAt) / crossDur));
  const crossQuad = Math.min(lockX, lockY) * 0.88;
  const crossBaseW = Math.min(0.1, 0.056 * (flat ? Math.min(1.45, fx.look.chunk) : 1));
  fx.shape(viewfinderCrosshair, {
    name: 'crosshair',
    at: crossAt,
    dur: crossDur,
    size: crossQuad,
    color: 'accent',
    color2: 'secondary',
    color3: hot('crosshair'),
    glow: soft ? 0.85 : 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [crossHoldU, 1], [0.94, 0]),
    p: {
      scale: calm ? 0.92 : keys([0, 1.12], [0.16, 0.92], [0.28, 1], [crossHoldU, 1], [0.94, 0.72]),
      thick: (u) => {
        if (u < crossHoldU) return crossBaseW;
        const p = Math.min(1, (u - crossHoldU) / Math.max(0.01, 0.9 - crossHoldU));
        const w = crossBaseW * (1 - ease.in(p));
        return flat && w < 0.028 ? 0 : Math.max(0, w);
      },
      lock: calm ? 0.2 : keys([0, 0], [0.12, 1], [0.45, 0.25], [1, 0]),
      px,
    },
  });

  // 4. Graduated optical exposure/distance ruler ticks flanking the locked frame edges.
  if (rulerMarks > 0.02) {
    const rulerAt = lockAt;
    const rulerDur = Math.max(0.26, endTime - rulerAt - 0.05);
    const rulerHoldU = Math.min(0.78, Math.max(0.45, (holdEnd - rulerAt) / rulerDur));
    const rulerW = Math.min(0.068, 0.036 * (flat ? Math.min(1.45, fx.look.chunk) : 1));
    fx.shape(viewfinderScaleTicks, {
      name: 'rulerTicks',
      at: rulerAt,
      dur: rulerDur,
      size: [frameW, frameH],
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow: soft ? 0.65 : 0.1,
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.95], [rulerHoldU, 0.95], [0.94, 0]),
      p: {
        edge: BOX_LOCK + 0.11,
        thick: (u) => {
          if (u < rulerHoldU) return rulerW;
          const p = Math.min(1, (u - rulerHoldU) / Math.max(0.01, 0.88 - rulerHoldU));
          const w = rulerW * (1 - ease.in(p));
          return flat && w < 0.024 ? 0 : Math.max(0, w);
        },
        weight: rulerMarks,
        px,
      },
    });
  }

  // 5. Crisp autofocus lock confirmation pulse ring expanding outward on acquisition.
  const ringAt = lockAt;
  const ringDur = 0.28;
  const ringSize = Math.max(lockX, lockY) * 1.15;
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      at: ringAt,
      dur: ringDur,
      size: ringSize,
      color: 'accent',
      color2: hot('lockRing'),
      glow: 0,
      p: {
        radius: ramp(0.28, 0.88, ease.outCubic),
        width: (u) => {
          const w = 0.095 * (1 - ease.in(Math.min(1, u / 0.86)));
          return w < 0.02 ? 0 : w;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      at: ringAt,
      dur: ringDur,
      size: ringSize * 1.18,
      color: 'accent',
      color2: hot('lockRing'),
      alpha: keys([0, 0.85], [0.45, 0.65], [0.92, 0]),
      glow: 0.9,
      p: {
        radius: ramp(0.24, 0.78, ease.outCubic),
        width: ramp(0.075, 0.015, ease.out),
        bloom: 0.75,
      },
    });
  }

  // 6. Focus-peaking optical glints popping right at the four locked corners and lifting gently.
  if (fx.p.glints >= 1) {
    const perCorner = Math.max(1, (fx.p.glints * n) / 4);
    for (const [sx, sy] of corners) {
      fx.sprites({
        name: 'focusGlints',
        sprite: 'flare',
        at: lockAt,
        count: perCorner,
        emit: 0.06,
        life: [0.22, 0.42],
        from: { shape: 'disc', r: 0.14, at: [sx * lockX, sy * lockY] },
        spread: 6.28,
        speed: [0.35 * k, 1.1 * k],
        drag: 2.8,
        gravity: -1.6,
        size: [0.09, 0.16],
        sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.7, 0.85], [1, 0]),
        alphaOver: pix ? undefined : fall(0.5),
        color: own('focusGlints') ? ['primary', 'accent'] : soft ? ['core', 'accent'] : ['accent', 'primary'],
        glow: soft ? 0.92 : 0.15,
      });
    }
  }

  // 7. Crisp shutter-snap spark ticks flicking off the locked brackets under real gravity.
  if (fx.p.sparks >= 1) {
    const jitter = fx.rand.range(-0.15, 0.15);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: lockAt,
      count: fx.p.sparks * n,
      emit: 0.04,
      life: [0.18, 0.38],
      from: { shape: 'ring', r: Math.min(lockX, lockY) * 0.92 },
      dir: jitter,
      spread: 6.28,
      speed: [1.8 * k, 4.4 * k],
      drag: 3.6,
      gravity: 6.5,
      size: pix ? [0.06, 0.095] : [0.06, 0.1],
      aspect: pix ? [1, 1.2] : [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.72, 0.78], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fall(0.45),
      color: own('sparks') ? ['primary', 'secondary', 'accent'] : ['primary', 'accent', 'secondary'],
      glow: 1,
    });
  }

  // 8. Soft optical confirmation light peaking on focus acquisition.
  fx.light({
    name: 'light',
    at: lockAt * 0.6,
    dur: Math.max(0.3, endTime - lockAt * 0.6 - 0.05),
    color: 'primary',
    intensity: keys([0, 0.2], [0.18, 1.8 * k], [0.55, 0.9 * k], [1, 0]),
    radius: Math.max(3.5, bracketSize * 2.8),
  });

  if (!calm) {
    fx.feel({ at: lockAt, shake: 0.09, zoom: 0.025 });
  }
  fx.sound('whoosh', { at: 0, pitch: 1.35, volume: 0.45 });
  fx.sound('pop', { at: lockAt, pitch: 1.5, volume: 0.75 });
  fx.sound('sparkle', { at: lockAt + 0.03, pitch: 1.35, volume: 0.65 });
}

export default defineEffect({
  id: 'ui.viewfinder-frame-brackets',
  title: 'Viewfinder Frame Brackets',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'Frame and acquire a subject in photo mode, scan mode or HUD lock-on: four corner brackets fly in from the edges, snap shut with a brief overshoot and hold cleanly.',
  find: {
    en: ['viewfinder', 'frame brackets', 'corner brackets', 'focus lock', 'camera reticle', 'target lock', 'photo mode'],
    zh: ['取景框', '对焦框', '四角边框', '锁定准星', '镜头对焦'],
  },
  events: ['ui.select', 'ui.confirm', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 5.9,
  elemental: true,
  params: {
    bracketSize: {
      default: 1.25,
      min: 0.65,
      max: 2.1,
      about: 'Half-size of the locked viewfinder frame in units; 1.25 frames a character or moving subject.',
    },
    snapSpeed: {
      default: 0.22,
      min: 0.1,
      max: 0.38,
      about: 'Share of the duration the four corner brackets take to fly in and snap shut: 0.10 locks rapidly, 0.38 glides in smoothly.',
    },
    armLength: {
      default: 0.34,
      min: 0.16,
      max: 0.56,
      about: 'Length of each L-shaped corner bracket arm as a share of the frame side: 0.16 draws tight corners, 0.56 nearly closes the box.',
    },
    thickness: {
      default: 0.06,
      min: 0.032,
      max: 0.1,
      about: 'Stroke thickness of the corner brackets as a share of the frame quad.',
    },
    overshoot: {
      default: 0.16,
      min: 0,
      max: 0.36,
      about: 'How far the corner brackets overshoot past the subject before settling into lock; 0 settles smoothly with no bounce.',
    },
    aspect: {
      default: 1.25,
      min: 0.75,
      max: 1.75,
      about: 'Width-to-height ratio of the viewfinder frame: 1 is a square focus box, 1.75 a wide 16:9 cinema frame.',
    },
    rulerMarks: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Prominence of the optical distance ruler ticks along the frame edges; 0 for none.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Focus-peaking optical glints popping at the four locked corners; 0 for none.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Crisp shutter-snap spark ticks flicking off the brackets on lock; 0 for none.',
    },
  },
  variants: {
    autofocusGreen: {
      about: 'A classic camera autofocus lock: crisp emerald-green brackets snapping sharply onto a square focus box with bright focus-peaking glints.',
      colors: ['#22f078', '#0d6e42', '#d6ffea'],
      params: { aspect: 1, snapSpeed: 0.16, overshoot: 0.22, glints: 22 },
    },
    cinemaScope: {
      about: 'A wide anamorphic photo-mode viewfinder: warm amber-gold brackets framing a 16:9 subject with prominent ruler ticks and no shutter sparks.',
      colors: ['#ffbe3b', '#8f4a0c', '#fff0b3'],
      params: { aspect: 1.7, bracketSize: 1.6, armLength: 0.44, rulerMarks: 1.6, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    targetLock: {
      about: 'An urgent tactical lock-on reticle: vivid crimson brackets snapping fast with heavy overshoot, a bold lock ring and crisp sparks.',
      colors: ['#ff2e4c', '#6e0d24', '#ffd04a'],
      speed: 1.25,
      params: { snapSpeed: 0.12, overshoot: 0.34, thickness: 0.082, sparks: 24 },
      shake: 1.5,
    },
    portraitCrop: {
      about: 'A tall portrait framing reticle: cool cyan-cobalt brackets settling gently with slim arms and ruler marks switched off.',
      colors: ['#4ce6ff', '#1b4f9c', '#e0f8ff'],
      speed: 0.85,
      params: { aspect: 0.78, armLength: 0.24, overshoot: 0.06, rulerMarks: 0 },
      parts: { rulerTicks: { off: true } },
    },
    stealthMinimal: {
      about: 'A clean minimalist HUD lock: compact silver-blue corner ticks with snap trails, glints and sparks turned off.',
      colors: ['#dce8ff', '#526d99', '#7ad8ff'],
      params: { bracketSize: 0.9, armLength: 0.2, thickness: 0.04, glints: 0, sparks: 0 },
      parts: { snapTrails: { off: true }, focusGlints: { off: true }, sparks: { off: true } },
    },
  },
  source: 'viewfinder-frame-brackets/viewfinder-corner-bracket-snap',
  build(fx) {
    buildViewfinder(fx, false);
  },
  reduced(fx) {
    buildViewfinder(fx, true);
  },
});
