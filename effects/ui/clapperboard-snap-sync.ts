import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { clapperArm, clapperSlate, clapperSyncFlash } from '../../shapes/ui-clapperboard-snap-sync.ts';

type Param =
  | 'armSwingSpeed'
  | 'stripeCount'
  | 'arcHeight'
  | 'boardSize'
  | 'trailWidth'
  | 'blurAmount'
  | 'snapSparks'
  | 'chalkDust';

const DURATION = 1.05;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * `calm` lifts and closes the clapper arm smoothly at a gentler pace with no camera shake or hitstop,
 * keeping every visual part and sound intact.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const W = fx.p.boardSize;
  const stripes = Math.round(fx.p.stripeCount);
  const peakAng = fx.p.arcHeight;
  const swingSpeed = fx.p.armSwingSpeed;
  const blurGain = fx.p.blurAmount;
  const trailW = fx.p.trailWidth;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const hotRole: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
  const trailColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['accent', 'primary', 'core'];
  const sparkColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];
  const dustColors: readonly Role[] = ['accent', 'secondary', 'primary'];

  // Key timings inside the 0..1 active span:
  // 0 -> tPeak: arm lifts smoothly to arcHeight; tPeak -> tSnap: decisive downward swing; tSnap -> 0.76: crisp shut hold; 0.76 -> 0.92: clean leave.
  const swingDur = Math.max(0.11, Math.min(0.28, 0.19 / Math.sqrt(swingSpeed)));
  const tPeak = 0.28;
  const tSnap = Math.min(0.62, tPeak + (calm ? swingDur * 1.15 : swingDur));
  const snapSec = tSnap * DURATION;

  // Slate geometry in effect units (matching clapperSlate's uv layout: board half-width 0.78 of quad, top seam at +0.52 of quad)
  const slateQuad = W / 0.78;
  const boardCenterY = -0.22 * W;
  const seamY = boardCenterY + 0.52 * slateQuad;
  const hingeX = -0.7 * slateQuad;
  const hingeY = boardCenterY + 0.48 * slateQuad;
  // Arm length from hinge rivet (-0.68) to right tip (+0.78) matches the slate's right edge (+0.78 * slateQuad)
  const armSpan = 1.48 * slateQuad;
  const armQuadX = armSpan / (0.78 + 0.68);
  const pivotToMid = 0.68 * armQuadX;
  const armHalfH = 0.115 * slateQuad;
  const armQuadY = armHalfH / 0.3;

  /** Overall enter/exit scale so flat themes pop in cleanly and shrink cleanly to 0 before the last stepped frame. */
  const boardScale = (u: number): number => {
    if (u < 0.08) return 0.35 + 0.65 * ease.outBack(u / 0.08);
    if (u < 0.72) return 1;
    const sc = 1 - ease.in(Math.min(1, (u - 0.72) / 0.16));
    return flat && sc < 0.18 ? 0 : sc;
  };

  /** Angle of the hinged clapper arm in radians (0 = shut flat against the slate, +peakAng = lifted open). */
  const armAngle = (u: number): number => {
    if (u <= 0.02) return peakAng * 0.12;
    if (u < tPeak) {
      const t = (u - 0.02) / (tPeak - 0.02);
      return peakAng * (0.12 + 0.88 * ease.outCubic(t));
    }
    if (u < tSnap) {
      const t = (u - tPeak) / (tSnap - tPeak);
      // Smooth decisive whip downward: accelerates sharply into contact
      return peakAng * (1 - ease.inCubic(t));
    }
    // Tiny settle bounce right after contact in full motion
    if (!calm && u < tSnap + 0.05) {
      const b = (u - tSnap) / 0.05;
      return 0.035 * Math.sin(b * Math.PI);
    }
    return 0;
  };

  /** Normalized motion-blur factor 0..1 peaking during the fast middle/bottom of the downward swing. */
  const armBlur = (u: number): number => {
    if (calm) return 0;
    if (u <= tPeak || u >= tSnap) return 0;
    const t = (u - tPeak) / (tSnap - tPeak);
    // Peaks strongly through the fastest stretch of the downward snap (t ~ 0.45..0.92)
    const speedProfile = Math.sin(Math.pow(t, 0.75) * Math.PI);
    return Math.min(1, speedProfile * Math.sqrt(swingSpeed) * blurGain * 0.88);
  };

  /** Arm quad midpoint pivoted dead-centre on the hinge rivet (uv.x = -0.68) at every swing angle. */
  const armPos = (u: number): Vec2 => {
    const sc = boardScale(u);
    const a = armAngle(u);
    const hx = hingeX * sc;
    const hy = boardCenterY + (hingeY - boardCenterY) * sc;
    const dist = pivotToMid * sc;
    // Offset perpendicular (+normal) by armHalfH so the arm's lower edge seats cleanly on the slate top bar at angle 0
    const nx = -Math.sin(a) * armHalfH * sc;
    const ny = Math.cos(a) * armHalfH * sc;
    return [hx + Math.cos(a) * dist + nx, hy + Math.sin(a) * dist + ny];
  };

  const shapeAlpha = flat ? keys([0, 1], [0.87, 1], [0.88, 0]) : keys([0, 0.3], [0.06, 1], [0.74, 1], [0.91, 0]);

  // ---- 1. Clapperboard slate body, chalk divider rules & fixed lower stripe bar ----
  fx.shape(clapperSlate, {
    name: 'slate',
    dur: DURATION,
    pos: [0, boardCenterY],
    size: (u) => slateQuad * boardScale(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.08 : 0.3,
    alpha: shapeAlpha,
    p: {
      stripes,
      shut: (u) => (u >= tSnap && u < tSnap + 0.16 ? 1 - (u - tSnap) / 0.16 : 0),
      phase,
      px,
    },
  });

  // ---- 2. Thin luminous arc trail sweeping cleanly behind the moving outer edge of the clapper arm ----
  const trailStart = tPeak * DURATION;
  const swingSec = (tSnap - tPeak) * DURATION;
  const trailDur = swingSec + 0.2;
  const snapU = swingSec / trailDur;
  const trailR = armSpan * 0.94;
  fx.ribbon({
    name: 'arcTrail',
    at: trailStart,
    dur: trailDur,
    segments: 24,
    path: (s) => {
      // s = 0 at lifted peak angle -> s = 1 at shut contact angle (0)
      const ang = peakAng * (1 - s);
      return [hingeX + Math.cos(ang) * trailR, hingeY + Math.sin(ang) * trailR + armHalfH];
    },
    head: (u) => (u < snapU ? ease.inCubic(u / Math.max(snapU, 0.01)) : 1),
    tail: (u) => {
      // Strictly trails behind head during the downward swing, then zips cleanly shut to 1 after contact
      const h = u < snapU ? ease.inCubic(u / Math.max(snapU, 0.01)) : 1;
      if (u < snapU) return Math.max(0, h - 0.72) * 0.5;
      const after = (u - snapU) / Math.max(1 - snapU, 0.01);
      const startTail = Math.max(0, 1 - 0.72) * 0.5;
      return startTail + (1 - startTail) * ease.outCubic(Math.min(1, after / 0.88));
    },
    width: (u) => trailW * (u < 0.78 ? 1 - 0.22 * u : Math.max(0, 1 - (u - 0.78) / 0.16)),
    taper: (s) => Math.sin(s * Math.PI) * 0.7 + 0.3 * s,
    color: trailColors,
    alpha: flat ? keys([0, 1], [0.9, 1], [0.93, 0]) : keys([0, 0.95], [0.7, 0.9], [0.95, 0]),
    glow: flat ? 0.2 : 0.95,
  });

  // ---- 3. Hinged striped clapper arm (blurs into a grey motion band at peak downward swing!) ----
  fx.shape(clapperArm, {
    name: 'arm',
    dur: DURATION,
    pos: armPos,
    size: [(u) => armQuadX * boardScale(u), (u) => armQuadY * boardScale(u)],
    rot: armAngle,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.1 : 0.4,
    alpha: shapeAlpha,
    p: {
      stripes,
      blur: armBlur,
      glowEdge: (u) => (u >= tPeak && u <= tSnap + 0.08 ? 1 : 0.25),
      px,
    },
  });

  // ---- 4. Crisp horizontal contact-seam sync flash firing on arm impact ----
  fx.shape(clapperSyncFlash, {
    name: 'snapFlash',
    at: Math.max(0, snapSec - 0.01),
    dur: 0.24,
    pos: [0.08 * W, seamY + 0.04 * W],
    size: [W * 1.42, W * 0.62],
    color: 'accent',
    color2: hotRole,
    color3: 'primary',
    glow: flat ? 0.25 : 0.95,
    alpha: flat ? keys([0, 1], [0.84, 1], [0.87, 0]) : keys([0, 1], [0.35, 0.92], [1, 0]),
    p: {
      open: keys([0, 0.45], [0.16, 1], [0.55, 0.72], [0.88, 0]),
      px,
    },
  });

  // ---- 5. Sync sparks snapping outward from the closing clapper jaws under real gravity ----
  const sparkSize = pix ? keys([0, 0.65], [0.18, 1], [0.7, 0.65], [1, 0]) : keys([0, 0.4], [0.18, 1], [0.72, 0.5], [1, 0]);
  fx.sprites({
    name: 'snapSparks',
    sprite: 'spark',
    at: snapSec,
    count: fx.p.snapSparks * k,
    emit: 0.04,
    life: [0.16, 0.29],
    from: { shape: 'line', from: [-0.4 * W, seamY], to: [0.95 * W, seamY] },
    dir: UP,
    spread: 2.5,
    speed: [1.6 * W, 3.3 * W],
    gravity: 3.8,
    drag: 2.0,
    size: [0.065, 0.11],
    aspect: [1.9, 3.4],
    rot: 'velocity',
    sizeOver: sparkSize,
    alphaOver: pix ? undefined : fade(0.05, 0.32),
    color: sparkColors,
    glow: flat ? 0.25 : 0.95,
  });

  // ---- 6. Fine studio chalk dust motes shaken off the board seam on contact ----
  const dustSize = pix ? keys([0, 0.55], [0.18, 1], [0.68, 0.65], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.72, 0.55], [1, 0]);
  fx.sprites({
    name: 'chalkDust',
    sprite: 'mote',
    at: snapSec + 0.01,
    count: fx.p.chalkDust * k,
    emit: 0.05,
    life: [0.18, 0.3],
    from: { shape: 'line', from: [-0.7 * W, seamY - 0.04 * W], to: [0.85 * W, seamY + 0.04 * W] },
    dir: UP,
    spread: 2.6,
    speed: [0.45 * W, 1.15 * W],
    gravity: 1.35,
    drag: 1.8,
    size: [0.065, 0.115],
    sizeOver: dustSize,
    alphaOver: pix ? undefined : fade(0.08, 0.35),
    wobble: calm ? undefined : { amp: 0.08, freq: 2.2 },
    color: dustColors,
    glow: flat ? 0.15 : 0.6,
  });

  // ---- 7. Crisp studio sync-snap point light ----
  fx.light({
    name: 'light',
    at: Math.max(0, snapSec - 0.02),
    dur: 0.3,
    pos: [0.15 * W, seamY],
    color: 'accent',
    intensity: keys([0, 0.4], [0.15, 1.4], [1, 0]),
    radius: W * 3.2,
  });

  // ---- Snappy audio & subtle impact feel ----
  if (!calm) {
    fx.feel({ at: snapSec, shake: 0.2, hitstop: 35, zoom: 0.03 });
  }
  fx.sound('whoosh', { at: tPeak * DURATION, pitch: 1.25 * Math.sqrt(swingSpeed), volume: 0.5 });
  fx.sound('hit', { at: snapSec, pitch: 1.45, volume: 0.75 });
  fx.sound('pop', { at: snapSec + 0.01, pitch: 1.6, volume: 0.45 });
}

