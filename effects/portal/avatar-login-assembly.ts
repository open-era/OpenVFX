import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  loginGateFrame,
  loginPortalField,
  waitingAvatarSilhouette,
} from '../../shapes/portal-avatar-login-assembly.ts';

type Params =
  | 'frameHeight'
  | 'frameGlow'
  | 'riseSpeed'
  | 'frameWidth'
  | 'edgeThickness'
  | 'fieldOpacity'
  | 'columnCount'
  | 'sparkCount';

const DURATION = 1.8;

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.frameHeight;
  const glowStr = fx.p.frameGlow;
  const rSpeed = fx.p.riseSpeed;
  const width = fx.p.frameWidth;
  const edgeTh = fx.p.edgeThickness;
  const fieldStr = fx.p.fieldOpacity;
  const cols = Math.max(4, Math.min(11, Math.round(fx.p.columnCount)));
  const sparks = fx.p.sparkCount;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // Choreography milestones inside DURATION = 1.80 s (riseSpeed accelerates or slows the gate rise & lock!):
  const riseDur = clamp01(0.46 / rSpeed) * 0.92; // ~0.24..0.76 s
  const lockStart = riseDur * 0.82;
  const lockDur = Math.max(0.14, 0.22 / Math.sqrt(rSpeed));
  const lockAt = Math.min(1.02, lockStart + lockDur); // moment top bar snaps shut!
  const EXIT_START = 1.36;
  const MAIN_DUR = 1.64; // finishes cleanly 0.16 s before DURATION = 1.80 s (zero ghosts!)

  // World-space framing: doorway centred around y = 0, floor threshold at bottom sill.
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const floorY = -halfH;

  // Generous quad headroom so outer glow halos never clip on any border.
  const frameQuadW = halfW / 0.62;
  const frameQuadH = halfH / 0.72;
  const uvHalfW = halfW / frameQuadW; // 0.62
  const uvHalfH = halfH / frameQuadH; // 0.72
  const uvThick = ((flat ? 0.088 : 0.068) * edgeTh) * (1.35 / Math.max(width, 0.85)) * 0.92;

  const frameRise = (u: number): number => {
    const t = u * MAIN_DUR;
    return ease.outCubic(clamp01(t / Math.max(0.12, riseDur)));
  };
  const topLockCurve = (u: number): number => {
    const t = u * MAIN_DUR;
    if (t <= lockStart) return 0;
    return ease.outCubic(clamp01((t - lockStart) / Math.max(0.08, lockDur)));
  };
  const lockFlashCurve = (u: number): number => {
    const t = u * MAIN_DUR;
    if (t < lockAt - 0.05 || t > lockAt + 0.34) return 0;
    return bump(0.24)(clamp01((t - (lockAt - 0.05)) / 0.39));
  };
  const frameOpen = (u: number): number => {
    const t = u * MAIN_DUR;
    if (t < 0.07) return ease.outCubic(t / 0.07);
    if (t > EXIT_START) return 1 - ease.inCubic(clamp01((t - EXIT_START) / (MAIN_DUR - EXIT_START)));
    return 1;
  };

  // ---- 1. Lobby floor threshold ring (floorThreshold): tight grounded pad hugging the doorway base cleanly in 2D & side-view.
  const ringQuad = halfW * 1.48;
  if (flat) {
    fx.shape(solidRing, {
      name: 'floorThreshold',
      space: 'ground',
      at: 0,
      dur: MAIN_DUR - 0.04,
      pos: [0, floorY + 0.06],
      size: ringQuad,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: keys([0, 0.22], [0.16, 0.62], [0.80, 0.64], [0.95, 0.14], [1, 0]),
        width: keys([0, 0.04], [0.12, 0.135], [0.80, 0.125], [0.95, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'floorThreshold',
      space: 'ground',
      at: 0,
      dur: MAIN_DUR - 0.04,
      pos: [0, floorY + 0.06],
      size: ringQuad,
      color: 'accent',
      color2: 'primary',
      alpha: keys([0, 0.1], [0.12, 0.85], [0.76, 0.72], [0.96, 0], [1, 0]),
      glow: 0.72,
      p: {
        radius: keys([0, 0.22], [0.18, 0.62], [0.82, 0.66], [1, 0.48]),
        width: keys([0, 0.13], [0.22, 0.095], [0.80, 0.080], [1, 0.02]),
      },
    });
  }

  // ---- 2. Inner doorway portal veil (portalField): illuminates downward on lock and closes cleanly ahead of frame retract.
  const FIELD_END = MAIN_DUR - 0.10;
  const FIELD_AT = Math.max(0.05, lockAt - 0.04);
  const FIELD_DUR = Math.max(0.25, FIELD_END - FIELD_AT);
  const fieldLit = (u: number): number => {
    const t = u * FIELD_DUR;
    return ease.outCubic(clamp01(t / 0.28));
  };
  const fieldOpen = (u: number): number => {
    const t = FIELD_AT + u * FIELD_DUR;
    if (t > EXIT_START - 0.08) return 1 - ease.inCubic(clamp01((t - (EXIT_START - 0.08)) / (FIELD_END - (EXIT_START - 0.08))));
    return 1;
  };
  fx.shape(loginPortalField, {
    name: 'portalField',
    at: FIELD_AT,
    dur: FIELD_DUR,
    pos: [0, 0],
    size: [frameQuadW, frameQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.1], [0.16, 1], [0.74, 1], [0.96, 0]),
    glow: soft ? 0.52 : 0,
    p: {
      halfW: uvHalfW - uvThick * 0.68,
      halfH: uvHalfH - uvThick * 0.68,
      lit: fieldLit,
      strength: fieldStr,
      glow: glowStr,
      open: fieldOpen,
      solid: flat ? 1 : 0,
    },
  });

  // Soft doorway light shared under portalField.
  fx.light({
    name: 'portalField',
    at: FIELD_AT,
    dur: FIELD_DUR,
    pos: [0, 0.1],
    color: 'primary',
    intensity: (u) => (0.45 + 0.45 * glowStr * fieldStr) * fieldLit(u) * fieldOpen(u),
    radius: Math.max(halfW, halfH) * 1.45,
  });

  // ---- 3. Poised waiting avatar figure behind the illuminated doorway (avatarFigure):
  const FIG_AT = lockAt + 0.03;
  const FIG_END = FIELD_END - 0.04;
  const FIG_DUR = Math.max(0.24, FIG_END - FIG_AT);
  const figOpen = (u: number): number => {
    const t = u * FIG_DUR;
    if (t < 0.22) return ease.outCubic(t / 0.22);
    if (t > FIG_DUR - 0.24) return 1 - ease.inCubic(clamp01((t - (FIG_DUR - 0.24)) / 0.24));
    return 1;
  };
  // Keep the waiting avatar's silhouette proportions balanced even on extreme narrow/wide vary takes.
  const worldFigH = Math.min(halfH * 0.86, halfW * 1.65);
  const worldFigW = Math.min(halfW * 0.74, worldFigH * 0.56);
  fx.shape(waitingAvatarSilhouette, {
    name: 'avatarFigure',
    at: FIG_AT,
    dur: FIG_DUR,
    pos: [0, 0],
    size: [frameQuadW, frameQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.05], [0.22, 0.94], [0.72, 0.94], [0.96, 0]),
    glow: soft ? 0.60 : 0,
    p: {
      width: worldFigW / frameQuadW,
      height: worldFigH / frameQuadH,
      columns: cols,
      open: figOpen,
      glow: glowStr,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Tall rectangular gate frame drawing up from the floor & locking at the top (gateFrame):
  const frameHot = fx.recoloured('gateFrame', true) ? 'accent' : 'core';
  fx.shape(loginGateFrame, {
    name: 'gateFrame',
    at: 0,
    dur: MAIN_DUR,
    pos: [0, 0],
    size: [frameQuadW, frameQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: frameHot,
    alpha: flat ? 1 : keys([0, 0.1], [0.06, 1], [0.84, 1], [0.98, 0]),
    glow: soft ? clamp01(0.45 + 0.25 * glowStr) : 0,
    p: {
      halfW: uvHalfW,
      halfH: uvHalfH,
      thick: uvThick,
      rise: frameRise,
      topLock: topLockCurve,
      lockFlash: lockFlashCurve,
      glow: glowStr,
      open: frameOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Twin rising edge-trace light ribbons zipping up both stiles and locking across the top bar (edgeTracers):
  const TRACE_DUR = Math.min(MAIN_DUR - 0.15, lockAt + 0.24);
  const traceW = (flat ? 0.105 : 0.12) * (0.65 + 0.35 * edgeTh) * (coarse ? 1.15 : 1);
  const splitFrac = height / (height + halfW);

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'edgeTracers',
      at: 0.01,
      dur: TRACE_DUR,
      path: (s): Vec2 => {
        if (s <= splitFrac) {
          const v = s / Math.max(splitFrac, 0.05);
          return [side * halfW, floorY + v * height];
        }
        const h = (s - splitFrac) / Math.max(1 - splitFrac, 0.05);
        return [side * halfW * (1 - h), halfH];
      },
      head: ramp(0.05, 1, ease.outCubic),
      tail: keys([0, 0], [0.52, 0.12], [0.92, 0.98], [1, 1]),
      width: keys([0, traceW * 0.5], [0.18, traceW], [0.76, traceW * 0.65], [0.93, 0], [1, 0]),
      taper: (s) => 0.25 + 0.75 * ease.out(s),
      color: ['accent', 'primary', 'core'],
      alpha: flat ? keys([0, 1], [0.91, 1], [0.95, 0]) : keys([0, 0.3], [0.16, 0.95], [0.76, 0.80], [0.95, 0]),
      glow: soft ? clamp01(0.70 + 0.20 * glowStr) : 0,
      segments: 18,
    });
  }

  // ---- 6. Corner lock sparks (falling gravity: 3.6) & rising doorway motes (buoyant gravity: -1.65) (lockSparks):
  if (sparks > 0) {
    const lockN = Math.max(2, Math.round((calm ? 0.5 : 1) * sparks * 0.55 * k));
    const moteN = Math.max(2, Math.round((calm ? 0.5 : 1) * sparks * 0.45 * k));

    fx.sprites({
      name: 'lockSparks',
      at: lockAt,
      emit: 0.08,
      sprite: 'spark',
      count: lockN,
      life: [0.24, 0.48],
      from: { shape: 'line', from: [-halfW * 0.92, halfH - 0.04], to: [halfW * 0.92, halfH - 0.04] },
      dir: -Math.PI * 0.5,
      spread: 2.2,
      speed: [0.55, 1.45],
      drag: 1.9,
      gravity: 3.6,
      size: coarse ? [0.055, 0.09] : [0.052, 0.088],
      aspect: coarse ? [1, 1.35] : [1.4, 2.4],
      sizeOver: fall(0.35, ease.out),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 0.95 : 0.90,
      alphaOver: fall(0.45),
      glow: soft ? 0.9 : 0,
    });

    fx.sprites({
      name: 'lockSparks',
      at: Math.max(0.06, lockAt - 0.14),
      emit: Math.max(0.25, EXIT_START - lockAt - 0.22),
      sprite: 'mote',
      count: moteN,
      life: [0.30, 0.52],
      from: { shape: 'box', w: width * 0.84, h: height * 0.45, at: [0, -height * 0.12] },
      dir: Math.PI * 0.5,
      spread: 0.45,
      speed: [0.22, 0.55],
      drag: 1.4,
      gravity: -1.65,
      size: coarse ? [0.058, 0.095] : [0.052, 0.095],
      sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.1]),
      color: ['accent', 'core', 'primary'],
      alpha: flat ? 0.94 : 0.82,
      alphaOver: fade(0.18, 0.48),
      glow: soft ? 0.84 : 0,
      wobble: calm ? undefined : { amp: 0.10, freq: 2.2 },
    });
  }

  // ---- Audio & subtle tactile camera punch at top-bar lock:
  fx.sound('rise', { at: 0.02, volume: 0.45, pitch: 0.82 + 0.18 * rSpeed });
  fx.sound('portal', { at: lockAt, volume: Math.min(0.95, 0.45 + 0.25 * glowStr), pitch: 1.08 });
  fx.sound('sparkle', { at: FIG_AT + 0.04, volume: 0.38, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: lockAt, shake: 0.04, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'portal.avatar-login-assembly',
  title: 'Avatar login assembly',
  category: 'portal',
  kind: 'growth',
  objects: ['avatarFigure', 'gateFrame'],
  source: 'avatar-login-assembly/login-gate-frame-rise',
  use: 'Play when an avatar or player logs in or spawns in a virtual lobby: a tall rectangular gate frame draws up from the floor, locks its top bar, illuminates its inner field, and reveals a waiting wireframe figure behind it.',
  find: {
    en: [
      'avatar login',
      'login gate',
      'portal frame rise',
      'cyber spawn',
      'digital doorway',
      'wireframe avatar',
      'lobby spawn',
      'holo gate',
    ],
    zh: ['化身登录', '登录传送门', '全息门框', '角色登入', '虚拟大厅', '科幻重生门'],
  },
  events: ['spawn', 'teleport.in'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.0,
  elemental: true,
  params: {
    frameHeight: {
      default: 2.35,
      min: 1.5,
      max: 3.1,
      about: 'Total vertical height of the tall rectangular login gate frame rising from the floor, in units.',
    },
    frameGlow: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Brightness and bloom of the thin glowing edge line, top-bar lock flash, and illuminated inner field.',
    },
    riseSpeed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Speed at which the gate stiles draw upward from the lobby floor and snap the top bar locked.',
    },
    frameWidth: {
      default: 1.35,
      min: 0.85,
      max: 2.0,
      about: 'Horizontal width of the rectangular gate opening and its lobby floor threshold, in units.',
    },
    edgeThickness: {
      default: 1,
      min: 0.5,
      max: 1.9,
      about: 'Thickness of the rectangular gate stiles, top bar, and luminous inner edge line.',
    },
    fieldOpacity: {
      default: 1,
      min: 0.3,
      max: 1.7,
      about: 'Brightness and scanline richness of the inner doorway field once the top bar locks into place.',
    },
    columnCount: {
      default: 7,
      min: 4,
      max: 11,
      about: 'Number of vertical wireframe pixel columns slicing the waiting avatar silhouette; rounded to a whole number.',
    },
    sparkCount: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Corner lock sparks and buoyant portal data motes emitted during gate assembly; 0 for none.',
    },
  },
  variants: {
    cyanLobby: {
      about: 'A crisp dark-lobby virtual login with bright cyan edges, glowing scanline veil, and poised waiting avatar.',
      colors: ['#2be8ff', '#284566', '#c2fbff'],
      params: { frameGlow: 1.3, fieldOpacity: 1.25 },
    },
    emeraldVerify: {
      about: 'A brisk biometric entry gate snapping shut rapidly around an eleven-column emerald avatar with lively sparks.',
      colors: ['#32f096', '#215745', '#d4ffe8'],
      params: { riseSpeed: 1.55, columnCount: 11, sparkCount: 30 },
    },
    amberGuest: {
      about: 'A wide retro amber-gold terminal gate drawing up slowly with thick stiles and a soft dim inner doorway field.',
      colors: ['#ffae38', '#6b4024', '#fff0b3'],
      params: { frameWidth: 1.85, riseSpeed: 0.65, edgeThickness: 1.5, fieldOpacity: 0.55 },
    },
    quietFrame: {
      about: 'A minimalist violet login doorway with thin quiet edges, no lock sparks, and floor threshold switched off.',
      colors: ['#a87dff', '#3f3266', '#e8dcff'],
      params: { frameGlow: 0.55, edgeThickness: 0.65, sparkCount: 0 },
      parts: { floorThreshold: { off: true } },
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
