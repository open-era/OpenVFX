import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { hoseGlove, hoseHatSolid, hoseSleeve, hoseStandSolid } from '../../shapes/ambient-rubber-hose-wiggle-dance.ts';

type Params =
  | 'armStretch'
  | 'snapBackSpeed'
  | 'hoseThickness'
  | 'elbowBend'
  | 'bendWaves'
  | 'wobble'
  | 'propSize'
  | 'popCount';

const DURATION = 0.92;

// Default propSize and the height of the hatstand's foot below the effect origin at that size. The
// scene is lifted by FLOOR in 3D so the solid stand stands on the floor plane; `center` carries the
// same lift so the flat 2D projection keeps every part exactly where it was.
const DEFAULT_PROP = 0.74;
const FOOT = 0.44 + 0.665 * 0.92;
const FLOOR = DEFAULT_PROP * FOOT;

/** Upright plate normal in effect axes: right, up, toward the viewer. */
function face(yaw: number, pitch = 0): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const stretch = fx.p.armStretch;
  const snapSpeed = fx.p.snapBackSpeed;
  const thick = fx.p.hoseThickness;
  const bend = fx.p.elbowBend * (calm ? 0.45 : 1);
  const waves = Math.max(1, Math.round(fx.p.bendWaves));
  const wobbleAmp = fx.p.wobble * (calm ? 0.28 : 1);
  const prop = fx.p.propSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Sleeve anchors on the left (-x), hatstand + hat sit on the right (+x), centred around (0, 0).
  const xSleeve = -stretch * 0.46;
  const xHat = stretch * 0.46 + 0.14;
  const yHatRest = 0.22 * prop;

  // Timing milestones as fractions of DURATION (0..1).
  // Arm clearly extends frame-by-frame across 0..0.44, taps the hat at 0.44..0.54, then snaps back cleanly by <= 0.86.
  const reachEnd = 0.44;
  const holdEnd = 0.54;
  const snapDur = clamp01(0.32 / Math.sqrt(snapSpeed));
  const snapEnd = Math.min(0.87, holdEnd + snapDur);
  const grabTime = DURATION * reachEnd;
  const snapStart = DURATION * holdEnd;

  // A part recoloured on its own uses primary in place of core so single-colour overrides stay vivid.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  /** How far out the rubber-hose tip is extended (0 at sleeve, 1 at hat), over u in 0..1. */
  const extCurve = (u: number): number => {
    if (u <= 0.02) return 0;
    if (u < reachEnd) {
      const t = (u - 0.02) / (reachEnd - 0.02);
      // Smooth cartoon anticipation into a sweeping cross-room stretch so extension is clearly visible across frames!
      return ease.inOut(t) * 0.88 + ease.out(t) * 0.12;
    }
    if (u < holdEnd) {
      const t = (u - reachEnd) / (holdEnd - reachEnd);
      // Playful little elastic tug bounce while touching the hat.
      return 1.0 + 0.04 * Math.sin(t * Math.PI);
    }
    if (u < snapEnd) {
      const t = (u - holdEnd) / Math.max(0.06, snapEnd - holdEnd);
      // Brisk elastic snap back into the sleeve.
      return Math.max(0, 1 - ease.inCubic(t) * 0.62 - ease.out(t) * 0.38);
    }
    return 0;
  };

  /** Rubber-hose point (x, y, z) along arm parameter s in 0..1; z coils out of plane as the arm extends. */
  const hosePoint = (s: number, u: number, yShift = 0): readonly [number, number, number] => {
    const ext = extCurve(u);
    const tipX = lerp(xSleeve + 0.12, xHat - prop * 0.28, ext);
    const tipY = lerp(0, yHatRest - 0.06 * prop, ext);
    const x = lerp(xSleeve + 0.08, tipX, s);
    const baseLineY = lerp(0, tipY, s);
    // Envelope pins both the sleeve anchor (s = 0) and blooms smoothly as the arm extends so multi-wave bends never cramp at the cuff.
    const env = Math.sin(s * Math.PI) * (0.12 + 0.88 * Math.pow(ext, 1.35));
    // Reaching phase: loose elbow S-folds travelling down the stretching hose.
    const reachFade = u < holdEnd ? 1 : clamp01(1 - (u - holdEnd) / Math.max(0.08, snapEnd - holdEnd));
    const phase = s * Math.PI * waves - u * TAU * (calm ? 0.65 : 1.75);
    const travel = Math.sin(phase) * bend * env * reachFade;
    // The depth coil runs a quarter turn out of phase, so the noodle folds through space, not just sideways.
    const coil = Math.cos(phase) * bend * env * reachFade * 0.85;
    // Snap-back phase: lively damped spring wobble as the arm whips back into shape.
    let snapWob = 0;
    let snapZ = 0;
    if (u >= holdEnd && u < snapEnd + 0.05) {
      const tw = (u - holdEnd) / Math.max(0.08, snapEnd - holdEnd);
      const decay = Math.exp(-tw * 2.2);
      const swing = tw * TAU * (2.2 + 0.8 * snapSpeed) + s * Math.PI * 1.6;
      snapWob = Math.sin(swing) * wobbleAmp * decay * env * 1.25;
      snapZ = Math.cos(swing) * wobbleAmp * decay * env * 0.9;
    }
    // The hose leans out toward the viewer a little as it reaches for the hat.
    const z = coil + snapZ + 0.12 * ext * s;
    return [x, baseLineY + travel + snapWob + yShift + FLOOR, z];
  };

  // Hose closes cleanly to 0 width right at snapEnd so no scraps linger.
  const hoseDur = DURATION * Math.min(0.89, snapEnd + 0.02);
  const hoseU = (u: number): number => (u * hoseDur) / DURATION;
  const hoseWidthCurve = (u: number): number => {
    const gu = hoseU(u);
    const ext = extCurve(gu);
    if (ext <= 0.03) return 0;
    const stretchThin = 1 - 0.16 * ext;
    const endCut = gu > snapEnd - 0.04 ? clamp01((snapEnd - gu) / 0.04) : 1;
    const startPop = gu < 0.08 ? ease.out(clamp01((gu - 0.02) / 0.06)) : 1;
    return thick * stretchThin * startPop * endCut;
  };

  // ---- 1. Vintage hatstand beneath the hat: a solid turned post with round foot, ball finial and two pegs.
  const propDur = DURATION * 0.86;
  // Pop-in and fade-out size/alpha shared by the props.
  const popCurve = (u: number): number => (u < 0.06 ? 0.65 + 0.35 * ease.outBack(u / 0.06) : u > 0.84 ? clamp01((0.95 - u) / 0.11) : 1);
  const standAlpha = keys([0, 0.55], [0.05, 0.96], [0.82, 0.94], [0.95, 0], [1, 0]);
  const hatAlpha = keys([0, 0.55], [0.05, 0.98], [0.82, 0.95], [0.95, 0], [1, 0]);
  // Flat hosts foreshorten a ground solid's height by cos 30: the solid heights in the shape file are
  // stretched by 1 / cos 30 and the mesh centres sit at height / cos 30, so the flat 2D silhouette
  // matches the drawing's own position and size while the depth view stands on the floor.
  const FLAT = 0.8660254;
  const standSway = (u: number): number => {
    const gu = (u * propDur) / DURATION;
    if (gu < reachEnd - 0.02) return 0;
    const ts = clamp01((gu - (reachEnd - 0.02)) / 0.36);
    return (calm ? 0.2 : 0.65) * Math.sin(ts * Math.PI * 2.4) * Math.exp(-ts * 2.4);
  };
  fx.mesh({
    name: 'stand',
    at: 0,
    dur: propDur,
    geometry: hoseStandSolid,
    pos: [xHat, 0, (FLOOR - FOOT * prop) / FLAT],
    size: (u) => prop * 0.92 * popCurve(u),
    tilt: (u) => 0.25 * standSway(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: lightBg ? 0.06 : 0.16,
    alpha: flat ? 1 : standAlpha,
    fallback: 'none',
  });

  // ---- 2. Target bowler hat perched on the hatstand: a solid turned bowler that hops playfully off
  // the finial when tapped!
  const hatSize = (u: number): number => prop * 0.98 * popCurve(u);
  const hatRot = (u: number): number => {
    const gu = (u * propDur) / DURATION;
    if (gu < reachEnd - 0.02) return calm ? 0 : 0.04 * Math.sin(gu * TAU * 1.5);
    const th = clamp01((gu - (reachEnd - 0.02)) / 0.38);
    return (calm ? 0.18 : 0.46) * Math.sin(th * Math.PI * 1.8) * Math.exp(-th * 1.6);
  };
  const hopStart = reachEnd - 0.02;
  const hopSpan = 0.32;
  const hopAt = DURATION * hopStart;
  const hopDur = DURATION * hopSpan;
  const hopU = (gu: number): number => (gu * DURATION) / propDur;
  const inHop = (u: number): boolean => {
    const gu = (u * propDur) / DURATION;
    return gu > hopStart && gu < hopStart + hopSpan;
  };
  const hatRest = yHatRest + FLOOR;
  const hatH = hatRest / FLAT;
  // A ballistic arc close to the drawn sine hop; 1 / cos 30 keeps the flat hop peak where it was.
  const hopA = ((0.56 + 0.24 * wobbleAmp) * (calm ? 0.45 : 1)) / FLAT;
  const hatHopLift = (4 * hopA) / hopDur;
  const hatHopGravity = (8 * hopA) / (hopDur * hopDur);
  fx.mesh({
    name: 'hat',
    at: 0,
    dur: propDur,
    geometry: hoseHatSolid,
    pos: [xHat, 0, hatH],
    size: hatSize,
    tilt: (u) => -hatRot(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: lightBg ? 0.08 : 0.3,
    alpha: (u) => (inHop(u) ? 0 : flat ? 1 : hatAlpha(u)),
    fallback: 'none',
  });
  fx.mesh({
    name: 'hat',
    at: hopAt,
    dur: hopDur,
    geometry: hoseHatSolid,
    pos: [xHat, 0, hatH],
    size: (um) => hatSize(hopU(hopStart + hopSpan * um)),
    radius: (um) => Math.sin(um * Math.PI) * 0.16 * (calm ? 0.35 : 1),
    lift: hatHopLift,
    gravity: hatHopGravity,
    tilt: (um) => -hatRot(hopU(hopStart + hopSpan * um)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: lightBg ? 0.08 : 0.3,
    alpha: (um) => (um <= 0 || um >= 1 ? 0 : flat ? 1 : hatAlpha(hopU(hopStart + hopSpan * um))),
    fallback: 'none',
  });

  // ---- 3. Rubber-hose noodle arm: main glossy tube + upper specular highlight band.
  fx.ribbon({
    name: 'hose',
    at: 0,
    dur: hoseDur,
    path: (s, u) => hosePoint(s, hoseU(u), 0),
    head: keys([0, 0.08], [0.08, 1], [1, 1]),
    tail: 0,
    width: hoseWidthCurve,
    taper: (s) => 0.84 + 0.22 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.96], [0.9, 0.96], [1, 0]),
    glow: lightBg ? 0.1 : 0.45,
    segments: 34,
  });

  fx.ribbon({
    name: 'hose',
    at: 0,
    dur: hoseDur,
    path: (s, u) => hosePoint(s, hoseU(u), thick * 0.18),
    head: keys([0, 0.08], [0.08, 1], [1, 1]),
    tail: 0,
    width: (u) => hoseWidthCurve(u) * 0.34,
    taper: (s) => 0.72 * Math.sin(Math.pow(s, 0.85) * Math.PI),
    color: [hot('hose'), 'accent', hot('hose')],
    alpha: flat ? 1 : keys([0, 0.85], [0.88, 0.85], [1, 0]),
    glow: lightBg ? 0.15 : 0.75,
    segments: 30,
  });

  // ---- 4. Flared cartoon sleeve cuff anchored on the left (-x) that kicks when the hose snaps home.
  const sleeveFace = face(0.32, 0.02);
  fx.shape(hoseSleeve, {
    name: 'sleeve',
    at: 0,
    dur: propDur,
    pos: (u) => {
      const gu = (u * propDur) / DURATION;
      let kick = 0;
      if (gu > snapEnd - 0.08 && gu < snapEnd + 0.12) {
        const tk = (gu - (snapEnd - 0.08)) / 0.2;
        kick = -0.2 * wobbleAmp * Math.sin(tk * Math.PI * 2.5) * Math.exp(-tk * 2.2);
      }
      return [xSleeve + kick, FLOOR, 0.05];
    },
    facing: sleeveFace,
    size: (u) => {
      const pop = u < 0.06 ? 0.65 + 0.35 * ease.outBack(u / 0.06) : u > 0.84 ? clamp01((0.95 - u) / 0.11) : 1;
      return prop * 0.95 * pop;
    },
    rot: (u) => {
      const gu = (u * propDur) / DURATION;
      return calm ? 0 : 0.12 * Math.sin(gu * TAU * 2) * clamp01(1 - gu);
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.55], [0.05, 0.98], [0.82, 0.95], [0.95, 0], [1, 0]),
    glow: lightBg ? 0.1 : 0.42,
    p: {
      flare: (u) => 0.2 + 0.45 * Math.sin(u * Math.PI),
      bloom: soft && !lightBg ? 1 : 0,
    },
  });

  // ---- 5. Puffy cartoon glove riding the exact tip of the rubber-hose arm.
  const gloveFace = face(0.46, 0.05);
  fx.shape(hoseGlove, {
    name: 'glove',
    at: 0,
    dur: hoseDur,
    pos: (u) => hosePoint(1, hoseU(u), 0),
    facing: gloveFace,
    size: (u) => {
      const gu = hoseU(u);
      const ext = extCurve(gu);
      if (ext <= 0.05) return 0;
      const tapBoost = Math.abs(gu - reachEnd) < 0.12 ? 1 + 0.2 * Math.cos(((gu - reachEnd) / 0.12) * Math.PI * 0.5) : 1;
      const inOut = Math.min(1, ext * 4.2);
      return prop * 0.84 * tapBoost * inOut;
    },
    rot: (u) => {
      const gu = hoseU(u);
      const p0 = hosePoint(0.92, gu, 0);
      const p1 = hosePoint(1, gu, 0);
      const ang = Math.atan2(p1[1] - p0[1], Math.max(0.06, p1[0] - p0[0]));
      return Math.max(-0.85, Math.min(0.85, ang));
    },
    color: 'accent',
    color2: 'primary',
    color3: hot('glove'),
    alpha: flat ? 1 : keys([0, 0], [0.06, 0.98], [0.86, 0.95], [0.96, 0], [1, 0]),
    glow: lightBg ? 0.12 : 0.55,
    p: {
      spread: (u) => {
        const gu = hoseU(u);
        return gu > reachEnd - 0.06 && gu < holdEnd + 0.04 ? 0.92 : 0.42;
      },
      bloom: soft && !lightBg ? 1 : 0,
    },
  });

  // ---- 6. Comic wiggle motion lines: crisp springy arcs around the bending elbow and snap-back wobble.
  const makeWiggleArc = (ySign: number, atFrac: number, durFrac: number, xBias: number) => {
    const startX = lerp(xSleeve + 0.28, xHat - 0.28, xBias);
    const arcSpan = Math.max(0.55, stretch * 0.34);
    const arcLift = (0.36 + bend * 0.72) * ySign;
    fx.ribbon({
      name: 'wiggles',
      at: DURATION * atFrac,
      dur: DURATION * durFrac,
      path: (s, u) => {
        const x = lerp(startX - arcSpan * 0.5, startX + arcSpan * 0.5, s);
        const bow = Math.sin(s * Math.PI) * (0.6 + 0.4 * ease.out(u));
        const y = arcLift + Math.sin(s * Math.PI) * (0.22 + 0.18 * wobbleAmp) * ySign * (0.6 + 0.4 * ease.out(u)) + FLOOR;
        // Each arc bows out of the plane toward the viewer above, away below.
        const z = ySign * (0.16 + 0.26 * bow);
        return [x, y, z];
      },
      head: keys([0, 0], [0.32, 1], [1, 1]),
      tail: keys([0, 0], [0.36, 0], [1, 1]),
      width: keys([0, thick * 0.16], [0.22, thick * 0.32], [0.68, thick * 0.22], [0.92, 0]),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['accent', hot('wiggles'), 'secondary'],
      alpha: flat ? 1 : keys([0, 0.9], [0.65, 0.78], [1, 0]),
      glow: lightBg ? 0.18 : 0.85,
      segments: 18,
    });
  };
  makeWiggleArc(-1, 0.24, 0.26, 0.64);
  makeWiggleArc(1, holdEnd + 0.01, Math.min(0.24, snapDur * 0.8), 0.34);

  // ---- 7. Comic star pops and chalk puffs on the hat tap and sleeve snap-back (with real gravity!).
  const totalPops = Math.round(fx.p.popCount * k);
  if (totalPops > 0) {
    const tapStars = Math.max(2, Math.round(totalPops * 0.45));
    const tapPuffs = Math.max(2, Math.round(totalPops * 0.32));
    const snapPuffs = Math.max(1, totalPops - tapStars - tapPuffs);
    const popSize = pix
      ? keys([0, 0.55], [0.18, 1], [0.7, 0.78], [0.9, 0], [1, 0])
      : keys([0, 0.45], [0.18, 1], [0.72, 0.8], [0.94, 0], [1, 0]);

    fx.sprites({
      name: 'pops',
      sprite: 'flare',
      at: grabTime - 0.01,
      emit: 0.035,
      count: tapStars,
      life: [0.2, 0.32],
      from: { shape: 'ring', r: prop * 0.35, at: [xHat - 0.06, yHatRest + 0.12 + FLOOR] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * prop,
      speed: calm ? [1.2, 2.2] : [2.4, 4.6],
      gravity: 3.8,
      drag: 3.4,
      size: [0.095, 0.165],
      sizeOver: popSize,
      alphaOver: flat ? undefined : fade(0.08, 0.38),
      rot: [-0.8, 0.8],
      spin: [-4, 4],
      color: [hot('pops'), 'accent', 'primary'],
      glow: lightBg ? 0.18 : 0.95,
    });

    fx.sprites({
      name: 'pops',
      sprite: 'puff',
      at: grabTime,
      emit: 0.035,
      count: tapPuffs,
      life: [0.22, 0.34],
      from: { shape: 'disc', r: prop * 0.25, at: [xHat - 0.1, yHatRest + FLOOR] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.42 * prop,
      dir: Math.PI * 0.6,
      spread: 1.5,
      speed: calm ? [0.8, 1.6] : [1.6, 3.2],
      gravity: 5.4,
      drag: 2.6,
      size: [0.11, 0.19],
      sizeOver: popSize,
      alphaOver: flat ? undefined : fade(0.08, 0.4),
      rot: [-1, 1],
      spin: [-2.5, 2.5],
      color: ['secondary', 'primary'],
      glow: lightBg ? 0.06 : 0.22,
    });

    const snapAt = Math.min(DURATION * 0.64, snapStart + DURATION * snapDur * 0.24);
    fx.sprites({
      name: 'pops',
      sprite: 'spark',
      at: snapAt,
      emit: 0.025,
      count: snapPuffs,
      life: [0.11, 0.16],
      from: { shape: 'ring', r: prop * 0.26, at: [xSleeve + 0.12, FLOOR] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * prop,
      speed: calm ? [0.9, 1.6] : [2.0, 3.6],
      gravity: 4.6,
      drag: 4.0,
      size: [0.065, 0.105],
      aspect: pix ? 1 : [1.8, 3.0],
      sizeOver: popSize,
      alphaOver: flat ? undefined : fade(0.06, 0.35),
      rot: 'velocity',
      color: ['accent', 'primary'],
      glow: lightBg ? 0.18 : 0.9,
    });
  }

  // The early upper arc ends before the pops begin; it is added after them so the seeded pop
  // sprites keep their original layer indices (and their 2D layout).
  makeWiggleArc(1, 0.14, 0.28, 0.38);

  // ---- 8. Dynamic light, sound, and playful camera feel.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION * 0.84,
    pos: [0.1, 0.1 + FLOOR],
    color: 'primary',
    intensity: keys([0, 0.35], [reachEnd, 1.45 * k], [holdEnd, 0.95 * k], [1, 0]),
    radius: Math.max(2.5, stretch * 1.4),
  });

  fx.sound('whoosh', { at: 0.02, volume: 0.72, pitch: 1.25 });
  fx.sound('pop', { at: grabTime, volume: 0.85, pitch: 1.32 });
  fx.sound('sweep', { at: snapStart, volume: 0.62, pitch: 1.45 });
  if (!calm) {
    fx.feel({ at: grabTime, shake: 0.07, zoom: 0.03 });
  }
}