export default defineEffect({
  id: 'ui.clapperboard-snap-sync',
  title: 'Clapperboard Snap Sync',
  category: 'ui',
  kind: 'jolt',
  objects: ['slate', 'arm'],
  use: 'Mark a take, scene start, cutscene cue or confirm action: a striped clapperboard arm lifts, blurs into a grey band as it swings down in a pale light arc, and snaps shut with sync sparks.',
  find: {
    en: ['clapperboard', 'slate', 'snap sync', 'film take', 'action cue', 'director slate', 'movie clap', 'scene start'],
    zh: ['场记板', '打板', '同步闪光', '开拍提示', '电影场记', '确认特效'],
  },
  events: ['ui.confirm', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 0.35],
  extentMax: 4.3,
  elemental: true,
  source: 'clapperboard-snap-sync/clapperboard-striped-arm-arc',
  params: {
    armSwingSpeed: {
      default: 1,
      min: 0.45,
      max: 2,
      about: 'How briskly the striped clapper arm whips downward into the snap; higher speeds increase peak stripe motion blur.',
    },
    stripeCount: {
      default: 5,
      min: 3,
      max: 9,
      about: 'Number of diagonal stripes painted along the clapper arm and top slate bar; rounded to a whole number.',
    },
    arcHeight: {
      default: 0.82,
      min: 0.38,
      max: 1.2,
      about: 'Peak opening angle of the lifted clapper arm before it snaps shut, in radians.',
    },
    boardSize: {
      default: 1.15,
      min: 0.65,
      max: 1.65,
      about: 'Half-width of the cinema clapperboard in units; 1.15 frames a clear UI or take-sync cue.',
    },
    trailWidth: {
      default: 0.22,
      min: 0.08,
      max: 0.48,
      about: 'Width of the thin luminous motion-arc ribbon trailing behind the swinging arm edge, in units.',
    },
    blurAmount: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'How strongly the arm stripes smear into a smooth grey motion band at the peak of the downward swing.',
    },
    snapSparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Crisp sync sparks snapping outward from the closing clapper jaws on contact; 0 for none.',
    },
    chalkDust: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine studio chalk dust motes shaken loose from the slate seam on snap; 0 for none.',
    },
  },
  variants: {
    directorCut: {
      about: 'A bold dramatic cinema take: wide high-lifted arm, seven crisp stripes, deep crimson-gold flash and heavy contact sparks.',
      colors: ['#ffbe3b', '#262436', '#ff4757'],
      params: { arcHeight: 1.12, stripeCount: 7, boardSize: 1.4, snapSparks: 26, trailWidth: 0.34 },
    },
    quickSlate: {
      about: 'A snappy rapid-fire retake at nearly twice the speed, with a low quick drop and brisk stripe blur.',
      colors: ['#58e8ff', '#1e2c4a', '#fffa8a'],
      speed: 1.7,
      params: { armSwingSpeed: 1.85, arcHeight: 0.52, stripeCount: 4 },
    },
    vintageNoir: {
      about: 'Classic monochrome studio slate: silver-ivory stripes over charcoal wood with heavy grey motion blur and drifting chalk dust.',
      colors: ['#d8dce6', '#2a2d36', '#8eb4d9'],
      params: { blurAmount: 1.85, stripeCount: 6, chalkDust: 24, snapSparks: 0 },
      parts: { snapSparks: { off: true } },
    },
    neonStudio: {
      about: 'An electric soundstage cue: vivid magenta and cyan stripes swinging in a wide luminous light arc with sparkling sync flash.',
      colors: ['#ff3da8', '#261447', '#3df5ff'],
      params: { arcHeight: 1.05, trailWidth: 0.42, stripeCount: 5, snapSparks: 22 },
    },
    miniCue: {
      about: 'A compact corner-HUD sync cue: small board, three bold stripes, fine trail and quiet contact without chalk dust.',
      colors: ['#ffe052', '#2f3548', '#56f0c8'],
      params: { boardSize: 0.72, stripeCount: 3, trailWidth: 0.12, chalkDust: 0 },
      parts: { chalkDust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
