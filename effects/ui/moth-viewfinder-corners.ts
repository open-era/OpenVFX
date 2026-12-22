import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { mothViewfinderCorners, viewfinderMoth } from '../../shapes/ui-moth-viewfinder-corners.ts';

type Params =
  | 'count'
  | 'frameWidth'
  | 'frameAspect'
  | 'armLength'
  | 'stroke'
  | 'wingSize'
  | 'approach'
  | 'flutter'
  | 'sparks';

/** One-shot flight: moths stream in, light four viewfinder corners, hold the snap, then lift off. */
const DURATION = 2.1;
/** Seconds when the corner brackets first begin to light from each corner. */
const IGNITE_T = 0.54;
/** Seconds when the four brackets finish tracing and snap bright. */
const LOCK_T = 0.9;
/** Seconds when the frame starts to dissolve and the moths lift away. */
const EXIT_T = 1.5;
/** Seconds by which every bracket and moth has gone; stepped themes hold their last drawing. */
const GONE_T = 1.88;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const span = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-4, b - a));
/** Rotation that turns the moth's head (its local up) toward (dx, dy). */
const faceAlong = (dx: number, dy: number): number => Math.atan2(-dx, dy);

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, frameWidth, frameAspect, armLength, stroke, wingSize, approach, flutter, sparks } = fx.p as Record<
    Params,
    number
  >;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const grow = 0.85 + 0.15 * k;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Frame geometry in effect units.
  const fw = frameWidth;
  const fh = frameWidth / frameAspect;
  const arm = armLength * fh;
  const Q = Math.max(fw, fh) * 1.55;
  const hwUv = fw / Q;
  const hhUv = fh / Q;
  const armUv = arm / Q;
  const thickUv = stroke / Q;
  const frameR = Math.hypot(fw, fh);

  const lockU = LOCK_T / D;
  const exitU = EXIT_T / D;
  const goneU = GONE_T / D;
  const corners: readonly (readonly [number, number])[] = [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ];

  // ---- 1. Four L-shaped corner brackets, lit outward from each corner as the moths arrive, snapping bright.
  fx.shape(mothViewfinderCorners, {
    name: 'brackets',
    dur: D,
    size: [Q, Q],
    facing: 'upright',
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.85,
    alpha: (uu) => (uu * D < IGNITE_T || uu * D >= GONE_T ? 0 : 1),
    p: {
      hw: hwUv,
      hh: hhUv,
      arm: armUv,
      thick: (uu) => {
        const t = uu * D;
        if (t < EXIT_T) return thickUv;
        return thickUv * (1 - ease.inOut(span(t, EXIT_T, GONE_T - 0.06)));
      },
      reach: (uu) => ease.smooth(span(uu * D, IGNITE_T, LOCK_T)),
      flash: keys([0, 0], [lockU - 0.01, 0], [lockU + 0.016, 1.15], [lockU + 0.09, 0.36], [lockU + 0.21, 0]),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Glowing moths gather out of the dark in 3D and settle along each corner bracket as it lights.
  const n = Math.max(4, Math.min(12, Math.round(count * k)));
  const wing = wingSize * grow;
  const reachOut = approach * grow;
  const beatLock = keys(
    [0, 0.5],
    [Math.max(0.01, lockU - 0.02), 0.64],
    [lockU + 0.03, 0.95],
    [lockU + 0.22, 0.72],
    [exitU, 0.72],
    [goneU, 0.4],
  );

  for (let i = 0; i < n; i++) {
    const ci = i % 4;
    const slot = Math.floor(i / 4);
    const [sx, sy] = corners[ci] as readonly [number, number];

    // Resting place along the L bracket for this moth's slot.
    let tx = 0;
    let ty = 0;
    let trot = 0;
    if (slot === 0) {
      tx = sx * (fw - stroke * 0.42);
      ty = sy * (fh - stroke * 0.42);
      trot = faceAlong(sx, sy);
    } else if (slot === 1) {
      tx = sx * (fw - stroke * 0.5 - arm * 0.58);
      ty = sy * (fh - stroke * 0.42);
      trot = faceAlong(sx, 0);
    } else {
      tx = sx * (fw - stroke * 0.42);
      ty = sy * (fh - stroke * 0.5 - arm * 0.58);
      trot = faceAlong(0, sy);
    }

    const jx = (fx.rand.next() - 0.5) * stroke * 0.5;
    const jy = (fx.rand.next() - 0.5) * stroke * 0.5;
    const tz = (fx.rand.next() - 0.5) * 0.12;
    const jr = (fx.rand.next() - 0.5) * 0.4;
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const r4 = fx.rand.next();
    const r5 = fx.rand.next();
    const r6 = fx.rand.next();
    const r7 = fx.rand.next();
    const r8 = fx.rand.next();
    const r9 = fx.rand.next();
    tx += jx;
    ty += jy;
    trot += jr;

    // Approach from outside the corner, through real depth in front of and behind the frame.
    const cl = Math.hypot(sx * fw, sy * fh);
    const dx = (sx * fw) / cl;
    const dy = (sy * fh) / cl;
    const px = -dy;
    const py = dx;
    const dist = reachOut * (0.8 + 0.42 * r1) * (calm ? 0.14 : 1);
    const lat = (r2 - 0.5) * reachOut * 0.6 * (calm ? 0.2 : 1);
    const startX = tx + dx * dist + px * lat;
    const startY = ty + dy * dist + py * lat;
    const sideZ = r3 < 0.5 ? -1 : 1;
    const z0 = sideZ * (0.4 + 0.75 * r4) * (0.65 + 0.45 * approach) * (calm ? 0.25 : 1);
    const swirl = (r5 < 0.5 ? -1 : 1) * (0.16 + 0.22 * r6) * (calm ? 0.2 : 1);
    const startRot = faceAlong(tx - startX, ty - startY) + (r7 - 0.5) * 0.6;
    const landT = 0.6 + slot * 0.105 + ci * 0.012 + r8 * 0.04;
    const departT = Math.max(0, landT - 0.54);
    const exitT0 = 1.47 + r9 * 0.06 + slot * 0.02;
    const exitT1 = exitT0 + 0.24;
    const exitDist = (0.55 + 0.55 * r1) * (calm ? 0.25 : 1);
    const exitZ = sideZ * (0.4 + 0.5 * r4) * (calm ? 0.2 : 1);
    const beat = fx.rand.angle();
    const fl = flutter * (calm ? 0.16 : 1);
    const eLen = Math.hypot(dx * 0.8, dy * 0.8 + 0.5);
    const exDx = (dx * 0.8) / eLen;
    const exDy = (dy * 0.8 + 0.5) / eLen;

    const posAt = (uu: number): Vec3 => {
      const t = uu * D;
      if (t <= departT) return [startX, startY, z0];
      if (t < landT) {
        const e = ease.outCubic(span(t, departT, landT));
        const bend = Math.sin(Math.PI * e) * swirl;
        const wob = calm ? 0 : Math.sin(TAU * fl * t * 0.55 + beat) * (1 - e) * 0.055;
        return [
          startX + (tx - startX) * e + px * (bend + wob),
          startY + (ty - startY) * e + py * (bend + wob),
          z0 + (tz - z0) * e + Math.sin(Math.PI * e) * sideZ * 0.22 * (calm ? 0.2 : 1),
        ];
      }
      if (t < exitT0) {
        const bob = Math.sin(TAU * fl * 0.22 * t + beat) * 0.014 * (calm ? 0.4 : 1);
        return [tx, ty + bob, tz];
      }
      const pe = span(t, exitT0, exitT1);
      const ex = ease.inCubic(pe);
      const sw = Math.sin(Math.PI * pe) * swirl * 0.7;
      return [tx + exDx * exitDist * ex + px * sw, ty + exDy * exitDist * ex + py * sw, tz + exitZ * ex];
    };

    const rotAt = (uu: number): number => {
      const t = uu * D;
      if (t < landT) {
        const e = ease.outCubic(span(t, departT, landT));
        const wob = calm ? 0 : Math.sin(TAU * fl * t * 0.55 + beat) * (1 - e) * 0.22;
        return startRot + (trot - startRot) * e + wob;
      }
      if (t < exitT0) return trot + Math.sin(TAU * fl * 0.11 * t + beat) * (calm ? 0.015 : 0.07);
      const pe = span(t, exitT0, exitT1);
      return trot + ease.outCubic(pe) * (faceAlong(exDx, exDy) - trot);
    };

    const openAt = (uu: number): number => {
      const t = uu * D;
      const beatT = TAU * fl * t + beat;
      if (t < departT) return 0.4;
      if (t < landT) return calm ? 0.72 + 0.14 * Math.sin(beatT * 0.5) : 0.3 + 0.7 * Math.abs(Math.sin(beatT * 0.5));
      if (t < exitT0) return calm ? 0.76 + 0.1 * Math.sin(beatT * 0.5) : 0.72 + 0.22 * Math.sin(beatT * 0.5);
      return calm ? 0.84 : 0.58 + 0.42 * Math.abs(Math.sin(beatT * 0.5));
    };

    const growAt = (uu: number): number => {
      const t = uu * D;
      const growIn = ease.outCubic(span(t, departT, departT + 0.08));
      const shrinkOut = t < exitT0 ? 1 : 1 - ease.in(span(t, exitT0 + 0.04, exitT1));
      return growIn * shrinkOut;
    };

    fx.shape(viewfinderMoth, {
      name: 'moths',
      dur: D,
      pos: posAt,
      rot: rotAt,
      size: wing,
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: 0.55,
      alpha: (uu) => {
        const t = uu * D;
        return t <= departT || t >= exitT1 ? 0 : 1;
      },
      p: { open: openAt, shine: beatLock, grow: growAt },
    });
  }

  // ---- 3. Wing dust shed at the corners while the moths settle, and again as they lift away.
  const moteK = 0.85 + 0.15 * k;
  const motesPer = (count * 2.4 * fx.intensity) / 4;
  for (const [sx, sy] of corners) {
    const cx = sx * (fw - arm * 0.5);
    const cy = sy * (fh - arm * 0.5);
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: LOCK_T - 0.3,
      count: motesPer,
      emit: 0.3,
      life: [0.34, 0.72],
      from: { shape: 'disc', r: arm * 0.42 + stroke, at: [cx, cy] },
      dir: Math.atan2(sy, sx),
      spread: 1.35,
      speed: [0.18 * k, 0.72 * k],
      drag: 1.7,
      gravity: -0.5,
      size: [0.042 * moteK, 0.082 * moteK],
      aspect: [1, 1.5],
      sizeOver: keys([0, 0], [0.14, 1], [0.6, 0.72], [1, 0]),
      alphaOver: pix ? undefined : keys([0, 0.9], [0.25, 0.85], [0.72, 0.4], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: 0.8,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.95 * (0.3 + 0.7 * p.u),
    });
  }
  for (const [sx, sy] of corners) {
    const cx = sx * (fw - stroke * 0.5 - arm * 0.35);
    const cy = sy * (fh - stroke * 0.5 - arm * 0.35);
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: EXIT_T,
      count: motesPer * 0.5,
      emit: 0.12,
      life: [0.18, 0.34],
      from: { shape: 'disc', r: arm * 0.4 + stroke, at: [cx, cy] },
      dir: Math.atan2(sy, sx),
      spread: 1.1,
      speed: [0.25 * k, 0.8 * k],
      drag: 1.4,
      gravity: -0.55,
      size: [0.036 * moteK, 0.07 * moteK],
      aspect: [1, 1.5],
      sizeOver: keys([0, 0], [0.18, 1], [0.62, 0.6], [1, 0]),
      alphaOver: pix ? undefined : keys([0, 0.85], [0.3, 0.75], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: 0.76,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * (0.2 + 0.8 * p.u),
    });
  }

  // ---- 4. Crisp lock sparks flick off the four corners as the frame snaps shut, falling under real gravity.
  if (sparks > 0) {
    const perCorner = (sparks * fx.intensity) / 4;
    for (const [sx, sy] of corners) {
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: LOCK_T,
        count: perCorner,
        emit: 0.04,
        life: [0.22, 0.44],
        from: { shape: 'point', at: [sx * fw, sy * fh] },
        dir: Math.atan2(sy, sx),
        spread: 0.95,
        speed: [0.7 * k, 2.0 * k],
        drag: 2.4,
        gravity: 3.4,
        size: [0.05 * moteK, 0.095 * moteK],
        aspect: pix ? [1, 1.4] : [1.9, 3.4],
        sizeOver: keys([0, 0.35], [0.14, 1], [0.6, 0.72], [1, 0]),
        alphaOver: pix ? undefined : keys([0, 1], [0.5, 0.85], [1, 0]),
        color: ['core', 'primary', 'secondary'],
        glow: 0.9,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.5,
      });
    }
  }

  // ---- 5. Brief confirmation light, a soft camera tap and the sounds of the arrival, snap and settle.
  fx.light({
    name: 'brackets',
    at: LOCK_T,
    dur: 0.42,
    color: 'primary',
    radius: Math.max(2.4, frameR * 2.6),
    intensity: (uu) => (calm ? 0.45 : 0.9) * keys([0, 0.15], [0.12, 1], [0.5, 0.4], [1, 0])(uu),
  });
  if (!calm) fx.feel({ at: LOCK_T, shake: 0.06, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.05, pitch: 1.38, volume: calm ? 0.2 : 0.34 });
  fx.sound('pop', { at: LOCK_T, pitch: 1.42, volume: calm ? 0.32 : 0.5 });
  fx.sound('sparkle', { at: LOCK_T + 0.04, pitch: 1.26, volume: calm ? 0.26 : 0.42 });
}