export default defineEffect({
  id: 'ambient.rubber-hose-wiggle-dance',
  title: 'Rubber Hose Wiggle Dance',
  category: 'ambient',
  use: 'A cartoon rubber-hose arm stretches out of a sleeve in loose noodle bends to tip a bowler hat on a stand across the room, then snaps back with an elastic wobble.',
  find: {
    en: ['rubber hose', 'cartoon arm', 'noodle stretch', 'wiggle dance', 'elastic reach', 'hat tip', 'slapstick', 'squash and stretch'],
    zh: ['橡胶管动画', '橡皮手臂', '伸长手臂', '摇摆舞', '卡通弹性', '搞笑伸手'],
  },
  events: ['pickup.item', 'hit.miss'],
  timing: 'once',
  duration: DURATION,
  kind: 'figure',
  objects: ['stand', 'hat', 'hose', 'sleeve', 'glove'],
  extent: 2.35,
  // The solid hatstand stands on the floor: every layer is lifted by FLOOR in 3D, and center carries
  // the same lift so the flat 2D projection keeps every part exactly where it was.
  center: [0, FLOOR],
  // At armStretch 3.8, elbowBend 0.95, wobble 0.85, propSize 1.0, popCount 28:
  // sleeve left reaches ~-2.3, hatstand right + popped sparks reach ~3.5, hat hop + pops vertically ~2.2.
  extentMax: 3.9,
  elemental: true,
  source: 'rubber-hose-wiggle-dance/noodle-arm-hatstand-reach',
  params: {
    armStretch: {
      default: 2.35,
      min: 1.2,
      max: 3.8,
      about: 'Distance in units the rubber-hose arm stretches out from the sleeve toward the hatstand.',
    },
    snapBackSpeed: {
      default: 1.1,
      min: 0.5,
      max: 2.2,
      about: 'How briskly the stretched arm snaps back into the sleeve after tipping the hat.',
    },
    hoseThickness: {
      default: 0.32,
      min: 0.14,
      max: 0.48,
      about: 'Width in units of the rubber-hose arm ribbon.',
    },
    elbowBend: {
      default: 0.56,
      min: 0.12,
      max: 0.95,
      about: 'Amplitude in units of the loose S-curve elbow folds along the reaching arm.',
    },
    bendWaves: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of noodle bends folded along the arm as it stretches; rounded to a whole number.',
    },
    wobble: {
      default: 0.46,
      min: 0.08,
      max: 0.85,
      about: 'Strength of the springy elastic recoil wobble as the arm snaps back into shape.',
    },
    propSize: {
      default: 0.74,
      min: 0.42,
      max: 1.0,
      about: 'Scale in units of the cartoon sleeve cuff, reaching glove, hatstand and bowler hat.',
    },
    popCount: {
      default: 14,
      min: 0,
      max: 28,
      about: 'Comic star pops and chalk puffs burst on the hat tap and snap-back; 0 for none.',
    },
  },
  variants: {
    vaudeville: {
      about: 'A jaunty crimson, royal-blue and gold stage reach with a thick hose, wide elbow bends and lively comic pops.',
      colors: ['#e11d48', '#1d4ed8', '#f59e0b'],
      params: { armStretch: 2.8, hoseThickness: 0.38, elbowBend: 0.74, popCount: 22 },
    },
    slapstick: {
      about: 'A frantic high-speed noodle whip in emerald and tangerine with four wild bends, heavy recoil wobble and oversized props.',
      colors: ['#059669', '#0f766e', '#f97316'],
      speed: 1.35,
      params: { armStretch: 3.1, snapBackSpeed: 2.0, bendWaves: 4, wobble: 0.8, propSize: 0.86, popCount: 24 },
    },
    inkwell: {
      about: 'A slow vintage indigo-and-sky cartoon reach with deep looping bends, crisp props and no motion arcs or spark pops.',
      colors: ['#4f46e5', '#1e1b4b', '#0284c7'],
      speed: 0.76,
      params: { armStretch: 2.2, elbowBend: 0.82, hoseThickness: 0.26, popCount: 0 },
      parts: { wiggles: { off: true } },
    },
    quickSnatch: {
      about: 'A nimble purple-and-coral short-range hat snatch with a tight single bend and brisk elastic snap-back.',
      colors: ['#9333ea', '#581c87', '#f43f5e'],
      speed: 1.22,
      params: { armStretch: 1.55, snapBackSpeed: 1.8, bendWaves: 1, elbowBend: 0.32, propSize: 0.68, popCount: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