export default defineEffect({
  id: 'ui.moth-viewfinder-corners',
  title: 'Moth Viewfinder Corners',
  category: 'ui',
  use: 'Play for a camera, scanner or photo-mode lock: glowing moths flutter out of the dark and settle along four glowing viewfinder corner brackets that snap bright.',
  find: {
    en: [
      'moths form glowing viewfinder corners',
      'moth viewfinder brackets',
      'glowing moth camera frame',
      'moths frame lock',
      'focus brackets from moths',
    ],
    zh: ['飞蛾组成发光取景框', '飞蛾取景框四角', '发光飞蛾锁定框', '蛾群取景角'],
  },
  events: ['ui.confirm', 'ui.select', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.8,
  elemental: true,
  kind: 'flock',
  objects: [],
  params: {
    count: { default: 12, min: 8, max: 12, about: 'Moths that settle into the four corner brackets: three per corner at 12, two at 8.' },
    frameWidth: { default: 1.06, min: 0.8, max: 1.16, about: 'Half-width of the viewfinder frame in units.' },
    frameAspect: { default: 1.3, min: 0.95, max: 1.72, about: 'Width-to-height ratio of the frame: 0.95 stands tall, 1.72 is a wide cinema box.' },
    armLength: { default: 0.56, min: 0.3, max: 0.82, about: 'Length of each L-shaped corner bracket arm as a share of the frame half-height.' },
    stroke: { default: 0.1, min: 0.06, max: 0.14, about: 'Thickness of the glowing corner brackets in units.' },
    wingSize: { default: 0.26, min: 0.2, max: 0.34, about: 'Half wing span of each glowing moth in units.' },
    approach: { default: 0.6, min: 0.3, max: 0.85, about: 'How far outside the frame the moths begin their flight, in units.' },
    flutter: { default: 4.6, min: 2.4, max: 7.2, about: 'Wing beats per second while the moths fly in and settle.' },
    sparks: { default: 14, min: 0, max: 26, about: 'Sharp sparks that flick off each corner on the lock snap; 0 for none.' },
  },
  variants: {
    autofocusGreen: {
      about: 'A crisp green scanner lock on a square frame: tight sturdy brackets, quick wingbeats and plenty of snap sparks.',
      colors: ['#52f28a', '#15945a', '#f0fff4'],
      params: { frameWidth: 0.9, frameAspect: 1, armLength: 0.46, stroke: 0.122, wingSize: 0.23, flutter: 6.4, approach: 0.48, sparks: 24 },
    },
    cinemaScope: {
      about: 'A wide amber cinema frame with long slim brackets, slow broad moths and few sparks.',
      colors: ['#ffc94f', '#e07a24', '#fff5d6'],
      params: { frameWidth: 1.14, frameAspect: 1.62, armLength: 0.74, stroke: 0.072, wingSize: 0.31, flutter: 3.2, approach: 0.78, sparks: 8 },
    },
    moonlitFlutter: {
      about: 'A tall silver-blue portrait frame: big pale moths drift in from far off and beat their wings slowly.',
      colors: ['#b9e7ff', '#4b62cf', '#f2fbff'],
      params: { frameWidth: 0.94, frameAspect: 0.98, armLength: 0.62, stroke: 0.092, wingSize: 0.32, flutter: 2.6, approach: 0.84, sparks: 12 },
    },
    emberSwarm: {
      about: 'A hot ember-orange lock: small fast moths flicker around a thin square frame with a heavy spark burst.',
      colors: ['#ff9c3f', '#e23c28', '#fff2b8'],
      params: { frameWidth: 1.02, frameAspect: 1.12, armLength: 0.4, stroke: 0.07, wingSize: 0.21, flutter: 7, approach: 0.5, sparks: 26 },
      speed: 1.15,
    },
    quietFrame: {
      about: 'A clean minimal lock with no lock sparks at all: just the moths settling into soft brackets.',
      colors: ['#dbe8ff', '#6b7db8', '#ffffff'],
      params: { sparks: 0, armLength: 0.5, stroke: 0.085, flutter: 3.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
